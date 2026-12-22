/** Referral funnel, coins and top referrers for a date range (GET /admin/rewards/stats). */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Coins, Gift, Hourglass, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, ErrorState, Skeleton, Table, Td, Th, THead, Tr } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { Funnel } from "@/components/charts";
import { RangePicker, useRange } from "@/components/RangePicker";
import { Card, Stat } from "@/components/ui";

const n = (v) => Number(v ?? 0).toLocaleString("en-IN");

export default function Stats({ onOpenQueue }) {
  const { can } = useStaff();
  const range = useRange();
  const q = useQuery({ queryKey: ["rewards", "stats", range.query], queryFn: () => api.rewards.stats(range.query), enabled: !range.problem, placeholderData: keepPreviousData });
  const a = q.data, updating = q.isPlaceholderData;
  const r = a?.referrals ?? {}, c = a?.coins ?? {}, top = a?.topReferrers ?? [];
  const sk = <Skeleton className="h-24" />;
  const card = (key, icon, label, value, sub) => (a && !updating ? <Stat key={key} icon={icon} label={label} value={value} sub={sub} /> : <div key={key}>{sk}</div>);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">The funnel counts referrals started in the range. Coins issued and used are counted in the range; the outstanding balance is as of now.</p><RangePicker range={range} /></div>
      {range.problem ? <p role="status" className="rounded-xl border border-dashed border-line px-6 py-12 text-center text-muted">{range.problem}</p>
        : q.isError && !a ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /> : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" data-testid="reward-kpis">
              {card("wait", <Hourglass className="size-6" />, "Awaiting review", n(a?.awaitingReview), <button type="button" className="text-amber-ink hover:underline" onClick={onOpenQueue}>Open the review queue</button>)}
              {card("issued", <Gift className="size-6" />, "Coins issued", n(c.issued), "In this range")}
              {card("redeemed", <Coins className="size-6" />, "Coins used", n(c.redeemed), "In this range")}
              {card("out", <Coins className="size-6" />, "Coins outstanding", n(c.outstanding), "All balances now")}
            </div>
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <Card title="Referral funnel">
                {a && !updating ? (
                  <>
                    <Funnel steps={[["Invited", r.invited], ["Verified", r.verified], ["Rewarded", r.rewarded]].map(([label, v]) => ({ label, value: n(v) }))} />
                    <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted"><Share2 className="size-4" aria-hidden /><Badge tone="warn">{n(r.held)} held</Badge><Badge tone="bad">{n(r.rejected)} rejected</Badge></p>
                  </>
                ) : <Skeleton className="h-48" />}
              </Card>
              <Card title="Top referrers">
                {!a || updating ? <Skeleton className="h-48" /> : !top.length ? <p className="grid min-h-40 place-content-center text-center text-sm text-muted">No referrals in this range.</p> : (
                  <Table caption="Top referrers" className="border-0" tableClassName="min-w-[28rem]">
                    <THead><Th className="w-8">#</Th><Th>Referrer</Th><Th className="text-right">Invited</Th><Th className="text-right">Verified</Th><Th className="text-right">Rewarded</Th><Th className="text-right">Coins earned</Th></THead>
                    <tbody>
                      {top.map((t, i) => {
                        const name = t.user?.name || t.user?.email || "A viewer";
                        return (
                          <Tr key={t.user?.id ?? i}>
                            <Td className="text-dim tabular-nums">{t.rank ?? i + 1}</Td>
                            <Td className="max-w-[14rem] truncate font-medium">{t.user?.id && can("users.view") ? <Link to={`/users/${t.user.id}`} className="hover:text-amber-ink">{name}</Link> : name}</Td>
                            <Td className="text-right tabular-nums">{n(t.invited)}</Td><Td className="text-right tabular-nums">{n(t.verified)}</Td><Td className="text-right tabular-nums">{n(t.rewarded)}</Td><Td className="text-right font-semibold tabular-nums">{n(t.coinsEarned)}</Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                )}
              </Card>
            </div>
          </>
        )}
    </>
  );
}
