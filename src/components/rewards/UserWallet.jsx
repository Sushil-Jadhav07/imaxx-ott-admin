/** One user's IMAXX wallet (rupees from scratch card cashback, used at checkout): balance, history and (with rewards.manage) manual changes. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, ErrorState, Field, Input, Notice, Segmented, Skeleton, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { rupees } from "@/lib/customerForm";
import { humanize } from "@/lib/communityForm";
import { Card } from "@/components/ui";
import { PAGE_SIZE, Pager } from "@/components/list";

const LIMIT = PAGE_SIZE;
const MAX = 100000;
const MESSAGES = { INSUFFICIENT_WALLET: "The wallet does not have that much." };
const KIND = { scratch_cashback: "Scratch card cashback", checkout: "Used at checkout", checkout_release: "Given back (payment not completed)", admin_adjust: "Changed by staff" };
const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${rupees(Math.abs(n))}`;

function Adjust({ userId, balance, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState({ direction: "add", amount: "", note: "" }); const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => api.rewards.adjustWallet(userId, { amount: (v.direction === "remove" ? -1 : 1) * Number(v.amount), note: v.note.trim() }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rewards", "wallet", userId] }); toast(v.direction === "add" ? "Money added" : "Money removed"); onClose(); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    const n = Number(v.amount);
    if (!(n > 0) || Math.round(n * 100) !== n * 100) return setErr("Enter an amount in rupees above 0 (at most 2 decimals).");
    if (n > MAX) return setErr(`At most ${rupees(MAX)} at once.`);
    if (v.direction === "remove" && n > balance) return setErr(`The wallet has ${rupees(balance)}, so that much cannot be removed.`);
    if (v.note.trim().length < 3) return setErr("Add a short note (why).");
    save.mutate();
  };
  return (
    <Dialog open onClose={onClose} title="Adjust wallet" description="The change is added to the user's wallet history with your note, and recorded in the audit log."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="wallet-form" loading={save.isPending}>{v.direction === "add" ? "Add money" : "Remove money"}</Button></>}>
      <form id="wallet-form" onSubmit={submit} noValidate className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <Segmented label="Direction" value={v.direction} onChange={(d) => setV((s) => ({ ...s, direction: d }))} options={[{ value: "add", label: "Add money" }, { value: "remove", label: "Remove money" }]} />
        <Field label="Amount (₹)">{(p) => <Input {...p} inputMode="decimal" autoFocus value={v.amount} onChange={(e) => setV((s) => ({ ...s, amount: e.target.value }))} />}</Field>
        <Field label="Note" hint="Why you are changing the balance">{(p) => <Textarea {...p} rows={3} maxLength={300} value={v.note} onChange={(e) => setV((s) => ({ ...s, note: e.target.value }))} />}</Field>
      </form>
    </Dialog>
  );
}

export default function UserWallet({ userId }) {
  const { can } = useStaff();
  const [page, setPage] = useState(1); const [adjust, setAdjust] = useState(false);
  const q = useQuery({ queryKey: ["rewards", "wallet", userId, page], queryFn: () => api.rewards.wallet(userId, { page, limit: LIMIT }), placeholderData: keepPreviousData });
  const d = q.data;
  return (
    <Card title="Wallet" actions={can("rewards.manage") && d && <Button size="sm" variant="secondary" onClick={() => setAdjust(true)}>Adjust wallet</Button>}>
      {q.isPending ? <Skeleton className="h-24" /> : q.isError ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /> : (
        <div className="grid gap-4">
          <div>
            <p className="text-sm text-muted">Balance</p>
            <p className="mt-0.5 flex items-center gap-1.5 font-display text-2xl tabular-nums"><Wallet className="size-5 text-amber-ink" aria-hidden />{rupees(d.balance)}</p>
            <p className="mt-1 text-xs text-dim">Cashback from scratch cards. It pays automatically at checkout.</p>
          </div>
          {d.items?.length ? (
            <Table caption="Wallet history" className="border-0" tableClassName="min-w-[30rem]">
              <THead><Th>When</Th><Th className="text-right">Amount</Th><Th>What</Th><Th>Note</Th></THead>
              <tbody>
                {d.items.map((x) => (
                  <Tr key={x.id}>
                    <Td className="whitespace-nowrap text-muted">{fmtDateTime(x.createdAt)}</Td>
                    <Td className={`text-right font-semibold tabular-nums ${x.amount < 0 ? "text-bad" : "text-ok"}`}>{signed(x.amount)}</Td>
                    <Td>{KIND[x.kind] ?? humanize(x.kind)}</Td>
                    <Td className="max-w-[16rem] break-words text-muted">{x.note || <span className="text-dim">—</span>}</Td>
                  </Tr>
                ))}
              </tbody>
              <Pager page={page} limit={LIMIT} total={d.total} onPage={setPage} />
            </Table>
          ) : <p className="text-sm text-muted">No wallet activity yet.</p>}
        </div>
      )}
      {adjust && d && <Adjust userId={userId} balance={Number(d.balance) || 0} onClose={() => setAdjust(false)} />}
    </Card>
  );
}
