/** One user's coins: balance, history and (with rewards.manage) manual adjustments. Used on the Rewards page and on the user's own page. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, ErrorState, Field, Input, Notice, Segmented, Skeleton, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDate, fmtDateTime, useStaff } from "@/lib/client";
import { rupees } from "@/lib/customerForm";
import { COIN_LIMIT, COIN_NOTE_MAX, coinBody, coinErrors, humanize, signedCoins } from "@/lib/communityForm";
import { Card } from "@/components/ui";
import { PAGE_SIZE, Pager } from "@/components/list";
import { REWARD_MESSAGES } from "@/components/community/messages";

const LIMIT = PAGE_SIZE;
const FIELDS = ["amount", "note"];

function Adjust({ userId, balance, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState({ direction: "add", amount: "", note: "" }); const [errors, setErrors] = useState({}); const [notice, setNotice] = useState("");
  const save = useMutation({
    mutationFn: () => api.rewards.adjustCoins(userId, coinBody(v)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rewards", "coins", userId] }); qc.invalidateQueries({ queryKey: ["rewards", "stats"] }); toast(v.direction === "add" ? "Diamonds added" : "Diamonds removed"); onClose(); },
    onError: (e) => {
      const issues = Object.fromEntries((e.details?.issues ?? []).map((i) => [String(Array.isArray(i.path) ? i.path.at(-1) : i.path), i.message]).filter(([k]) => FIELDS.includes(k)));
      setErrors(issues); setNotice(Object.keys(issues).length ? "Check the marked fields." : errMsg(e, REWARD_MESSAGES));
    },
  });
  const submit = (e) => {
    e.preventDefault(); setNotice("");
    const found = coinErrors(v); setErrors(found);
    if (Object.keys(found).length) { setNotice("Check the marked fields."); return; }
    if (v.direction === "remove" && Number(v.amount) > balance) { setErrors({ amount: `The user has ${balance.toLocaleString("en-IN")} diamonds, so that many cannot be removed.` }); setNotice("Check the marked fields."); return; }
    save.mutate();
  };
  return (
    <Dialog open onClose={onClose} title="Adjust diamonds" description="The change is added to the user's history with your note, and recorded in the audit log."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="coins-form" loading={save.isPending}>{v.direction === "add" ? "Add diamonds" : "Remove diamonds"}</Button></>}>
      <form id="coins-form" onSubmit={submit} noValidate className="grid gap-4">
        {notice && <Notice tone="bad">{notice}</Notice>}
        <Segmented label="Direction" value={v.direction} onChange={(d) => setV((s) => ({ ...s, direction: d }))} options={[{ value: "add", label: "Add diamonds" }, { value: "remove", label: "Remove diamonds" }]} />
        <Field label="Diamonds" hint={`Up to ${COIN_LIMIT.toLocaleString("en-IN")} at a time`} error={errors.amount}>{(p) => <Input {...p} inputMode="numeric" autoFocus value={v.amount} onChange={(e) => setV((s) => ({ ...s, amount: e.target.value }))} />}</Field>
        <Field label="Note" hint="Why you are changing the balance, for example “Goodwill after the outage”" error={errors.note}>{(p) => <Textarea {...p} rows={3} maxLength={COIN_NOTE_MAX} value={v.note} onChange={(e) => setV((s) => ({ ...s, note: e.target.value }))} />}</Field>
      </form>
    </Dialog>
  );
}

export default function UserCoins({ userId }) {
  const { can } = useStaff();
  const [page, setPage] = useState(1); const [adjust, setAdjust] = useState(false);
  const q = useQuery({ queryKey: ["rewards", "coins", userId, page], queryFn: () => api.rewards.coins(userId, { page, limit: LIMIT }), placeholderData: keepPreviousData });
  const d = q.data;
  return (
    <Card title="Diamonds" actions={can("rewards.manage") && d && <Button size="sm" variant="secondary" onClick={() => setAdjust(true)}>Adjust diamonds</Button>}>
      {q.isPending ? <div aria-busy="true" aria-label="Loading"><Skeleton className="h-16" /><Skeleton className="mt-3 h-24" /></div> : q.isError ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /> : (
        <div className="grid gap-4">
          <dl className="grid grid-cols-3 gap-3 text-sm max-sm:grid-cols-1">
            <div><dt className="text-muted">Balance</dt><dd className="mt-0.5 flex items-center gap-1.5 font-display text-2xl tabular-nums"><Coins className="size-5 text-amber-ink" aria-hidden />{Number(d.balance).toLocaleString("en-IN")}</dd></div>
            <div><dt className="text-muted">Worth</dt><dd className="mt-0.5 font-display text-2xl tabular-nums">{rupees(d.rupeeValue)}</dd></div>
            <div><dt className="text-muted">Expiring in 30 days</dt><dd className="mt-0.5 font-display text-2xl tabular-nums">{Number(d.expiringIn30Days).toLocaleString("en-IN")}</dd></div>
          </dl>
          {d.items?.length ? (
            <>
              <Table caption="Diamond history" className="border-0" tableClassName="min-w-[34rem]">
                <THead><Th>When</Th><Th className="text-right">Diamonds</Th><Th>What</Th><Th>Note</Th><Th>Expires</Th></THead>
                <tbody>
                  {d.items.map((x) => (
                    <Tr key={x.id}>
                      <Td className="whitespace-nowrap text-muted">{fmtDateTime(x.createdAt)}</Td>
                      <Td className={`text-right font-semibold tabular-nums ${x.amount < 0 ? "text-bad" : "text-ok"}`}>{signedCoins(x.amount)}</Td>
                      <Td>{humanize(x.kind)}</Td>
                      <Td className="max-w-[16rem] break-words text-muted">{x.note || <span className="text-dim">—</span>}</Td>
                      <Td className="whitespace-nowrap text-muted">{x.expiresAt ? fmtDate(x.expiresAt) : <span className="text-dim">—</span>}</Td>
                    </Tr>
                  ))}
                </tbody>
                <Pager page={page} limit={LIMIT} total={d.total} onPage={setPage} />
              </Table>
            </>
          ) : <p className="text-sm text-muted">No diamond activity yet.</p>}
        </div>
      )}
      {adjust && d && <Adjust userId={userId} balance={Number(d.balance) || 0} onClose={() => setAdjust(false)} />}
    </Card>
  );
}
