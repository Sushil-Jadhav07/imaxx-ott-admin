/**
 * The dashboard part of the Overview: one call, GET /admin/analytics/overview, for the chosen range.
 * Referrals come from the same response: real counts (zeros included) when the API sends them, and the API's own
 * "unavailable" message in their place when it does not.
 */
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { Coins, Download, Loader2, PlayCircle, Share2, Users } from "lucide-react";
import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, ErrorState, Input, Menu, Segmented, Skeleton, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDate, useStaff } from "@/lib/client";
import { rupees } from "@/lib/customerForm";
import { saveFile } from "@/lib/download";
import { daysAgo, hours, planRows, rangeProblem, rangeQuery, TOP_TITLES, watchMismatches, watchView } from "@/lib/overview";
import { Donut, Funnel, LineChart } from "@/components/charts";
import { Card, PageHead, Stat } from "@/components/ui";

const RANGES = [{ value: "7", label: "7D", aria: "Last 7 days" }, { value: "30", label: "30D", aria: "Last 30 days" }, { value: "90", label: "90D", aria: "Last 90 days" }];
const REPORTS = [["revenue", "Revenue"], ["titles", "Titles"], ["subscriptions", "Subscriptions"], ["users", "Users"], ["referrals", "Referrals"]];
const REFERRALS_UNAVAILABLE = "Referral figures are not available yet";
const NO_ACCESS = "Your role does not include analytics";
const NONE = "—";
const MESSAGES = { REPORT_NOT_AVAILABLE: "That report is not available yet.", INVALID_RANGE: "Choose a range of up to a year, with From on or before To." };
const DEFINITIONS = {
  new: "New: users whose first-ever subscription started in this range. Renewals do not count.",
  cancelled: "Cancelled: users whose subscription ended in this range and who have no plan now.",
};

const whole = (n) => Number(n ?? 0).toLocaleString("en-IN");
const compact = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n * 100) / 100));
const count = (n, one, many = `${one}s`) => `${Number(n).toLocaleString("en-IN")} ${Number(n) === 1 ? one : many}`;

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
  const seeData = can(["dashboard.view", "analytics.view"]), canExport = can("analytics.export"), seeTitles = can("content.view");
  const [from, setFrom] = useState(() => daysAgo(29)); const [to, setTo] = useState(() => daysAgo(0));
  const problem = rangeProblem(from, to);
  const preset = (n) => { setFrom(daysAgo(n - 1)); setTo(daysAgo(0)); };
  // Highlight a preset only while the dates still match it exactly.
  const active = RANGES.find((r) => to === daysAgo(0) && from === daysAgo(Number(r.value) - 1))?.value ?? null;
  const query = rangeQuery(active, from, to);

  // The previous answer stays on screen while a new range loads, so the current subscriber count never blinks.
  const q = useQuery({ queryKey: ["analytics", "overview", query], queryFn: () => api.analytics.overview({ ...query, top: TOP_TITLES }), enabled: seeData && !problem, placeholderData: keepPreviousData });
  const a = q.data, updating = q.isPlaceholderData;
  const exportReport = useMutation({
    mutationFn: (v) => api.analytics.export(v.report, query),
    onSuccess: (blob, v) => saveFile(blob, `${v.report}-${a?.range?.from ?? from}-to-${a?.range?.to ?? to}.csv`),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
  });
  // Real figures (zeros included) are shown as they are. If the API lists referrals under "unavailable" (metrics with no data source yet),
  // its reason is shown instead, even when a referrals block came with it: those figures would not be real. The block may also be missing.
  const refsReason = typeof a?.unavailable?.referrals === "string" && a.unavailable.referrals.trim() ? a.unavailable.referrals : "";
  const refs = !refsReason && a?.referrals && typeof a.referrals === "object" ? a.referrals : null;
  const refsNote = refsReason || REFERRALS_UNAVAILABLE;
  const refsOff = !!a && !refs;
  const exports = REPORTS.map(([report, label]) => {
    const off = report === "referrals" && refsOff;
    return { label, disabled: !canExport || !!problem || exportReport.isPending || off, hint: !canExport ? "No access" : off ? "Not available yet" : undefined, onSelect: () => exportReport.mutate({ report }) };
  });

  const view = a && watchView(a.watch, a.range);
  const since = view?.since && fmtDate(`${view.since}T00:00:00+05:30`);
  const noWatch = since ? `Watch time is recorded from ${since}` : "No watch time recorded yet";
  const mismatches = a ? watchMismatches(a) : [];
  const topMax = Math.max(1, ...(a?.topTitles ?? []).map((t) => Number(t.watchHours) || 0));
  const plans = a ? planRows(a.subscribers?.byPlan) : [];

  /** Why there are no figures at all, or null when there are (or when they are still loading). */
  const blocked = !seeData ? NO_ACCESS : problem || null;
  const loading = !blocked && !a && q.isPending;
  /** The call failed and there is nothing older to show: one error with Retry stands in for the cards. */
  const failed = !blocked && !a && q.isError;

  const kpi = (icon, label, value, sub, hint) => <Stat icon={icon} label={label} value={value} sub={sub} hint={hint} />;
  const referralIcon = <Share2 className="size-6" />, revenueIcon = <Coins className="size-6" />, subscriberIcon = <Users className="size-6" />, watchIcon = <PlayCircle className="size-6" />;
  const skeleton = <Skeleton className="h-full min-h-24" />;
  const kpis = () => {
    if (blocked) return [kpi(revenueIcon, "Revenue", NONE, blocked), kpi(subscriberIcon, "Active subscribers", NONE, blocked), kpi(watchIcon, "Watch hours", NONE, blocked), kpi(referralIcon, "Referrals", NONE, blocked)];
    if (loading) return [skeleton, skeleton, skeleton, skeleton];
    const r = a.revenue ?? {}, s = a.subscribers ?? {};
    return [
      updating ? skeleton : kpi(revenueIcon, "Revenue", rupees(r.net), `${count(r.payments ?? 0, "payment")}, ${rupees(r.refunds ?? 0)} refunded`, `${rupees(r.gross)} paid minus ${rupees(r.refunds)} refunded, GST included.`),
      kpi(subscriberIcon, "Active subscribers", Number(s.active).toLocaleString("en-IN"), updating ? "Updating…" : `${s.new ?? 0} new, ${s.cancelled ?? 0} cancelled`, `Active is the number of plans in force right now. ${DEFINITIONS.new} ${DEFINITIONS.cancelled}`),
      updating ? skeleton : view.measured ? kpi(watchIcon, "Watch hours", hours(a.watch.hours), view.partial ? `Recorded from ${since}` : undefined) : kpi(watchIcon, "Watch hours", NONE, noWatch),
      updating ? skeleton : refs ? kpi(referralIcon, "Referrals", whole(refs.invited), `${whole(refs.verified)} verified, ${whole(refs.rewarded)} rewarded`, "Referrals started in this range: invited, then verified once the new user qualifies, then rewarded when the coins are paid.") : kpi(referralIcon, "Referrals", NONE, "Not available yet", refsNote),
    ];
  };

  const revenueCard = () => {
    const frame = (why) => <ChartFrame label="Revenue per day" yLabel="Revenue (₹)">{why}</ChartFrame>;
    if (blocked) return frame(blocked);
    if (loading || updating) return <Skeleton className="h-[260px]" />;
    const r = a.revenue ?? {};
    if (!r.payments) return frame("No payments in this range");
    const kinds = [["subscription", "Plans"], ["rental", "Rentals"], ["purchase", "Purchases"]].filter(([k]) => r.byKind?.[k] != null);
    return (
      <>
        <LineChart label="Revenue per day" yLabel="Revenue (₹)" data={(r.daily ?? []).map((d) => [d.date, d.net])} format={compact} />
        {kinds.length > 0 && <p className="mt-2 text-xs text-dim">{kinds.map(([k, label]) => `${label} ${rupees(r.byKind[k])}`).join(" · ")}</p>}
      </>
    );
  };
  const watchCard = () => {
    const frame = (why) => <ChartFrame label="Watch hours per day" yLabel="Watch hours">{why}</ChartFrame>;
    if (blocked) return frame(blocked);
    if (loading || updating) return <Skeleton className="h-[260px]" />;
    if (!view.measured) return frame(noWatch);
    return (
      <>
        <LineChart label="Watch hours per day" tone={2} yLabel="Watch hours" data={view.series} format={compact} />
        {view.partial && <p className="mt-2 text-xs text-dim">Watch time is recorded from {since}, so earlier days are not shown.</p>}
        {mismatches.map((m) => <p key={m} role="status" className="mt-2 text-xs text-warn">{m}</p>)}
      </>
    );
  };
  const titlesCard = () => {
    const rows = a?.topTitles ?? [];
    const note = blocked ?? (loading || updating ? <Skeleton className="h-60" /> : !rows.length ? (view.measured ? "No views in this range" : noWatch) : null);
    return (
      <Table caption="Top titles by watch hours" className="border-0" tableClassName="min-w-0 sm:min-w-[26rem]">
        <THead><Th className="w-8">#</Th><Th>Title</Th><Th className="hidden sm:table-cell">Type</Th><Th className="hidden text-right md:table-cell">Viewers</Th><Th className="text-right">Watch hours</Th></THead>
        <tbody>
          {note ? <tr className="border-t border-line-soft"><td colSpan={5} className="h-72 px-3 text-center text-muted">{note}</td></tr> : rows.slice(0, TOP_TITLES).map((t) => (
            <Tr key={t.titleId}>
              <Td className="text-dim tabular-nums">{t.rank}</Td>
              <Td className="w-full max-w-0">
                <span className="flex min-w-0 items-center gap-3 font-medium">
                  {t.posterUrl ? <img src={t.posterUrl} alt="" className="size-9 shrink-0 rounded-md bg-surface-3 object-cover" /> : <span aria-hidden className="size-9 shrink-0 rounded-md bg-surface-3" />}
                  {seeTitles ? <Link to={`/content/${t.titleId}`} className="truncate hover:text-amber-ink">{t.title}</Link> : <span className="truncate">{t.title}</span>}
                </span>
              </Td>
              <Td className="hidden sm:table-cell"><Badge tone={t.type === "movie" ? "amber" : "ok"}>{t.type === "movie" ? "Movie" : "Series"}</Badge></Td>
              <Td className="hidden text-right tabular-nums md:table-cell">{t.viewers ?? NONE}</Td>
              <Td className="whitespace-nowrap"><span className="flex items-center justify-end gap-3"><span className="font-semibold tabular-nums">{hours(t.watchHours)}</span><span aria-hidden className="hidden h-2 w-24 shrink-0 rounded-full bg-surface-3 sm:block"><span className="block h-full rounded-full bg-amber" style={{ width: `${((Number(t.watchHours) || 0) / topMax) * 100}%` }} /></span></span></Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    );
  };
  const planCard = () => {
    if (blocked) return <Blank>{blocked}</Blank>;
    if (loading) return <Skeleton className="h-40" />;
    if (!plans.length) return <Blank>No active subscribers</Blank>;
    const off = a.subscribers?.autoRenewTurnedOff;
    return (
      <>
        <Donut centerLabel="Subscribers" rows={plans} />
        <p className="mt-3 text-xs text-dim">Active now{typeof off === "number" && !updating ? ` · Auto-renew turned off in this range: ${off}. Those users keep access until their period ends.` : ""}</p>
      </>
    );
  };

  const funnelCard = () => {
    const dashes = (why) => <><Funnel steps={["Invited", "Verified", "Rewarded"].map((label) => ({ label, value: NONE }))} /><p className="mt-3 text-sm text-muted">{why}</p></>;
    if (blocked) return dashes(blocked);
    if (loading || updating) return <Skeleton className="h-48" />;
    if (!refs) return dashes(refsNote);
    return (
      <>
        <Funnel steps={[["Invited", refs.invited], ["Verified", refs.verified], ["Rewarded", refs.rewarded]].map(([label, value]) => ({ label, value: whole(value) }))} />
        <p className="mt-3 text-sm text-muted">{whole(refs.held)} held for review · {whole(refs.rejected)} rejected</p>
      </>
    );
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
              trigger={<>{exportReport.isPending ? <Loader2 className="size-4 animate-spin" aria-label="Exporting" /> : <Download className="size-4" aria-hidden />}Export CSV</>} />
          </div>} />
      {failed ? <ErrorState message={errMsg(q.error, MESSAGES)} onRetry={() => q.refetch()} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" data-testid="kpis">
            {kpis().map((el, i) => <Fragment key={i}>{el}</Fragment>)}
          </div>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <Card title="Revenue per day">{revenueCard()}</Card>
            <Card title="Watch hours per day">{watchCard()}</Card>
          </div>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <Card title="Top titles by watch hours">{titlesCard()}</Card>
            <div className="grid min-w-0 content-start gap-4">
              <Card title="Subscribers by plan">{planCard()}</Card>
              <Card title="Referral funnel">{funnelCard()}</Card>
            </div>
          </div>
        </>
      )}
    </>
  );
}
