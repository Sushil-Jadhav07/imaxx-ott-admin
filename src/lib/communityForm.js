/** Forms <-> API bodies for Moderation, Rewards & referrals and Creators (ADMIN_DASHBOARD_API.md). Pure: no React, no network. */
import { changedFields, toIstOffset } from "./rules.js";

const text = (v) => String(v ?? "").trim();
const orNull = (v) => text(v) || null;
const HTTP = /^https?:\/\/\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isInt = (s) => /^-?\d+$/.test(text(s));
const isNum = (s) => text(s) !== "" && Number.isFinite(Number(text(s)));

/** "strong_language" -> "Strong language". The API does not list its report reasons or risk flags, so they are shown as sent. */
export const humanize = (s) => {
  const t = String(s ?? "").replace(/[_-]+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};

/* ───────────── moderation ───────────── */
export const REQUEST_NOTE_MAX = 1000, REPORT_NOTE_MAX = 500, REVIEW_REASON_MAX = 300, SUBMIT_NOTE_MAX = 1000;

/**
 * Body of POST /moderation/titles/{id}/decision.
 * approve: optional note; publish (now, or at publishAt, an India-time datetime-local value) only when asked for.
 * request_changes: the note is required, it is what the content team reads.
 */
export function titleDecisionBody(action, { note = "", publish = false, publishAt = "" } = {}) {
  const n = text(note);
  if (action === "request_changes") return { action, note: n };
  const body = { action };
  if (n) body.note = n;
  if (publish) { body.publish = true; if (publishAt) body.publishAt = toIstOffset(publishAt); }
  return body;
}
export function titleDecisionErrors(action, { note = "", publish = false, publishAt = "" } = {}, now = Date.now()) {
  const errors = {}, n = text(note);
  if (action === "request_changes" && !n) errors.note = "Tell the content team what to change.";
  else if (n.length > REQUEST_NOTE_MAX) errors.note = `Keep the note within ${REQUEST_NOTE_MAX} characters.`;
  if (action === "approve" && publish && publishAt && Date.parse(toIstOffset(publishAt)) <= now) errors.publishAt = "Pick a time in the future, or leave it empty to publish now.";
  return errors;
}

export const reviewBody = (action, reason) => (text(reason) ? { action, reason: text(reason) } : { action });
export const reviewReasonProblem = (reason) => (text(reason).length > REVIEW_REASON_MAX ? `Keep the reason within ${REVIEW_REASON_MAX} characters.` : "");

export function reportBody(action, { note = "", applyToSimilar = false } = {}) {
  const body = { action };
  if (text(note)) body.note = text(note);
  if (applyToSimilar) body.applyToSimilar = true;
  return body;
}
export const reportNoteProblem = (note) => (text(note).length > REPORT_NOTE_MAX ? `Keep the note within ${REPORT_NOTE_MAX} characters.` : "");

/** Open-report counts by reason, as { reason: count }, largest first. */
export const reasonCounts = (map) => Object.entries(map && typeof map === "object" ? map : {}).filter(([, n]) => Number(n) > 0).sort((a, b) => b[1] - a[1]);

/** What blocks a publish, from NOT_READY_TO_PUBLISH details.missing. */
export const missingList = (details) => (Array.isArray(details?.missing) ? details.missing.map(String) : []);

/* ───────────── rewards ───────────── */
/** [group, key, label, kind, min, max, hint?]. kind: bool | int | number | choice. */
export const RULE_FIELDS = {
  referrals: [
    ["enabled", "Referral programme on", "bool"],
    ["referrerCoins", "Diamonds for the person who invites", "int", 0, 100000],
    ["refereeCoins", "Diamonds for the person who joins", "int", 0, 100000],
    ["qualifyOn", "A referral counts", "choice"],
    ["applyWindowDays", "Days a code can be added after sign-up", "int", 1, 90],
    ["maxRewardsPerMonth", "Most rewards per referrer each month", "int", 1, 10000, "Further referrals are held for review."],
    ["holdFlagged", "Hold referrals with risk flags for review", "bool", undefined, undefined, "They are not paid out until staff decide."],
    ["codeChangeDays", "Days before a chosen referral code can be changed again", "int", 0, 3650, "Viewers can pick their own code (like a username). 0 = any time. Old codes keep working."],
  ],
  coins: [
    ["enabled", "Diamonds on", "bool"],
    ["rupeesPerCoin", "Rupees one diamond is worth at checkout", "number", 0, 100],
    ["redeemEnabled", "Diamonds can be used at checkout", "bool"],
    ["maxRedeemPercent", "Most of a price diamonds can pay (%)", "int", 1, 100],
    ["minRedeemCoins", "Fewest diamonds that can be used at once", "int", 0, 100000],
    ["expiryDays", "Days until diamonds expire", "int", 0, 3650, "0 means they never expire."],
  ],
  watch: [
    ["enabled", "Diamonds for watching on", "bool"],
    ["perMovie", "Diamonds for finishing a movie", "int", 0, 100000, "Once per movie per account."],
    ["perEpisode", "Diamonds for finishing an episode", "int", 0, 100000, "Once per episode per account."],
    ["minWatchPercent", "Share of the video really played (%)", "int", 10, 100, "Counted from playback, so skipping to the end earns nothing."],
    ["maxRewardsPerDay", "Most watch rewards per account per day", "int", 1, 1000],
  ],
  store: [
    ["enabled", "My Store open in the apps", "bool", undefined, undefined, "Viewers buy scratch cards with diamonds. Set the items under My Store."],
  ],
};

/** Server rules -> form values (numbers become text so an empty box can be told apart from 0). */
export function rulesForm(rules) {
  const out = {};
  for (const [group, fields] of Object.entries(RULE_FIELDS)) {
    out[group] = {};
    for (const [key, , kind] of fields) { const v = rules?.[group]?.[key]; out[group][key] = kind === "bool" ? !!v : v === undefined || v === null ? "" : String(v); }
  }
  return out;
}
const rulesValue = (kind, v) => (kind === "bool" ? !!v : kind === "choice" ? text(v) : text(v) === "" ? undefined : Number(text(v)));
const rulesBody = (f) => Object.fromEntries(Object.entries(RULE_FIELDS).map(([group, fields]) => [group, Object.fromEntries(fields.map(([key, , kind]) => [key, rulesValue(kind, f?.[group]?.[key])]))]));

/** Only what changed, grouped as the API takes it: { referrals: {...}, coins: {...} }. Empty groups are left out. */
export function rulesChanges(saved, form) {
  const now = rulesBody(form), was = rulesBody(rulesForm(saved));
  const out = {};
  for (const group of Object.keys(RULE_FIELDS)) {
    const diff = changedFields(was[group], now[group]);
    if (Object.keys(diff).length) out[group] = diff;
  }
  return out;
}

/** { "referrals.referrerCoins": "message" } */
export function rulesErrors(form) {
  const errors = {};
  for (const [group, fields] of Object.entries(RULE_FIELDS)) {
    for (const [key, label, kind, min, max] of fields) {
      const v = form?.[group]?.[key], at = `${group}.${key}`;
      if (kind === "bool") continue;
      if (kind === "choice") { if (!text(v)) errors[at] = `Choose one for “${label}”.`; continue; }
      if (text(v) === "") { errors[at] = "Enter a number."; continue; }
      if (kind === "int" ? !isInt(v) : !isNum(v)) { errors[at] = kind === "int" ? "Use a whole number." : "Use a number."; continue; }
      if (Number(v) < min || Number(v) > max) errors[at] = `Use a number from ${min} to ${max.toLocaleString("en-IN")}.`;
    }
  }
  return errors;
}

export const COIN_LIMIT = 100000, COIN_NOTE_MAX = 300;
/** direction: "add" | "remove". amount is typed without a sign. */
export function coinErrors({ amount, note }) {
  const errors = {};
  if (!isInt(amount) || Number(amount) <= 0) errors.amount = "Enter a whole number of diamonds above 0.";
  else if (Number(amount) > COIN_LIMIT) errors.amount = `At most ${COIN_LIMIT.toLocaleString("en-IN")} diamonds at once.`;
  if (!text(note)) errors.note = "Say why, so the history makes sense later.";
  else if (text(note).length > COIN_NOTE_MAX) errors.note = `Keep the note within ${COIN_NOTE_MAX} characters.`;
  return errors;
}
export const coinBody = ({ direction, amount, note }) => ({ amount: (direction === "remove" ? -1 : 1) * Number(text(amount)), note: text(note) });
/** +50 or −20, with the real minus sign. */
export const signedCoins = (n) => `${Number(n) > 0 ? "+" : Number(n) < 0 ? "−" : ""}${Math.abs(Number(n)).toLocaleString("en-IN")}`;

/** Referrals an admin can act on: held ones are paid out or rejected; a rewarded one can be rejected (its coins are taken back). */
export const referralActions = (r) => (r?.status === "held" ? ["approve", "reject"] : r?.status === "rewarded" ? ["reject"] : []);

/* ───────────── creators ───────────── */
export const CREATOR_NOTE_MAX = 1000, SUSPEND_REASON_MAX = 300, CREATOR_TITLES_MAX = 500, CREATOR_STAFF_MAX = 50;
export const blankCreator = () => ({ name: "", type: "individual", contactName: "", email: "", phone: "", website: "", logoUrl: "", bio: "", revenueSharePercent: "", notes: "", status: "pending" });
export const creatorForm = (c) => ({
  name: c?.name ?? "", type: c?.type ?? "individual", contactName: c?.contactName ?? "", email: c?.email ?? "", phone: c?.phone ?? "", website: c?.website ?? "", logoUrl: c?.logoUrl ?? "",
  bio: c?.bio ?? "", revenueSharePercent: c?.revenueSharePercent === null || c?.revenueSharePercent === undefined ? "" : String(c.revenueSharePercent), notes: c?.notes ?? "", status: "pending",
});
/** Every field as the API takes it; empty optional text becomes null so it can be cleared. */
export const creatorBody = (f) => ({
  name: text(f.name), type: f.type, contactName: orNull(f.contactName), email: orNull(f.email), phone: orNull(f.phone), website: orNull(f.website), logoUrl: orNull(f.logoUrl),
  bio: orNull(f.bio), revenueSharePercent: text(f.revenueSharePercent) === "" ? null : Number(text(f.revenueSharePercent)), notes: orNull(f.notes),
});
/** PATCH body: only what changed. */
export const creatorChanges = (saved, f) => changedFields(creatorBody(creatorForm(saved)), creatorBody(f));
/** POST body: what was filled in, and the starting status. */
export const creatorCreateBody = (f) => {
  const body = creatorBody(f);
  for (const k of Object.keys(body)) if (body[k] === null) delete body[k];
  return { ...body, status: f.status === "active" ? "active" : "pending" };
};
export function creatorErrors(f) {
  const errors = {};
  if (!text(f.name)) errors.name = "Enter the name."; else if (text(f.name).length > 120) errors.name = "Keep the name within 120 characters.";
  if (text(f.contactName).length > 120) errors.contactName = "Keep it within 120 characters.";
  if (text(f.email) && !EMAIL.test(text(f.email))) errors.email = "Enter a valid email address.";
  if (text(f.phone).length > 20) errors.phone = "Keep it within 20 characters.";
  if (text(f.website) && (!HTTP.test(text(f.website)) || text(f.website).length > 300)) errors.website = "Enter a web address starting with https://, up to 300 characters.";
  if (text(f.logoUrl) && (!HTTP.test(text(f.logoUrl)) || text(f.logoUrl).length > 1024)) errors.logoUrl = "Enter an image address starting with https://.";
  if (text(f.bio).length > 3000) errors.bio = "Keep it within 3000 characters.";
  if (text(f.notes).length > CREATOR_NOTE_MAX) errors.notes = `Keep it within ${CREATOR_NOTE_MAX} characters.`;
  if (text(f.revenueSharePercent) !== "" && (!isNum(f.revenueSharePercent) || Number(f.revenueSharePercent) < 0 || Number(f.revenueSharePercent) > 100)) errors.revenueSharePercent = "Use a number from 0 to 100.";
  return errors;
}

/** What each status change is allowed from, so a button never offers a move the API refuses. */
export const creatorActions = (c) => (c?.status === "pending" ? ["approve", "suspend"] : c?.status === "active" ? ["suspend"] : c?.status === "suspended" ? ["reactivate"] : []);
export function suspendBody(reason, unpublishTitles) {
  const body = { action: "suspend", reason: text(reason) };
  if (unpublishTitles) body.unpublishTitles = true;
  return body;
}
export const suspendProblem = (reason) => (!text(reason) ? "Say why the creator is suspended." : text(reason).length > SUSPEND_REASON_MAX ? `Keep the reason within ${SUSPEND_REASON_MAX} characters.` : "");
/** Share of rent / buy revenue, shown only when the API sends one. */
export const sharePercent = (n) => (n === null || n === undefined ? "Not set" : `${Number(n)}%`);
