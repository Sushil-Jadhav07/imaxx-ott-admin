/**
 * The dashboard part of the Overview. Money comes from GET /admin/transactions, subscribers from GET /admin/plans.
 * The API has no watch or referral figures yet, so those cards keep their place and say so.
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import { Coins, Download, Loader2, PlayCircle, Share2, Users } from "lucide-react";
import { useState } from "react";
import { ErrorState, Input, Menu, Segmented, Skeleton, Table, Th, THead, useToast } from "@/ui";
import { api, errMsg, fmtDate, useStaff } from "@/lib/client";
import { dayEnd, dayStart, rupees } from "@/lib/customerForm";
import { saveFile } from "@/lib/download";
import { daysAgo, latestPayments, PAYMENT_CAP, paymentTotals, planMix, revenuePerDay, spanDays } from "@/lib/overview";
import { Donut, Funnel, LineChart } from "@/components/charts";
import { Card, PageHead, Stat } from "@/components/ui";
import { asList } from "@/components/list";
import { PAYMENT_MESSAGES } from "@/components/users/messages";

const RANGES = [{ value: "7", label: "7D", aria: "Last 7 days" }, { value: "30", label: "30D", aria: "Last 30 days" }, { value: "90", label: "90D", aria: "Last 90 days" }];
const WATCH_SOON = "Available once watch analytics is live";
const REFERRAL_SOON = "Available once referral analytics is live";
const NO_PAYMENTS_ACCESS = "Your role does not include payments";
const NO_PLANS_ACCESS = "Your role does not include plans";
const BAD_RANGE = "Pick a From date on or before the To date";
const NONE = "—";

const compact = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n * 100) / 100));

/** The gridlines of a LineChart with nothing plotted and no numbers, so a card without data keeps its shape. */
const ChartFrame = ({ label, yLabel, children }) => (
  <div className="relative">
    <div aria-hidden><LineChart data={[]} label={label} yLabel={yLabel} format={() => ""} /></div>
    <p className="absolute inset-0 grid place-content-center px-12 text-center text-sm text-muted"><span className="rounded-lg bg-surface px-3 py-2">{children}</span></p>
  </div>
);

const Blank = ({ children }) => (
  <div className="grid min-h-40 place-content-center justify-items-center gap-1 text-center">
    <p className="font-display text-3xl text-dim">{NONE}</p>
    <p className="text-sm text-muted">{children}</p>
  </div>
);

export default function AnalyticsOverview() {
  const { can } = useStaff(); const { toast } = useToast();
  const seeMoney = can("transactions.view"), seePlans = can("plans.manage");
  const [from, setFrom] = useState(() => daysAgo(29)); const [to, setTo] = useState(() => daysAgo(0));
  // A date that is half typed or cleared must not reach the server.
  const rangeOk = from >= "2000-01-01" && from <= to;
  const range = { from: dayStart(from), to: dayEnd(to) };
  const preset = (n) => { setFrom(daysAgo(n - 1)); setTo(daysAgo(0)); };
  // Highlight a preset only while the dates still match it exactly.
  const active = RANGES.find((r) => to === daysAgo(0) && from === daysAgo(Number(r.value) - 1))?.value ?? null;

  const money = useQuery({ queryKey: ["transactions", "overview", from, to], queryFn: () => latestPayments(api.transactions.list, range), enabled: seeMoney && rangeOk });
  const plans = useQuery({ queryKey: ["plans"], queryFn: async () => asList(await api.plans.list()), enabled: seePlans });
  const exportRevenue = useMutation({
    mutationFn: (v) => api.transactions.export(v.range),
    onSuccess: (blob, v) => saveFile(blob, v.name),
    onError: (e) => toast(errMsg(e, PAYMENT_MESSAGES), "bad"),
  });

  const exports = [
    { label: "Revenue", disabled: !seeMoney || !rangeOk || exportRevenue.isPending, hint: seeMoney ? undefined : "No access", onSelect: () => exportRevenue.mutate({ range, name: `revenue-${from}-to-${to}.csv` }) },
    ...["Titles", "Subscriptions", "Referrals"].map((label) => ({ label, disabled: true, hint: "Coming soon" })),
  ];

  const totals = money.data && paymentTotals(money.data.rows);
  const mix = plans.data && planMix(plans.data);

  const failed = (q) => <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} />;
  const kpiLoading = <Skeleton className="h-full min-h-24" />;
  const emptyStat = (icon, label, why) => <Stat icon={icon} label={label} value={NONE} sub={why} />;

  const revenueIcon = <Coins className="size-6" />, subscriberIcon = <Users className="size-6" />;
  const revenueStat = () => {
    if (!seeMoney) return emptyStat(revenueIcon, "Revenue", NO_PAYMENTS_ACCESS);
    if (!rangeOk) return emptyStat(revenueIcon, "Revenue", BAD_RANGE);
    if (money.isPending) return kpiLoading;
    if (money.isError) return failed(money);
    const net = money.data.netRevenue;
    const counted = `${totals.count} payment${totals.count === 1 ? "" : "s"}, ${rupees(totals.refunded)} refunded`;
    return <Stat icon={revenueIcon} label="Revenue" value={typeof net === "number" ? rupees(net) : NONE} sub={money.data.capped ? `Latest ${PAYMENT_CAP} only: ${counted}` : counted} />;
  };
  const subscriberStat = () => {
    if (!seePlans) return emptyStat(subscriberIcon, "Active subscribers", NO_PLANS_ACCESS);
    if (plans.isPending) return kpiLoading;
    if (plans.isError) return failed(plans);
    if (!mix) return emptyStat(subscriberIcon, "Active subscribers", "The server sent no subscriber counts");
    return <Stat icon={subscriberIcon} label="Active subscribers" value={mix.reduce((a, r) => a + r.value, 0).toLocaleString("en-IN")} />;
  };

  const revenueChart = () => {
    const frame = (why) => <ChartFrame label="Revenue per day" yLabel="Revenue (₹)">{why}</ChartFrame>;
    if (!seeMoney) return frame(NO_PAYMENTS_ACCESS);
    if (!rangeOk) return frame(BAD_RANGE);
    if (money.isPending) return <Skeleton className="h-[260px]" />;
    if (money.isError) return failed(money);
    if (spanDays(from, to) > 366) return frame("Choose a range of up to a year to see it day by day");
    if (!totals.count) return frame("No payments in this range");
    const data = revenuePerDay(money.data, from, to);
    return (
      <>
        <LineChart label="Revenue per day" yLabel="Revenue (₹)" data={data} format={compact} />
        {money.data.capped && <p className="mt-2 text-xs text-dim">Only the latest {PAYMENT_CAP} payments are counted. The chart starts on {fmtDate(data[0][0])}, and that day may be incomplete.</p>}
      </>
    );
  };
  const planCard = () => {
    if (!seePlans) return <Blank>{NO_PLANS_ACCESS}</Blank>;
    if (plans.isPending) return <Skeleton className="h-40" />;
    if (plans.isError) return failed(plans);
    if (!mix) return <Blank>The server sent no subscriber counts</Blank>;
    if (!mix.length) return <Blank>No plans yet</Blank>;
    return <Donut centerLabel="Subscribers" rows={mix} />;
  };

  return (
    <>
      <PageHead title="Overview" sub="Performance and engagement across your OTT platform."
        actions={
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <Segmented label="Date range" value={active} onChange={(v) => preset(Number(v))} options={RANGES} />
            <label className="flex min-w-[9.5rem] flex-1 items-center gap-2 text-sm text-muted sm:flex-none">From<Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-10 min-w-0 flex-1 sm:w-40 sm:flex-none" /></label>
            <label className="flex min-w-[9.5rem] flex-1 items-center gap-2 text-sm text-muted sm:flex-none">To<Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-10 min-w-0 flex-1 sm:w-40 sm:flex-none" /></label>
            <Menu items={exports}
              trigger={<>{exportRevenue.isPending ? <Loader2 className="size-4 animate-spin" aria-label="Exporting" /> : <Download className="size-4" aria-hidden />}Export CSV</>} />
          </div>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" data-testid="kpis">
        {revenueStat()}
        {subscriberStat()}
        {emptyStat(<PlayCircle className="size-6" />, "Watch hours", WATCH_SOON)}
        {emptyStat(<Share2 className="size-6" />, "Referrals", REFERRAL_SOON)}
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card title="Revenue per day">{revenueChart()}</Card>
        <Card title="Watch hours per day"><ChartFrame label="Watch hours per day" yLabel="Watch hours">{WATCH_SOON}</ChartFrame></Card>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card title="Top titles by watch hours">
          <Table caption="Top titles by watch hours" className="border-0" tableClassName="min-w-0 sm:min-w-[26rem]">
            <THead><Th className="w-8">#</Th><Th>Title</Th><Th className="hidden sm:table-cell">Type</Th><Th className="text-right">Watch hours</Th></THead>
            <tbody><tr className="border-t border-line-soft"><td colSpan={4} className="h-72 px-3 text-center text-muted">{WATCH_SOON}</td></tr></tbody>
          </Table>
        </Card>
        <div className="grid min-w-0 content-start gap-4">
          <Card title="Subscribers by plan">{planCard()}</Card>
          <Card title="Referral funnel">
            <Funnel steps={["Invited", "Verified", "Rewarded"].map((label) => ({ label, value: NONE }))} />
            <p className="mt-3 text-sm text-muted">{REFERRAL_SOON}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
