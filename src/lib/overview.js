/** Rules for the Overview dashboard (GET /admin/analytics/overview, DASHBOARD_MODULES_API.md section 1). Money is in rupees. Pure. */
const IST = 5.5 * 3600e3, DAY = 864e5;
export const TOP_TITLES = 5;
const utc = (day) => Date.parse(`${day}T00:00:00Z`);
const day = (v) => (v ? String(v).slice(0, 10) : null);
const sum = (rows, key) => Math.round(rows.reduce((a, r) => a + (Number(r[key]) || 0), 0) * 100) / 100;

/** The India calendar day `offset` days ago, as a date input writes it. */
export const daysAgo = (offset, now = Date.now()) => new Date(now + IST - offset * DAY).toISOString().slice(0, 10);
/** Days in from..to, both included. */
export const spanDays = (from, to) => Math.round((utc(to) - utc(from)) / DAY) + 1;

/** Why a range cannot be asked for, or "" when it can. A date that is half typed or cleared must not reach the server. */
export function rangeProblem(from, to) {
  if (!from || !to || from < "2000-01-01") return "Pick a From and a To date";
  if (from > to) return "Pick a From date on or before the To date";
  if (spanDays(from, to) > 366) return "Choose a range of up to a year";
  return "";
}

/** The presets send `days`; any other range sends `from` and `to`. */
export const rangeQuery = (preset, from, to) => (preset ? { days: preset } : { from, to });

/** 12 or 12.5 hours; whole numbers once it is large. */
export const hours = (n) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: n < 100 ? 1 : 0 });

/**
 * What watch time was actually measured. Days before `trackedSince` were never recorded, so they are left out
 * instead of being drawn as zero. With no trackedSince at all, nothing was measured.
 */
export function watchView(watch, range) {
  const since = day(watch?.trackedSince);
  const daily = Array.isArray(watch?.daily) ? watch.daily : [];
  const measured = since ? daily.filter((d) => d.date >= since) : [];
  return {
    since,
    measured: measured.length > 0,
    series: measured.map((d) => [d.date, Number(d.hours) || 0]),
    /** The range starts before tracking did, so the total covers only part of it. */
    partial: !!since && !!range?.from && since > range.from,
    dailyTotal: sum(measured, "hours"),
  };
}

/** Places where the watch figures of one response disagree. Nothing is corrected: the admin is told. */
export function watchMismatches(a) {
  const out = [];
  const total = Number(a?.watch?.hours);
  if (!Number.isFinite(total)) return out;
  const view = watchView(a.watch, a.range);
  if (view.measured && Math.abs(view.dailyTotal - total) > 0.1) out.push(`The daily figures add up to ${hours(view.dailyTotal)} h, but the total is ${hours(total)} h.`);
  const top = sum(a.topTitles ?? [], "watchHours");
  if (top > total + 0.1) out.push(`The top titles add up to ${hours(top)} h, more than the total of ${hours(total)} h.`);
  return out;
}

/** Donut rows from the plan breakdown; a repeated name gets its period, and its plan id if that still repeats. */
export function planRows(byPlan) {
  const list = Array.isArray(byPlan) ? byPlan : [];
  const twice = (label, all) => all.indexOf(label) !== all.lastIndexOf(label);
  const names = list.map((p) => p.planName), long = list.map((p) => `${p.planName} (${p.period})`);
  return list.map((p, i) => ({ label: !twice(names[i], names) ? names[i] : !twice(long[i], long) ? long[i] : `${long[i]} ${String(p.planId).slice(0, 4)}`, value: Number(p.count) || 0 }));
}
