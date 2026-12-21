/** Rules for users, access and payments (/admin/users, /admin/transactions). Money is in rupees. Pure. */

/** "2026-12-21" (a date input, read as India time) -> the date-time the API filters on. */
export const dayStart = (d) => (d ? `${d}T00:00:00+05:30` : "");
export const dayEnd = (d) => (d ? `${d}T23:59:59+05:30` : "");

/** ₹199 or ₹199.50 */
export const rupees = (n) => {
  if (n === null || n === undefined) return "";
  const paise = Math.round(Number(n) * 100) % 100 !== 0;
  return `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: paise ? 2 : 0, maximumFractionDigits: 2 })}`;
};

/** What can still be refunded, without floating point leftovers. */
export const remaining = (tx) => Math.max(0, Math.round((tx.amount - tx.refunded) * 100) / 100);
export const refundable = (tx) => ["paid", "partially_refunded"].includes(tx.status) && remaining(tx) > 0;

export function refundProblem(text, max) {
  const t = String(text ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t) || !(Number(t) > 0)) return "Enter the amount in rupees, with up to 2 decimals.";
  if (Number(t) > max) return `At most ${rupees(max)} can still be refunded.`;
  return "";
}

export function grantErrors(f) {
  const err = {};
  if (f.kind === "subscription" && !f.planId) err.planId = "Choose a plan.";
  if (f.kind !== "subscription" && !f.title) err.titleId = "Choose a title.";
  const d = String(f.days).trim();
  if (f.kind !== "purchase" && d && !(/^\d+$/.test(d) && Number(d) >= 1 && Number(d) <= 3650)) err.days = "A whole number of days from 1 to 3650.";
  if (f.note.trim().length > 300) err.note = "Up to 300 characters.";
  return err;
}

/** subscription takes planId; rental and purchase take titleId; a purchase has no end, so no days. */
export const grantBody = (f) => ({
  kind: f.kind,
  ...(f.kind === "subscription" ? { planId: f.planId } : { titleId: f.title.id }),
  ...(f.kind !== "purchase" && String(f.days).trim() && { days: Number(f.days) }),
  ...(f.note.trim() && { note: f.note.trim() }),
});

export const userName = (u) => u.name || u.email || u.phone || "Unnamed user";
/** Name plus the contact that identifies the account, for confirm dialogs. */
export const who = (u) => {
  const contact = u.email || u.phone;
  return u.name && contact ? `${u.name} (${contact})` : userName(u);
};
