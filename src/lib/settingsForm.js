/** App settings forms <-> API bodies (DASHBOARD_MODULES_API.md section 2). A PUT changes only the fields it sends. Pure. */
import { changedFields, toIstInput, toIstOffset } from "./rules.js";

const text = (v) => String(v ?? "").trim();
const orNull = (v) => text(v) || null;
const HTTPS = /^https:\/\/\S+$/i;
const VERSION = /^\d+(\.\d+){1,2}$/;

export const settingOf = (list, key) => (Array.isArray(list) ? list.find((s) => s.key === key) : undefined);

/** Compare two dotted versions ("1.10.0" is newer than "1.9.9"). */
export function compareVersions(a, b) {
  const x = text(a).split(".").map(Number), y = text(b).split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/* ───────────── maintenance ───────────── */
export const maintenanceForm = (v) => ({ enabled: !!v?.enabled, message: v?.message ?? "", endsAt: toIstInput(v?.endsAt) });
const maintenanceBody = (f) => ({ enabled: f.enabled, message: text(f.message), endsAt: f.endsAt ? toIstOffset(f.endsAt) : null });
export const maintenanceChanges = (saved, f) => changedFields(maintenanceBody(maintenanceForm(saved)), maintenanceBody(f));
/** Switching it on blocks the Viewer apps, so the admin confirms first. */
export const turnsOn = (saved, f) => f.enabled && !saved?.enabled;
export function maintenanceErrors(f) {
  const err = {};
  if (!text(f.message)) err.message = "Write the message viewers will see.";
  return err;
}

/* ───────────── app versions: one platform at a time ───────────── */
export const versionForm = (p) => ({ min: p?.min ?? "", latest: p?.latest ?? "", storeUrl: p?.storeUrl ?? "" });
/** The platform's complete entry: the backend replaces the whole entry, so every value kept must be sent. */
export const versionBody = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, text(v)]).filter(([, v]) => v));
export function versionErrors(f) {
  const err = {};
  for (const k of ["min", "latest"]) if (text(f[k]) && !VERSION.test(text(f[k]))) err[k] = "Use numbers and dots, like 1.4.2.";
  if (text(f.storeUrl) && !HTTPS.test(text(f.storeUrl))) err.storeUrl = "A full address starting with https://";
  if (text(f.min) && text(f.latest) && !err.min && !err.latest && compareVersions(f.min, f.latest) > 0) err.latest = "The latest version cannot be older than the minimum.";
  if (!Object.keys(versionBody(f)).length) err.min = "Enter at least one value.";
  return err;
}

/* ───────────── support contacts and legal links ───────────── */
export const contactForm = (v) => ({ email: v?.email ?? "", phone: v?.phone ?? "", whatsapp: v?.whatsapp ?? "", hours: v?.hours ?? "" });
const contactBody = (f) => ({ email: orNull(f.email), phone: orNull(f.phone), whatsapp: orNull(f.whatsapp), hours: orNull(f.hours) });
export const contactChanges = (saved, f) => changedFields(contactBody(contactForm(saved)), contactBody(f));
export function contactErrors(f) {
  const err = {};
  if (text(f.email) && !/^\S+@\S+\.\S+$/.test(text(f.email))) err.email = "Enter a full email address.";
  return err;
}

export const LEGAL_LINKS = [["termsUrl", "Terms of use"], ["privacyUrl", "Privacy policy"], ["refundUrl", "Refund policy"], ["aboutUrl", "About page"]];
export const legalForm = (v) => Object.fromEntries(LEGAL_LINKS.map(([k]) => [k, v?.[k] ?? ""]));
const legalBody = (f) => Object.fromEntries(LEGAL_LINKS.map(([k]) => [k, orNull(f[k])]));
export const legalChanges = (saved, f) => changedFields(legalBody(legalForm(saved)), legalBody(f));
export function legalErrors(f) {
  const err = {};
  for (const [k] of LEGAL_LINKS) if (text(f[k]) && !HTTPS.test(text(f[k]))) err[k] = "A full address starting with https://";
  return err;
}
