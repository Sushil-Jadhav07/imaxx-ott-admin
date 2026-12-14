"use client";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { buttonClass, ErrorState, Field, Input, Skeleton } from "@/ui";
import { api, errMsg, money } from "@/lib/client";
import { Bars, LineChart } from "@/components/charts";
import { Card, PageHead, Stat } from "@/components/ui";

const day = (offset: number) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);
export default function Page() {
  const [from, setFrom] = useState(day(30)); const [to, setTo] = useState(day(0));
  const q = useQuery({ queryKey: ["analytics", from, to], queryFn: () => api.getAnalytics({ from, to }) });
  const preset = (d: number) => { setFrom(day(d)); setTo(day(0)); };
  const a = q.data;
  return (
    <>
      <PageHead title="Overview" sub="Revenue, subscribers, watch time and referrals for the chosen dates. Demo data: 30 days are seeded." />
      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-3">
        <Field label="From">{(p) => <Input {...p} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label="To">{(p) => <Input {...p} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />}</Field>
        <div className="flex gap-2 pb-0.5">{[7, 30, 90].map((d) => <button key={d} onClick={() => preset(d)} className="h-10 rounded-md border border-line px-3 text-sm text-muted hover:text-white">Last {d} days</button>)}</div>
        <div className="ml-auto flex flex-wrap gap-2 pb-0.5">{(["revenue", "titles", "subscriptions", "referrals"] as const).map((r) => <a key={r} href={api.exportUrl(r, { from, to })} className={buttonClass("secondary", "sm")}><Download className="size-4" aria-hidden />CSV: {r}</a>)}</div>
      </div>
      {q.isLoading ? <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div> : q.error ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /> : a && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="kpis">
            <Stat label="Revenue" value={money(a.kpis.revenue)} sub={`${a.kpis.transactions} payments, ${money(a.kpis.refunds)} refunded`} />
            <Stat label="Active subscribers" value={a.kpis.activeSubscribers} sub={`${a.kpis.newSubscribers} new, ${a.kpis.cancellations} cancelled`} />
            <Stat label="Watch hours" value={Math.round(a.kpis.watchHours).toLocaleString("en-IN")} />
            <Stat label="Referrals" value={a.kpis.referrals} sub={`${a.kpis.qualifiedReferrals} rewarded`} />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Revenue per day"><LineChart label="Revenue per day" data={a.series.map((s) => [s.date, s.revenue])} format={(n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)))} /></Card>
            <Card title="Watch hours per day"><LineChart label="Watch hours per day" color="#3CC7FF" data={a.series.map((s) => [s.date, s.watchHours])} /></Card>
            <Card title="Top titles by watch hours">{a.topTitles.length ? <Bars rows={a.topTitles.map((t) => ({ label: t.name, value: Math.round(t.hours * 10) / 10 }))} /> : <p className="text-sm text-muted">No views in this range.</p>}</Card>
            <Card title="Subscribers by plan">{a.planMix.length ? <Bars rows={a.planMix.map((p) => ({ label: p.name, value: p.count }))} /> : <p className="text-sm text-muted">No subscribers.</p>}
              <h3 className="mb-2 mt-5 text-sm font-semibold">Referral funnel</h3><Bars rows={[{ label: "Invited", value: a.referralFunnel.invited }, { label: "Verified", value: a.referralFunnel.verified }, { label: "Rewarded", value: a.referralFunnel.qualified }]} /></Card>
          </div>
        </>)}
    </>
  );
}
