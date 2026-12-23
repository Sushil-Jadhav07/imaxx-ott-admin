/** Title pricing (/admin/pricing/titles): form <-> body, client checks and bulk results. Pure, so it can be tested in Node. */
import { pricingErrors } from "./rules.js";

export const PRICE_MAX = 100000;
export const RENT_HOURS_MAX = 720;
export const BULK_MAX = 100;

const s = (v) => (v === null || v === undefined ? "" : String(v));
const num = (v) => (String(v).trim() === "" ? null : Number(v));

/** A row of the list -> editable strings. */
export const priceForm = (row) => ({ accessTypes: [...(row?.accessTypes ?? [])], rentPrice: s(row?.rentPrice), rentWindowHours: s(row?.rentWindowHours), buyPrice: s(row?.buyPrice) });

/** The request body: only the prices of the ways to watch that are switched on (the same rule as the title form). */
export function priceBody(f) {
  const body = { accessTypes: [...f.accessTypes] };
  if (f.accessTypes.includes("rent")) { body.rentPrice = num(f.rentPrice); body.rentWindowHours = num(f.rentWindowHours); }
  if (f.accessTypes.includes("buy")) body.buyPrice = num(f.buyPrice);
  return body;
}

const canon = (body) => JSON.stringify({ ...body, accessTypes: [...body.accessTypes].sort() });
/** True when the form would change what the title has now. */
export const priceChanged = (row, f) => canon(priceBody(priceForm(row))) !== canon(priceBody(f));

/** { field: message }: the title form's INVALID_PRICING rules plus the documented limits. */
export function priceErrors(f) {
  const err = { ...pricingErrors(f) };
  if (!err.rentPrice && f.accessTypes.includes("rent") && Number(f.rentPrice) > PRICE_MAX) err.rentPrice = `The rent price can be at most ₹${PRICE_MAX.toLocaleString("en-IN")}.`;
  if (!err.buyPrice && f.accessTypes.includes("buy") && Number(f.buyPrice) > PRICE_MAX) err.buyPrice = `The buy price can be at most ₹${PRICE_MAX.toLocaleString("en-IN")}.`;
  return err;
}

export const PRICING_MESSAGES = {
  TITLE_NOT_FOUND: "This title no longer exists.",
  PERMISSION_DENIED: "Your role cannot change prices.",
  NOT_FOUND: "This title no longer exists.",
};

/**
 * What a bulk save sends. entries: [{ id, base (list row), form, saved }]. Rows already saved are never sent again,
 * rows with nothing changed are skipped, and a changed row with client errors blocks the save.
 */
export function bulkPlan(entries) {
  const items = [], errors = {}, unchanged = [];
  for (const e of entries) {
    if (e.saved) continue;
    if (!priceChanged(e.base, e.form)) { unchanged.push(e.id); continue; }
    const err = priceErrors(e.form);
    if (Object.keys(err).length) errors[e.id] = err; else items.push({ titleId: e.id, ...priceBody(e.form) });
  }
  return { items, errors, unchanged };
}

/** Sorts a bulk answer into saved (id -> pricing) and failed (id -> { code, message }). A title the answer leaves out counts as failed. */
export function bulkOutcome(sentIds, data) {
  const saved = {}, failed = {};
  const byId = new Map((data?.results ?? []).map((r) => [r.titleId, r]));
  for (const id of sentIds) {
    const r = byId.get(id);
    if (r?.ok) saved[id] = r.pricing ?? null;
    else failed[id] = { code: r?.error?.code ?? "NO_RESULT", message: r?.error?.message ?? "The server did not report a result for this title." };
  }
  return { saved, failed };
}
