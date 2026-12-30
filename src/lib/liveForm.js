/** Live events (/admin/live): form <-> API body helpers and status rules. Pure: no React, no network. */
import { changedFields, toIstInput, toIstOffset } from "./rules.js";

const text = (v) => String(v ?? "").trim();
const HTTP = /^https?:\/\/\S+$/i;

export const LIVE_TITLE_MIN = 2, LIVE_TITLE_MAX = 160, LIVE_DESCRIPTION_MAX = 5000, LIVE_URL_MAX = 1024, LIVE_REASON_MAX = 300;
export const LIVE_ACCESS = [["free", "Free (anyone signed in)"], ["subscription", "Subscription (any active plan)"]];
/** The list filter: the spec also has "cancelled", so staff can find events they called off. */
export const LIVE_STATUSES = [["scheduled", "Scheduled"], ["live", "Live"], ["ended", "Ended"], ["cancelled", "Cancelled"]];
export const LIVE_TONE = { scheduled: "info", live: "bad", ended: "neutral", cancelled: "warn" };
export const liveStatusLabel = (s) => LIVE_STATUSES.find(([v]) => v === s)?.[1] ?? String(s ?? "");

/** Which actions the API allows for an event in this status (scheduled -> live -> ended; scheduled -> cancelled). */
export function liveActions(event) {
  const s = event?.status;
  return {
    edit: s === "scheduled" || s === "live",
    editSchedule: s === "scheduled",
    start: s === "scheduled",
    cancel: s === "scheduled",
    resetKey: s === "scheduled",
    stop: s === "live",
    remove: s !== "live",
  };
}

/** Live events run on one of two providers: "gcp" (the channel must be prepared and is billed while it runs) or "cloudflare" (always ready). */
export const liveProviderName = (e) => String(e?.provider?.name ?? "").toLowerCase();
export const needsPrepare = (e) => e?.status === "scheduled" && liveProviderName(e) === "gcp";
export const alwaysReady = (e) => e?.status === "scheduled" && liveProviderName(e) === "cloudflare";

/** provider.channelState in plain words. The values are the server's, so an unknown one is shown as sent (underscores to spaces). */
export function channelLabel(state) {
  const s = String(state ?? "").trim();
  if (!s) return "";
  const k = s.toLowerCase();
  if (["stopped", "idle", "off", "not_started", "none"].includes(k)) return "Not started";
  if (["starting", "preparing", "provisioning", "creating"].includes(k)) return "Starting";
  if (["running", "ready", "active", "started", "on"].includes(k)) return "Ready";
  if (["stopping", "deleting"].includes(k)) return "Stopping";
  const t = s.replace(/[_-]+/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const blankLive =() => ({ title: "", description: "", posterUrl: "", bannerUrl: "", creatorId: "", ageRating: "U", access: "free", isPublished: true, replayEnabled: true, scheduledAt: "" });

export function liveForm(e) {
  return {
    title: e.title ?? "", description: e.description ?? "", posterUrl: e.posterUrl ?? "", bannerUrl: e.bannerUrl ?? "",
    creatorId: e.creator?.id ?? "", ageRating: e.ageRating || "U", access: e.access || "free",
    isPublished: e.isPublished !== false, replayEnabled: e.replayEnabled !== false, scheduledAt: toIstInput(e.scheduledAt),
  };
}

/** Same body shape for create and update. Empty text becomes null so a value can be cleared. */
function liveBody(v) {
  return {
    title: text(v.title), description: text(v.description) || null, posterUrl: text(v.posterUrl) || null, bannerUrl: text(v.bannerUrl) || null,
    creatorId: v.creatorId || null, ageRating: v.ageRating, access: v.access, isPublished: !!v.isPublished, replayEnabled: !!v.replayEnabled,
    scheduledAt: v.scheduledAt ? toIstOffset(v.scheduledAt) : "",
  };
}
export function liveCreateBody(v) {
  const b = liveBody(v);
  // Fields left at their documented defaults are still sent, so the event is exactly what the form shows.
  return b;
}
/** PATCH body: only what changed. scheduledAt is left out once the event is no longer scheduled (the API refuses it). */
export function liveChanges(event, v) {
  const before = liveBody(liveForm(event)), after = liveBody(v);
  if (!liveActions(event).editSchedule) { delete before.scheduledAt; delete after.scheduledAt; }
  return changedFields(before, after);
}

/** Field problems in plain words; an empty object means the form can be sent. */
export function liveErrors(v, { requireSchedule = true, now = Date.now() } = {}) {
  const e = {}, t = text(v.title);
  if (t.length < LIVE_TITLE_MIN) e.title = `Give the event a title of at least ${LIVE_TITLE_MIN} characters.`;
  else if (t.length > LIVE_TITLE_MAX) e.title = `Keep the title within ${LIVE_TITLE_MAX} characters.`;
  if (text(v.description).length > LIVE_DESCRIPTION_MAX) e.description = `Keep the description within ${LIVE_DESCRIPTION_MAX} characters.`;
  for (const k of ["posterUrl", "bannerUrl"]) {
    const u = text(v[k]);
    if (u && !HTTP.test(u)) e[k] = "Use a full web address that starts with https://";
    else if (u.length > LIVE_URL_MAX) e[k] = `Keep the address within ${LIVE_URL_MAX} characters.`;
  }
  if (requireSchedule) {
    if (!v.scheduledAt) e.scheduledAt = "Pick the date and time the event starts (India time).";
    else if (Number.isNaN(Date.parse(toIstOffset(v.scheduledAt)))) e.scheduledAt = "That date and time is not valid.";
    else if (Date.parse(toIstOffset(v.scheduledAt)) <= now) e.scheduledAt = "Pick a time in the future.";
  }
  return e;
}

/** Optional reason for stop and cancel: null when the length is fine. */
export const liveReasonProblem = (r) => (text(r).length > LIVE_REASON_MAX ? `Keep the reason within ${LIVE_REASON_MAX} characters.` : null);

/** The stream key is never printed in full by default: first 4 characters then dots. */
export function maskKey(key) {
  const k = String(key ?? "");
  return k ? `${k.slice(0, 4)}${"•".repeat(Math.min(24, Math.max(8, k.length - 4)))}` : "";
}

/** "1:05:09" / "4:07" from seconds, for the recording length. */
export function clock(seconds) {
  const n = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
