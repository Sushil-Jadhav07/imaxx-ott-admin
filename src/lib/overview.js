/** Numbers for the Overview dashboard, worked out from GET /admin/transactions and GET /admin/plans. Money is in rupees. Pure. */
const IST = 5.5 * 3600e3, DAY = 864e5;
export const PAYMENT_PAGE = 100, PAYMENT_CAP = 500;
/** Statuses where money was taken; what was refunded since is subtracted. */
const TOOK_MONEY = ["paid", "partially_refunded", "refunded"];

const indiaDay = (iso) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 10);
const paise = (n) => Math.round((Number(n) || 0) * 100);
const utc = (day) => Date.parse(`${day}T00:00:00Z`);

/** The India calendar day `offset` days ago, as a date input writes it. */
export const daysAgo = (offset, now = Date.now()) => new Date(now + IST - offset * DAY).toISOString().slice(0, 10);
/** Days in from..to, both included. */
export const spanDays = (from, to) => Math.round((utc(to) - utc(from)) / DAY) + 1;

/** The payments of a range, newest first and at most the latest 500. netRevenue is the server's figure for the whole range. */
export async function latestPayments(list, range) {
  const get = async (page) => {
    const d = await list({ ...range, page, limit: PAYMENT_PAGE });
    if (!Array.isArray(d?.items)) throw new Error("The server answered with a list shape the API documents do not describe.");
    return d;
  };
  const first = await get(1);
  const pages = Math.ceil(Math.min(first.total ?? 0, PAYMENT_CAP) / PAYMENT_PAGE);
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => get(i + 2)));
  // A payment arriving while we page pushes rows down, so one can come back twice.
  const rows = new Map([first, ...rest].flatMap((d) => d.items).map((t) => [t.id, t]));
  return { rows: [...rows.values()], netRevenue: first.netRevenue, capped: (first.total ?? 0) > PAYMENT_CAP };
}

export function paymentTotals(rows) {
  const took = rows.filter((t) => TOOK_MONEY.includes(t.status));
  return { count: took.length, refunded: took.reduce((a, t) => a + paise(t.refunded), 0) / 100 };
}

/**
 * [day, rupees kept] for every day of the range. When the list was cut off, days before the oldest payment we hold are
 * left out instead of being drawn as zero.
 */
export function revenuePerDay({ rows, capped }, from, to) {
  const oldest = capped ? rows.reduce((a, t) => { const d = indiaDay(t.createdAt); return d < a ? d : a; }, to) : from;
  const start = oldest > from ? oldest : from;
  const sums = new Map(Array.from({ length: spanDays(start, to) }, (_, i) => [new Date(utc(start) + i * DAY).toISOString().slice(0, 10), 0]));
  for (const t of rows) {
    const day = indiaDay(t.paidAt ?? t.createdAt);
    if (TOOK_MONEY.includes(t.status) && sums.has(day)) sums.set(day, sums.get(day) + paise(t.amount) - paise(t.refunded));
  }
  return [...sums].map(([day, sum]) => [day, sum / 100]);
}

/** Donut rows from the plans list, or null when the server sent no subscriber counts at all. */
export function planMix(plans) {
  if (plans.length && !plans.some((p) => typeof p.activeSubscribers === "number")) return null;
  const twice = (label, all) => all.indexOf(label) !== all.lastIndexOf(label);
  const names = plans.map((p) => p.name), long = plans.map((p) => `${p.name} (${p.period})`);
  return plans.map((p, i) => ({ label: !twice(p.name, names) ? p.name : !twice(long[i], long) ? long[i] : `${p.name} (${p.code})`, value: p.activeSubscribers ?? 0 }));
}
