/** How a creator's titles performed in a date range (GET /admin/creators/{id}/performance). */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge, ErrorState, Skeleton, Table, Td, Th, THead, Tr } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { rupees } from "@/lib/customerForm";
import { hours } from "@/lib/overview";
import { LineChart } from "@/components/charts";
import { RangePicker, useRange } from "@/components/RangePicker";
import { Card } from "@/components/ui";

const compact = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n * 100) / 100));
const whole = (n) => Number(n ?? 0).toLocaleString("en-IN");

const Fact = ({ label, value, note }) => <div><dt className="text-muted">{label}</dt><dd className="mt-0.5 font-display text-2xl tabular-nums">{value}</dd>{note && <p className="mt-0.5 text-xs text-dim">{note}</p>}</div>;

export function Performance({ creator }) {
  const { can } = useStaff();
  const range = useRange();
  const q = useQuery({ queryKey: ["creators", "performance", creator.id, range.query], queryFn: () => api.creators.performance(creator.id, range.query), enabled: !range.problem, placeholderData: keepPreviousData });
  const a = q.data, updating = q.isPlaceholderData;
  const daily = (a?.watch?.daily ?? []).filter((d) => d?.date).map((d) => [d.date, Number(d.hours) || 0]);
  const rev = a?.revenue ?? {};
  return (
    <Card title="Performance" actions={<RangePicker range={range} />}>
      {range.problem ? <p role="status" className="py-8 text-center text-muted">{range.problem}</p>
        : q.isError && !a ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} />
        : !a || updating ? <div aria-busy="true" aria-label="Loading"><Skeleton className="h-24" /><Skeleton className="mt-3 h-52" /></div> : (
          <div className="grid gap-5">
            <dl className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-4">
              <Fact label="Watch hours" value={hours(a.watch?.hours ?? 0)} />
              <Fact label="Viewers" value={whole(a.watch?.viewers)} />
              <Fact label="Rent and buy revenue" value={rupees(rev.net ?? 0)} note={`${rupees(rev.gross ?? 0)} paid, ${whole(rev.purchases)} ${rev.purchases === 1 ? "purchase" : "purchases"}`} />
              <Fact label="Estimated share" value={rev.estimatedShare === null || rev.estimatedShare === undefined ? "—" : rupees(rev.estimatedShare)} note={rev.estimatedShare === null || rev.estimatedShare === undefined ? (creator.revenueSharePercent == null ? "No revenue share is set for this creator" : "Not available") : `At ${creator.revenueSharePercent}%`} />
            </dl>
            {rev.note && <p className="text-xs text-dim">{rev.note}</p>}
            {daily.length > 0 && <LineChart label="Watch hours per day" yLabel="Watch hours" data={daily} format={compact} />}
            {a.topTitles?.length ? (
              <Table caption="Top titles of this creator" className="border-0" tableClassName="min-w-[26rem]">
                <THead><Th className="w-8">#</Th><Th>Title</Th><Th>Type</Th><Th className="text-right">Viewers</Th><Th className="text-right">Watch hours</Th></THead>
                <tbody>
                  {a.topTitles.map((t) => (
                    <Tr key={t.titleId}>
                      <Td className="text-dim tabular-nums">{t.rank}</Td>
                      <Td className="max-w-[16rem] truncate font-medium">{can("content.view") ? <Link to={`/content/${t.titleId}`} className="hover:text-amber-ink">{t.title}</Link> : t.title}</Td>
                      <Td><Badge tone={t.type === "movie" ? "amber" : "ok"}>{t.type === "movie" ? "Movie" : "Series"}</Badge></Td>
                      <Td className="text-right tabular-nums">{whole(t.viewers)}</Td><Td className="text-right font-semibold tabular-nums">{hours(t.watchHours)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : <p className="text-sm text-muted">No titles were watched in this range.</p>}
          </div>
        )}
    </Card>
  );
}
