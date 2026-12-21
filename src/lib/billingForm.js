/** Plan and coupon forms <-> API bodies, with the limits of the OpenAPI schema. Money is in rupees. Pure. */
import { changedFields, toIstInput, toIstOffset } from "./rules.js";

const text = (v) => String(v ?? "").trim();
const num = (v) => (text(v) === "" ? null : Number(v));
const between = (v, min, max) => text(v) !== "" && Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
const whole = (v, min, max) => between(v, min, max) && Number.isInteger(Number(v));
const withoutNulls = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null));
const STORES = ["google", "apple"];

/* ───────────── plans ───────────── */
export const planForm = (p) => ({
  code: p?.code ?? "", name: p?.name ?? "", description: p?.description ?? "", features: (p?.features ?? []).join("\n"), period: p?.period ?? "monthly",
  price: text(p?.price), originalPrice: text(p?.originalPrice), maxScreens: text(p?.maxScreens), maxQuality: p?.maxQuality ?? "",
  downloadsAllowed: p?.downloadsAllowed ?? false, maxDownloads: text(p?.maxDownloads), hasAds: p?.hasAds ?? false,
  google: p?.storeProductIds?.google ?? "", apple: p?.storeProductIds?.apple ?? "", isActive: p?.isActive ?? true,
});

export const featureLines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function planBody(f, plan) {
  const storeProductIds = { ...plan?.storeProductIds };
  for (const k of STORES) if (text(f[k])) storeProductIds[k] = text(f[k]); else delete storeProductIds[k];
  return {
    code: text(f.code), name: text(f.name), description: text(f.description) || null, features: featureLines(f.features), period: f.period,
    price: num(f.price), originalPrice: num(f.originalPrice),
    ...(text(f.maxScreens) && { maxScreens: Number(f.maxScreens) }), ...(f.maxQuality && { maxQuality: f.maxQuality }),
    downloadsAllowed: f.downloadsAllowed, ...(text(f.maxDownloads) && { maxDownloads: Number(f.maxDownloads) }),
    hasAds: f.hasAds, storeProductIds, isActive: f.isActive,
  };
}
export const newPlanBody = (f) => withoutNulls(planBody(f));
export const planChanges = (plan, f) => changedFields(planBody(planForm(plan), plan), planBody(f, plan));

export function planErrors(f) {
  const err = {};
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text(f.code)) || text(f.code).length > 40) err.code = "Up to 40 lowercase letters, numbers and dashes, for example premium-monthly.";
  if (!text(f.name) || text(f.name).length > 60) err.name = "Enter a name of up to 60 characters.";
  if (text(f.description).length > 300) err.description = "Up to 300 characters.";
  const lines = featureLines(f.features);
  if (lines.length > 10 || lines.some((x) => x.length > 80)) err.features = "Up to 10 lines of up to 80 characters each.";
  if (!between(f.price, 0, 1000000)) err.price = "Enter the price in rupees, from 0 to 10,00,000.";
  if (text(f.originalPrice) && !(between(f.originalPrice, 0, 1000000) && Number(f.originalPrice) > Number(f.price))) err.originalPrice = "Must be higher than the price.";
  if (text(f.maxScreens) && !whole(f.maxScreens, 1, 10)) err.maxScreens = "A whole number from 1 to 10.";
  if (text(f.maxDownloads) && !whole(f.maxDownloads, 0, 100)) err.maxDownloads = "A whole number from 0 to 100.";
  for (const k of STORES) if (text(f[k]).length > 100) err[k] = "Up to 100 characters.";
  return err;
}

/* ───────────── coupons ───────────── */
export const couponForm = (c) => ({
  code: c?.code ?? "", type: c?.type ?? "percent", description: c?.description ?? "", value: text(c?.value), planIds: c?.planIds ?? [],
  startsAt: toIstInput(c?.startsAt), endsAt: toIstInput(c?.endsAt), maxRedemptions: text(c?.maxRedemptions), maxPerUser: text(c?.maxPerUser),
  firstTimeOnly: c?.firstTimeOnly ?? false, isActive: c?.isActive ?? true,
});

const couponBody = (f) => ({
  description: text(f.description) || null, value: num(f.value), planIds: f.planIds,
  startsAt: f.startsAt ? toIstOffset(f.startsAt) : null, endsAt: f.endsAt ? toIstOffset(f.endsAt) : null,
  maxRedemptions: num(f.maxRedemptions), ...(text(f.maxPerUser) && { maxPerUser: Number(f.maxPerUser) }),
  firstTimeOnly: f.firstTimeOnly, isActive: f.isActive,
});
export const newCouponBody = (f) => ({ code: text(f.code).toUpperCase(), type: f.type, ...withoutNulls(couponBody(f)) });
/** Code and type are fixed once a coupon exists. */
export const couponChanges = (coupon, f) => changedFields(couponBody(couponForm(coupon)), couponBody(f));

export function couponErrors(f, isNew) {
  const err = {};
  if (isNew && !/^[A-Za-z0-9_-]{3,40}$/.test(text(f.code))) err.code = "3 to 40 letters, numbers, dashes or underscores.";
  if (text(f.description).length > 200) err.description = "Up to 200 characters.";
  if (f.type === "percent" && !between(f.value, 1, 100)) err.value = "A percentage from 1 to 100.";
  if (f.type === "amount" && !between(f.value, 0, Number.MAX_SAFE_INTEGER)) err.value = "Enter the rupees off.";
  if (f.type === "free_trial" && !whole(f.value, 1, 90)) err.value = "A whole number of days from 1 to 90.";
  if (text(f.maxRedemptions) && !whole(f.maxRedemptions, 0, Number.MAX_SAFE_INTEGER)) err.maxRedemptions = "A whole number, or empty for unlimited.";
  if (text(f.maxPerUser) && !whole(f.maxPerUser, 1, 100)) err.maxPerUser = "A whole number from 1 to 100.";
  if (f.startsAt && f.endsAt && f.endsAt <= f.startsAt) err.endsAt = "The end must be after the start.";
  return err;
}
