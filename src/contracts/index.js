/** Values taken from docs/api/*.md. The dashboard must not invent others. */

/* ───────────── permissions (ADMIN_API.md, 28 keys) ───────────── */
export const PERMISSIONS = [
  "dashboard.view", "analytics.view", "analytics.export",
  "content.view", "content.edit", "content.publish", "content.delete", "categories.manage", "languages.manage", "home.manage", "moderation.manage",
  "users.view", "users.manage",
  "plans.manage", "pricing.manage", "coupons.manage", "transactions.view", "refunds.manage", "ads.manage",
  "support.view", "support.manage", "faqs.manage", "notifications.send",
  "staff.view", "staff.manage", "roles.manage", "settings.manage", "audit.view",
];

/** p may be a single permission or a list (any one of them is enough). */
export function can(me, p) {
  if (!me) return false;
  if (!p) return true;
  if (me.isSuperAdmin || me.permissions?.includes("*")) return true;
  return (Array.isArray(p) ? p : [p]).some((x) => me.permissions?.includes(x));
}

/* ───────────── catalogue (CONTENT_API.md) ───────────── */
export const TITLE_STATUSES = ["draft", "scheduled", "published", "unpublished"];
export const AGE_RATINGS = [
  { value: "U", label: "U (all ages)" }, { value: "UA7", label: "UA 7+" }, { value: "UA13", label: "UA 13+" }, { value: "UA16", label: "UA 16+" }, { value: "A", label: "A (adults only)" },
];
export const CONTENT_WARNINGS = [
  ["violence", "Violence"], ["strong_language", "Strong language"], ["sexual_content", "Sexual content"], ["nudity", "Nudity"],
  ["drug_use", "Drug use"], ["alcohol_smoking", "Alcohol and smoking"], ["horror", "Horror"], ["self_harm", "Self-harm"],
];
export const ACCESS_TYPES = [["free", "Free"], ["subscription", "Subscription"], ["rent", "Rent"], ["buy", "Buy"]];
export const SORTS = [["updated", "Recently updated"], ["title", "Title A to Z"], ["release", "Release date"], ["published", "Recently published"]];
export const CREDIT_ROLES = [["cast", "Cast"], ["director", "Director"], ["writer", "Writer"], ["producer", "Producer"], ["music", "Music"]];

/* ───────────── media (MEDIA_API.md) ───────────── */
export const VIDEO_STATUSES = ["awaiting_upload", "processing", "ready", "failed"];
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_MIN_PX = 100;
export const SUBTITLE_MAX_BYTES = 2 * 1024 * 1024;
