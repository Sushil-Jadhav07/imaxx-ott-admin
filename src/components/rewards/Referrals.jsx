/** Referrals and the review queue: held referrals are approved (both users are paid, once) or rejected. */
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, ConfirmDialog, cn, Select, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { REFERRAL_STATUSES } from "@/contracts";
import { humanize, referralActions } from "@/lib/communityForm";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { REFERRAL_TONE, REWARD_MESSAGES } from "@/components/community/messages";

const LIMIT = PAGE_SIZE;
const who = (u) => u?.name || u?.email || "A viewer";

function Person({ u }) {
  const { can } = useStaff();
  if (!u) return <span className="text-dim">—</span>;
  return <><p className="truncate">{u.id && can("users.view") ? <Link to={`/users/${u.id}`} className="hover:text-amber-ink">{who(u)}</Link> : who(u)}</p>{u.name && u.email && <p className="truncate text-xs text-dim">{u.email}</p>}</>;
}

export default function Referrals() {
  const f = useFilters(); const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("rewards.manage");
  const query = { status: f.get("status") || undefined, flagged: f.get("flagged") || undefined, q: f.get("q") || undefined, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["rewards", "referrals", query], queryFn: () => api.rewards.referrals(query), placeholderData: keepPreviousData });
  const [dialog, setDialog] = useState(null);
  const items = q.data?.items ?? [];
  const filtered = !!(query.status || query.flagged || query.q);
  const chip = (on, label, set) => <button type="button" aria-pressed={on} onClick={set} className={cn("inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium", on ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text")}>{label}</button>;
  const reject = dialog?.action === "reject";
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quick filters">
          {chip(!filtered, "All", () => f.setMany({ status: "", flagged: "", q: "" }))}
          {chip(query.status === "held", "Needs review", () => f.setMany({ status: "held", flagged: "" }))}
          {chip(query.flagged === "true", "Flagged", () => f.setMany({ status: "", flagged: "true" }))}
        </div>
        <Select variant="filter" aria-label="Status" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "Any status" }, ...REFERRAL_STATUSES.map(([value, label]) => ({ value, label }))]} />
        <SearchBox label="Email or code" value={f.get("q")} onChange={(v) => f.set("q", v)} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No referrals match", text: "Change the search or the filters." } : { title: "No referrals yet", text: "Referrals appear here once viewers start inviting friends." }}>
        <Table caption="Referrals" tableClassName="min-w-[60rem]">
          <THead><Th>Code</Th><Th>Referrer</Th><Th>Joined</Th><Th>Status</Th><Th>Risk flags</Th><Th className="text-right">Coins</Th><Th>Started</Th>{manage && <Th className="text-right">Decision</Th>}</THead>
          <tbody>
            {items.map((r) => (
              <Tr key={r.id}>
                <Td className="whitespace-nowrap font-mono text-xs">{r.code}</Td>
                <Td className="max-w-[12rem]"><Person u={r.referrer} /></Td>
                <Td className="max-w-[12rem]"><Person u={r.referee} /></Td>
                <Td>
                  <Badge tone={REFERRAL_TONE[r.status] ?? "neutral"}>{REFERRAL_STATUSES.find(([v]) => v === r.status)?.[1] ?? humanize(r.status)}</Badge>
                  {r.review && <p className="mt-1 max-w-[12rem] text-xs text-muted">{r.review.note ? `${r.review.note} · ` : ""}{r.review.by ?? ""}</p>}
                </Td>
                <Td>{r.riskFlags?.length ? <span className="flex flex-wrap gap-1">{r.riskFlags.map((x) => <Badge key={x} tone="warn">{humanize(x)}</Badge>)}</span> : <span className="text-dim">None</span>}</Td>
                <Td className="whitespace-nowrap text-right tabular-nums">{r.coins ? `${r.coins.referrer ?? 0} + ${r.coins.referee ?? 0}` : "—"}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDateTime(r.createdAt)}</Td>
                {manage && (
                  <Td className="text-right">
                    <span className="inline-flex gap-2">
                      {referralActions(r).includes("approve") && <Button size="sm" aria-label={`Approve referral ${r.code}`} onClick={() => setDialog({ r, action: "approve" })}>Approve</Button>}
                      {referralActions(r).includes("reject") && <Button size="sm" variant={r.status === "rewarded" ? "danger" : "secondary"} aria-label={`Reject referral ${r.code}`} onClick={() => setDialog({ r, action: "reject" })}>Reject</Button>}
                    </span>
                  </Td>
                )}
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      {dialog && (
        <ConfirmDialog open onClose={() => setDialog(null)} danger={reject && dialog.r.status === "rewarded"} confirmLabel={reject ? "Reject" : "Approve and pay out"} optionalReason reasonLabel="Note (kept in the audit log)" reasonMaxLength={300}
          title={reject ? `Reject referral ${dialog.r.code}?` : `Approve referral ${dialog.r.code}?`}
          description={reject ? (dialog.r.status === "rewarded" ? "It was already paid out. Rejecting takes the coins back from both users." : "No coins are paid for this referral.") : "Both users get their coins, once. This cannot be repeated."}
          onConfirm={async (note) => {
            try { await api.rewards.decideReferral(dialog.r.id, { action: dialog.action, ...(note ? { note } : {}) }); } catch (e) { qc.invalidateQueries({ queryKey: ["rewards"] }); throw new Error(errMsg(e, REWARD_MESSAGES), { cause: e }); }
            qc.invalidateQueries({ queryKey: ["rewards"] }); toast(reject ? "Referral rejected" : "Referral approved");
          }} />
      )}
    </>
  );
}
