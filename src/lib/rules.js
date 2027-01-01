/** Pure form rules (no React, no network) so they can be tested in Node. */
import { IMAGE_MAX_BYTES, IMAGE_MIN_PX, IMAGE_TYPES, SUBTITLE_MAX_BYTES } from "../contracts/index.js";

/** Admin password: at least 10 characters with an uppercase letter, a lowercase letter and a number. */
export function passwordProblem(pw) {
  const missing = [];
  if ((pw ?? "").length < 10) missing.push("at least 10 characters");
  if (!/[A-Z]/.test(pw ?? "")) missing.push("an uppercase letter");
  if (!/[a-z]/.test(pw ?? "")) missing.push("a lowercase letter");
  if (!/\d/.test(pw ?? "")) missing.push("a number");
  return missing.length ? `The password needs ${missing.join(", ")}.` : "";
}

const price = (s) => { const t = String(s ?? "").trim(); if (!t) return null; return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN; };

/** INVALID_PRICING rules from CONTENT_API.md. Returns { field: message }. */
export function pricingErrors({ accessTypes = [], rentPrice, rentWindowHours, buyPrice }) {
  const err = {};
  if (!accessTypes.length) err.accessTypes = "Choose at least one way to watch.";
  else if (accessTypes.includes("free") && accessTypes.length > 1) err.accessTypes = "Free cannot be combined with anything else.";
  const rent = accessTypes.includes("rent"), buy = accessTypes.includes("buy");
  const r = price(rentPrice), b = price(buyPrice);
  if (rent) {
    if (r === null || Number.isNaN(r) || r <= 0) err.rentPrice = "Rent needs a price in rupees (up to 2 decimals).";
    const h = Number(rentWindowHours);
    if (!String(rentWindowHours ?? "").trim() || !Number.isInteger(h) || h < 1 || h > 720) err.rentWindowHours = "Rent needs a window between 1 and 720 hours.";
  }
  if (buy) {
    if (b === null || Number.isNaN(b) || b <= 0) err.buyPrice = "Buy needs a price in rupees (up to 2 decimals).";
    else if (rent && r > 0 && b <= r) err.buyPrice = "The buy price must be higher than the rent price.";
  }
  return err;
}

const MISSING = {
  synopsis: "Add a synopsis (short or full).",
  posterUrl: "Add a poster image.",
  genres: "Pick at least one genre.",
  languages: "Pick at least one content language.",
  episodes: "Publish or schedule at least one episode.",
  video: "Upload a main video and wait until it is ready.",
};
export const missingLabel = (key) => MISSING[key] ?? `Missing: ${key}`;

/**
 * What still blocks publishing, computed from the loaded title.
 * extra: { hasReadyVideo (movies), liveEpisodes (series) }; leave undefined while unknown.
 */
export function missingForPublish(title, { hasReadyVideo, liveEpisodes } = {}) {
  const out = [];
  if (!title.synopsis?.trim() && !title.shortSynopsis?.trim()) out.push("synopsis");
  if (!title.posterUrl) out.push("posterUrl");
  if (!title.genres?.length) out.push("genres");
  if (!title.languages?.length) out.push("languages");
  if (title.type === "series" && liveEpisodes === 0) out.push("episodes");
  if (title.type === "movie" && hasReadyVideo === false) out.push("video");
  return out;
}

/** Keys of `next` that differ from `prev` (lists compared in full, in order). PATCH sends only these. */
export function changedFields(prev, next) {
  const out = {};
  for (const [k, v] of Object.entries(next)) if (JSON.stringify(v ?? null) !== JSON.stringify(prev?.[k] ?? null)) out[k] = v;
  return out;
}

/** A slug made from a name: lowercase English letters and numbers joined by single dashes ("Action & Thriller" -> "action-thriller"). Empty for names with no English letters. */
export const slugify = (s) => String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
/** The slug after the name changes: it keeps following the name while it is empty or still the old name's slug; once typed by hand it stays. */
export const followSlug = (slug, oldName, newName) => (!String(slug ?? "").trim() || slug === slugify(oldName) ? slugify(newName) : slug);
/** Tidies a slug while it is typed: lower case, spaces and underscores to dashes, nothing else that a slug cannot hold. */
export const typedSlug = (s) => String(s ?? "").toLowerCase().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-{2,}/g, "-");

/** "2026-12-25T00:00" (a datetime-local value, read as India time) -> "2026-12-25T00:00:00+05:30". */
export const toIstOffset = (local) => (local ? `${local.length === 16 ? `${local}:00` : local}+05:30` : "");
/** ISO instant -> the value a datetime-local input needs, in India time. */
export const toIstInput = (iso) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 16) : "");

export function imageFileProblem(file, size) {
  if (!IMAGE_TYPES.includes(file.type)) return "Use a JPG, PNG, WebP or AVIF image (GIF, BMP and HEIC are not accepted).";
  if (file.size > IMAGE_MAX_BYTES) return "The image is over 10 MB. Use a smaller file.";
  if (size && (size.width < IMAGE_MIN_PX || size.height < IMAGE_MIN_PX)) return `The image is too small: both sides need at least ${IMAGE_MIN_PX} px.`;
  return "";
}

export function subtitleFileProblem(file) {
  if (!/\.(vtt|srt)$/i.test(file.name)) return "Subtitles must be a .vtt or .srt file.";
  if (file.size > SUBTITLE_MAX_BYTES) return "The subtitle file is over 2 MB.";
  return "";
}

/** Marker rules from MEDIA_API.md. Values are seconds or null. */
export function markerProblem({ introStartSeconds: a, introEndSeconds: b, creditsStartSeconds: c }, duration) {
  const set = (v) => v !== null && v !== undefined;
  if ([a, b, c].some((v) => set(v) && (!Number.isFinite(v) || v < 0))) return "Markers are seconds from the start, 0 or more.";
  if (set(a) !== set(b)) return "Set the intro start and the intro end together.";
  if (set(a) && b <= a) return "The intro end must be after the intro start.";
  if (set(c) && set(b) && c <= b) return "Credits must start after the intro ends.";
  if (duration && [a, b, c].some((v) => set(v) && v > duration)) return "Markers must be within the video length.";
  return "";
}

/** "95", "1:35" or "1:02:05" -> seconds. Empty -> null, anything else -> NaN. */
export function parseTime(text) {
  const t = String(text ?? "").trim();
  if (!t) return null;
  if (!/^(\d+|\d+:[0-5]?\d|\d+:[0-5]?\d:[0-5]?\d)$/.test(t)) return NaN;
  return t.split(":").reduce((total, n) => total * 60 + Number(n), 0);
}
export function fmtClock(seconds) {
  if (seconds === null || seconds === undefined) return "";
  const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
}

export const fmtDuration = (s) => {
  if (!s && s !== 0) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.round(s % 60);
  return h ? `${h}h ${m}m` : m ? `${m}m ${x}s` : `${x}s`;
};

/**
 * VALIDATION_ERROR puts field errors in details.issues: [{ path, message }].
 * fieldOf(path) names the form field that shows it; anything it does not know is returned in `rest`.
 */
export function splitIssues(details, fieldOf) {
  const fields = {}, rest = [];
  for (const { path, message } of details?.issues ?? []) {
    const key = Array.isArray(path) ? path.join(".") : String(path ?? "");
    const field = fieldOf(key);
    if (field) fields[field] ??= message; else rest.push(key ? `${key}: ${message}` : message);
  }
  return { fields, rest };
}
