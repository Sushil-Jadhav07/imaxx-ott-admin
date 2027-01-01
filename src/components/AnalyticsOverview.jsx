/**
 * The Overview dashboard: one call, GET /admin/analytics/overview, for the chosen range.
 * Referrals come from the same response: real counts (zeros included) when the API sends them, and the API's own
 * "unavailable" message in their place when it does not. Nothing is compared with an earlier period, because the API
 * does not return one.
 */
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { CalendarDays, Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, ErrorState, Input, Menu, Segmented, Skeleton, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { rupees } from "@/lib/customerForm";
import { saveFile } from "@/lib/download";
import { daysAgo, hours, planRows, rangeProblem, rangeQuery, TOP_TITLES, watchMismatches, watchView } from "@/lib/overview";
import { BarChart, LineChart } from "@/components/charts";
import { PageHead } from "@/components/ui";
import { DashboardSkeleton } from "@/components/Loaders";

const RANGES = [{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }];
const CUSTOM = { value: "custom", label: <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden />Custom</span>, aria: "Custom dates" };
const REPORTS = [["revenue", "Revenue"], ["titles", "Titles"], ["subscriptions", "Subscriptions"], ["users", "Users"], ["referrals", "Referrals"]];
const REFERRALS_UNAVAILABLE = "Referral figures are not available yet";
const NO_ACCESS = "Your role does not include analytics";
const NONE = "—";
const MESSAGES = { REPORT_NOT_AVAILABLE: "That report is not available yet.", INVALID_RANGE: "Choose a range of up to a year, with From on or before To." };
const DEFINITIONS = {
  new: "Users whose first-ever subscription started in this range. Renewals do not count.",
  cancelled: "Users whose subscription ended in this range and who have no plan now.",
};
/** Bar colours in order: amber, green, blue, violet, orange, stone. */
const SERIES = [1, 2, 4, 5, 6, 3].map((n) => `var(--color-chart-${n})`);
const KINDS = [["subscription", "Subscription", SERIES[0]], ["rental", "Rental", SERIES[1]], ["purchase", "Purchase", SERIES[2]]];

const whole = (n) => Number(n ?? 0).toLocaleString("en-IN");
const compact = (n) => (n >= 1e5 ? `${Math.round(n / 1e4) / 10}L` : n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n * 100) / 100));
const rupeeAxis = (n) => `₹${compact(n)}`;
const pct = (part, total) => (total > 0 ? `${(Math.round((part / total) * 1000) / 10).toLocaleString("en-IN")}%` : "0%");
const dayText = (iso, year = false) => new Date(`${iso}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "Asia/Kolkata" });
const istNow = (ms) => `${new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST`;

/** A card with a title, an optional line under it and something on the right. */
const Panel = ({ title, sub, aside, children, className = "" }) => (
  <section className={`min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-card ${className}`}>
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0"><h2 className="text-base font-semibold">{title}</h2>{sub && <p className="mt-0.5 text-xs text-dim">{sub}</p>}</div>
      {aside && <div className="shrink-0 text-right">{aside}</div>}
    </div>
    {children}
  </section>
);

const Tile = ({ label, value, sub, hint, accent, loading }) => (
  <div className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-card">
    <p className="text-[13px] text-muted">{label}</p>
    {loading ? <><Skeleton className="mt-2 h-9 w-32" /><Skeleton className="mt-2 h-3.5 w-24" /></> : <>
      <p className={`mt-1.5 truncate font-display text-[1.9rem] leading-tight tabular-nums ${accent ? "text-amber-ink" : ""}`}>{value}</p>
      {sub && <p className={`mt-1 truncate text-xs text-dim ${hint ? "cursor-help underline decoration-dotted underline-offset-2" : ""}`} title={hint}>{sub}</p>}
      {hint && <span className="sr-only">{hint}</span>}
    </>}
  </div>
);

/** A bar with a label and a value above it. */
const Meter = ({ label, value, share, color, strong }) => (
  <li>
    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium">{label}</span><span className={`shrink-0 tabular-nums ${strong ? "font-semibold text-amber-ink" : "text-muted"}`}>{value}</span></div>
    <span aria-hidden className="block h-2 rounded-full bg-surface-3"><span className="block h-full rounded-full" style={{ width: `${Math.max(share * 100, share > 0 ? 2 : 0)}%`, background: color }} /></span>
  </li>
);

/** The gridlines of a LineChart with nothing plotted and no numbers, so a card without data keeps its shape. */
const ChartFrame = ({ label, children }) => (
  <div className="relative">
    <div aria-hidden><LineChart data={[]} label={label} format={() => ""} height={240} /></div>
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
  const [from, setFrom] = useState(() => daysAgo(29)); const [to, setTo] = useState(() => daysAgo(0)); const [custom, setCustom] = useState(false);
  const problem = rangeProblem(from, to);
  // A preset counts only while the dates still match it exactly.
  const active = RANGES.find((r) => to === daysAgo(0) && from === daysAgo(Number(r.value) - 1))?.value ?? null;
  const pick = (v) => { if (v === "custom") return setCustom(true); setCustom(false); setFrom(daysAgo(Number(v) - 1)); setTo(daysAgo(0)); };
  const query = rangeQuery(active, from, to);

  // The previous answer stays on screen while a new range loads, so the current subscriber count never blinks.
  const q = useQuery({ queryKey: ["analytics", "overview", query], queryFn: () => api.analytics.overview({ ...query, top: TOP_TITLES }), enabled: seeData && !problem, placeholderData: keepPreviousData });
  const a = q.data, updating = q.isPlaceholderData;
  const exportReport = useMutation({
    mutationFn: (v) => api.analytics.export(v.report, query),
    onSuccess: (blob, v) => saveFile(blob, `${v.report}-${a?.range?.from ?? from}-to-${a?.range?.to ?? to}.csv`),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
  });
  // If the API lists referrals under "unavailable", its reason is shown instead, even when a referrals block came with it.
  const refsReason = typeof a?.unavailable?.referrals === "string" && a.unavailable.referrals.trim() ? a.unavailable.referrals : "";
  const refs = !refsReason && a?.referrals && typeof a.referrals === "object" ? a.referrals : null;
  const refsNote = refsReason || REFERRALS_UNAVAILABLE;
  const exports = REPORTS.map(([report, label]) => {
    const off = report === "referrals" && !!a && !refs;
    return { label, disabled: !canExport || !!problem || exportReport.isPending || off, hint: !canExport ? "No access" : off ? "Not available yet" : undefined, onSelect: () => exportReport.mutate({ report }) };
  });

  const view = a && watchView(a.watch, a.range);
  const since = view?.since && dayText(view.since, true);
  const noWatch = since ? `Watch time is recorded from ${since}` : "No watch time recorded yet";
  const mismatches = a ? watchMismatches(a) : [];
  const plans = a ? planRows(a.subscribers?.byPlan) : [];

  /** Why there are no figures at all, or null when there are (or when they are still loading). */
  const blocked = !seeData ? NO_ACCESS : problem || null;
  const loading = !blocked && !a && q.isPending;
  const failed = !blocked && !a && q.isError;
  const busy = loading || updating;
  const rangeText = a?.range ? `${dayText(a.range.from, true)} – ${dayText(a.range.to, true)}` : "";
  const r = a?.revenue ?? {}, s = a?.subscribers ?? {}, u = a?.users ?? {};

  const tiles = () => {
    if (blocked) return ["Net revenue", "Active subscribers", "New subscribers", "Cancelled", "Total users", "Watch hours"].map((label) => <Tile key={label} label={label} value={NONE} sub={blocked} />);
    const days = Math.max(1, view?.series.length ?? 1);
    const churnBase = Number(s.active ?? 0) + Number(s.cancelled ?? 0);
    return [
      <Tile key="rev" accent label="Net revenue" loading={busy} value={rupees(r.net)} sub={`Gross ${rupees(r.gross)} · ${whole(r.payments)} payments`} hint={`${rupees(r.gross)} paid minus ${rupees(r.refunds ?? 0)} refunded, GST included.`} />,
      <Tile key="act" label="Active subscribers" loading={loading} value={whole(s.active)} sub={updating ? "Updating…" : `${Number(s.new ?? 0) - Number(s.cancelled ?? 0) >= 0 ? "+" : ""}${whole(Number(s.new ?? 0) - Number(s.cancelled ?? 0))} net in this range`} hint="Plans in force right now. Net is new minus cancelled in this range." />,
      <Tile key="new" label="New subscribers" loading={busy} value={whole(s.new)} sub={typeof s.autoRenewTurnedOff === "number" ? `${whole(s.autoRenewTurnedOff)} turned auto-renew off` : "First-ever subscriptions"} hint={DEFINITIONS.new} />,
      <Tile key="can" label="Cancelled" loading={busy} value={whole(s.cancelled)} sub={`${pct(s.cancelled ?? 0, churnBase)} churn in this range`} hint={`${DEFINITIONS.cancelled} Churn is cancelled ÷ (active + cancelled).`} />,
      <Tile key="usr" label="Total users" loading={busy} value={whole(u.total)} sub={`${pct(s.active ?? 0, u.total ?? 0)} paid conversion · ${whole(u.new)} new`} hint="Paid conversion is active subscribers ÷ all users." />,
      view?.measured || busy
        ? <Tile key="wat" label="Watch hours" loading={busy} value={hours(a?.watch?.hours ?? 0)} sub={`${hours((a?.watch?.hours ?? 0) / days)} hrs / day avg${view?.partial ? ` · from ${since}` : ""}`} />
        : <Tile key="wat" label="Watch hours" value={NONE} sub={noWatch} />,
    ];
  };

  const revenueCard = () => {
    if (blocked) return <ChartFrame label="Revenue per day">{blocked}</ChartFrame>;
    if (busy) return <Skeleton className="h-60" />;
    if (!r.payments) return <ChartFrame label="Revenue per day">No payments in this range</ChartFrame>;
    const daily = r.daily ?? [];
    return (
      <>
        <ul className="mb-2 flex gap-4 text-xs text-muted">{[["Gross", SERIES[0]], ["Net", SERIES[1]]].map(([l, c]) => <li key={l} className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: c }} />{l}</li>)}</ul>
        <LineChart label="Revenue per day, gross and net" format={rupeeAxis} height={240}
          series={[{ label: "Gross", color: "var(--color-chart-1-line)", fill: SERIES[0], data: daily.map((d) => [d.date, Number(d.gross) || 0]) }, { label: "Net", color: SERIES[1], data: daily.map((d) => [d.date, Number(d.net) || 0]) }]} />
      </>
    );
  };

  const watchCard = () => {
    if (blocked) return <ChartFrame label="Watch hours per day">{blocked}</ChartFrame>;
    if (busy) return <Skeleton className="h-60" />;
    if (!view.measured) return <ChartFrame label="Watch hours per day">{noWatch}</ChartFrame>;
    const peak = view.series.reduce((best, d, i) => (d[1] > view.series[best][1] ? i : best), 0);
    return (
      <>
        <BarChart label="Watch hours per day" data={view.series} format={compact} highlight={peak} height={240} />
        {view.partial && <p className="mt-2 text-xs text-dim">Watch time is recorded from {since}, so earlier days are not shown.</p>}
        {mismatches.map((m) => <p key={m} role="status" className="mt-2 text-xs text-warn">{m}</p>)}
      </>
    );
  };
  const watchPeak = view?.measured && !busy ? view.series.reduce((b, d) => (d[1] > b[1] ? d : b), view.series[0]) : null;
  const watchAvg = view?.measured && !busy ? view.dailyTotal / view.series.length : null;

  const planCard = () => {
    if (blocked) return <Blank>{blocked}</Blank>;
    if (loading) return <Skeleton className="h-40" />;
    if (!plans.length) return <Blank>No active subscribers</Blank>;
    const total = plans.reduce((t, p) => t + p.value, 0), top = Math.max(1, ...plans.map((p) => p.value));
    return <ul className="grid gap-3.5">{plans.map((p, i) => <Meter key={p.label} label={p.label} value={`${whole(p.value)} (${pct(p.value, total)})`} share={p.value / top} color={SERIES[i % SERIES.length]} />)}</ul>;
  };

  const kindsCard = () => {
    if (blocked) return <Blank>{blocked}</Blank>;
    if (busy) return <Skeleton className="h-40" />;
    const rows = KINDS.map(([k, label, color]) => ({ label, color, value: Number(r.byKind?.[k] ?? 0) }));
    const total = rows.reduce((t, x) => t + x.value, 0);
    if (!total) return <Blank>No payments in this range</Blank>;
    return (
      <>
        <div aria-hidden className="mb-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-3">{rows.filter((x) => x.value > 0).map((x) => <span key={x.label} style={{ width: `${(x.value / total) * 100}%`, background: x.color }} />)}</div>
        <ul className="grid gap-3.5 text-sm">{rows.map((x) => (
          <li key={x.label} className="flex items-center gap-2.5"><span aria-hidden className="size-2.5 rounded-full" style={{ background: x.color }} /><span className="flex-1">{x.label}</span><span className="w-14 text-right text-xs text-dim tabular-nums">{pct(x.value, total)}</span><span className="w-24 text-right font-semibold tabular-nums">{rupees(x.value)}</span></li>
        ))}</ul>
      </>
    );
  };
  const kindsTotal = KINDS.reduce((t, [k]) => t + Number(r.byKind?.[k] ?? 0), 0);

  const catalogueCard = () => {
    if (blocked) return <Blank>{blocked}</Blank>;
    if (loading) return <Skeleton className="h-40" />;
    const c = a.catalogue ?? {};
    const cells = [["Published movies", whole(c.publishedMovies), "/content?type=movie&status=published"], ["Series", whole(c.publishedSeries), "/content?type=series&status=published"],
      ["Episodes", whole(c.publishedEpisodes), null], ["Scheduled · Drafts", `${whole(c.scheduled)} · ${whole(c.drafts)}`, "/content?status=scheduled"]];
    return (
      <ul className="grid grid-cols-2 gap-2.5">{cells.map(([label, value, to]) => {
        const body = <><span className="block text-xs text-muted">{label}</span><span className="mt-1 block font-display text-2xl tabular-nums">{value}</span></>;
        return <li key={label}>{to && seeTitles ? <Link to={to} className="block rounded-xl bg-surface-2 p-3.5 transition-colors hover:bg-surface-3">{body}</Link> : <div className="rounded-xl bg-surface-2 p-3.5">{body}</div>}</li>;
      })}</ul>
    );
  };

  const titlesCard = () => {
    const rows = (a?.topTitles ?? []).slice(0, TOP_TITLES);
    const note = blocked ?? (busy ? null : !rows.length ? (view.measured ? "No views in this range" : noWatch) : null);
    if (busy && !blocked) return <Skeleton className="h-72" />;
    return (
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-120 text-sm">
          <caption className="sr-only">Top titles by watch hours</caption>
          <thead><tr className="text-left text-xs text-dim">
            <th scope="col" className="w-16 px-5 pb-3 font-medium">Rank</th><th scope="col" className="pb-3 font-medium">Title</th><th scope="col" className="pb-3 font-medium">Type</th>
            <th scope="col" className="pb-3 text-right font-medium">Watch hours</th><th scope="col" className="px-5 pb-3 text-right font-medium">Viewers</th>
          </tr></thead>
          <tbody>
            {note ? <tr className="border-t border-line-soft"><td colSpan={5} className="h-64 px-5 text-center text-muted">{note}</td></tr> : rows.map((t) => (
              <tr key={t.titleId} className="border-t border-line-soft">
                <td className={`px-5 py-3 font-semibold tabular-nums ${t.rank === 1 ? "text-amber-ink" : "text-dim"}`}>#{t.rank}</td>
                <td className="max-w-0 py-3 pr-3">
                  <span className="flex min-w-0 items-center gap-3 font-semibold">
                    {t.posterUrl ? <img src={t.posterUrl} alt="" className="h-11 w-8 shrink-0 rounded-md bg-surface-3 object-cover" /> : <span aria-hidden className="h-11 w-8 shrink-0 rounded-md bg-surface-3" />}
                    {seeTitles ? <Link to={`/content/${t.titleId}`} className="truncate hover:text-amber-ink">{t.title}</Link> : <span className="truncate">{t.title}</span>}
                  </span>
                </td>
                <td className="py-3"><Badge tone={t.type === "movie" ? "neutral" : "info"}>{t.type === "movie" ? "Movie" : "Series"}</Badge></td>
                <td className="py-3 text-right font-semibold tabular-nums">{hours(t.watchHours)}</td>
                <td className="px-5 py-3 text-right text-muted tabular-nums">{t.viewers == null ? NONE : whole(t.viewers)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const funnelCard = () => {
    if (blocked) return <Blank>{blocked}</Blank>;
    if (busy) return <Skeleton className="h-48" />;
    if (!refs) return <Blank>{refsNote}</Blank>;
    const top = Number(refs.invited) || 0;
    const steps = [["Invited", refs.invited, SERIES[0]], ["Verified", refs.verified, SERIES[1]], ["Rewarded", refs.rewarded, SERIES[2]]];
    return (
      <div className="flex h-full flex-col">
        <ul className="grid gap-4">{steps.map(([label, v, color], i) => <Meter key={label} label={label} value={`${whole(v)} · ${pct(Number(v) || 0, top)}`} share={top ? (Number(v) || 0) / top : 0} color={color} strong={i === 2} />)}</ul>
        <p className="mt-auto flex justify-between border-t border-line-soft pt-3 text-xs text-muted"><span>Held for review · Rejected</span><span className="font-semibold text-text tabular-nums">{whole(refs.held)} · {whole(refs.rejected)}</span></p>
      </div>
    );
  };

  const moreLink = (to, label, perm) => (can(perm) ? <Link to={to} className="text-xs font-semibold text-amber-ink hover:underline">{label}</Link> : null);

  // First load, nothing to show yet: the whole dashboard as a skeleton.
  if (loading) return <DashboardSkeleton />;

  return (
    <>
      <PageHead title="Overview" sub={`Platform revenue, subscriber growth and streaming activity${a && !busy ? ` · Updated ${istNow(q.dataUpdatedAt)}` : ""}`}
        actions={
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <Segmented label="Date range" value={custom || !active ? "custom" : active} onChange={pick} options={[...RANGES, CUSTOM]} />
            <Menu items={exports} trigger={<>{exportReport.isPending ? <Loader2 className="size-4 animate-spin" aria-label="Exporting" /> : <Download className="size-4" aria-hidden />}Export</>} />
          </div>} />
      {(custom || !active) && (
        <div className="-mt-3 mb-5 flex flex-wrap items-center justify-end gap-3">
          <label className="flex items-center gap-2 text-sm text-muted">From<Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-9 w-40" /></label>
          <label className="flex items-center gap-2 text-sm text-muted">To<Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-9 w-40" /></label>
        </div>
      )}
      {failed ? <ErrorState message={errMsg(q.error, MESSAGES)} onRetry={() => q.refetch()} /> : (
        <div className="grid gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="kpis">{tiles()}</div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <Panel title="Daily revenue (gross vs net)" sub={rangeText && `${rangeText} · Net is after refunds`}>{revenueCard()}</Panel>
            <Panel title="Watch hours per day" sub={watchPeak ? `Peak ${hours(watchPeak[1])} hrs on ${dayText(watchPeak[0])}` : undefined}
              aside={watchAvg != null && <Badge tone="info">Avg {hours(watchAvg)} hrs</Badge>}>{watchCard()}</Panel>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Panel title="Subscribers by plan" aside={plans.length > 0 && !blocked && <p className="text-xs text-dim"><span className="block text-sm font-semibold text-text tabular-nums">{whole(plans.reduce((t, p) => t + p.value, 0))}</span>total</p>}>{planCard()}</Panel>
            <Panel title="Revenue by kind" aside={kindsTotal > 0 && !busy && !blocked && <span className="text-sm font-semibold text-amber-ink tabular-nums">{rupees(kindsTotal)}</span>}>{kindsCard()}</Panel>
            <Panel title="Catalogue" className="md:col-span-2 xl:col-span-1" aside={moreLink("/content", "Manage", "content.view")}>{catalogueCard()}</Panel>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
            <Panel title="Top titles" aside={a?.range && <span className="text-xs text-dim">By watch hours · {active ? `Last ${active} days` : rangeText}</span>}>{titlesCard()}</Panel>
            <Panel title="Referral funnel" className="flex flex-col [&>div:last-child]:flex-1" aside={moreLink("/rewards", "Rewards", ["rewards.view", "rewards.manage"])}>{funnelCard()}</Panel>
          </div>
        </div>
      )}
    </>
  );
}
