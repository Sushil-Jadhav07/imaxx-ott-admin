/** Values taken from docs/api/*.md. The dashboard must not invent others. */

/* ───────────── permissions (ADMIN_API.md, DASHBOARD_MODULES_API.md and ADMIN_DASHBOARD_API.md) ───────────── */
export const PERMISSIONS = [
  "dashboard.view", "analytics.view", "analytics.export",
  "content.view", "content.edit", "content.publish", "content.delete", "categories.manage", "languages.manage", "home.manage", "moderation.manage", "creators.view", "creators.manage", "live.view", "live.manage",
  "users.view", "users.manage",
  "plans.manage", "pricing.manage", "coupons.manage", "transactions.view", "refunds.manage", "ads.manage",
  "rewards.view", "rewards.manage",
  "support.view", "support.manage", "faqs.manage", "notifications.send", "enquiries.view", "enquiries.manage",
  "staff.view", "staff.manage", "roles.manage", "settings.view", "settings.manage", "audit.view",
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

/* ───────────── home builder, plans, coupons, ads (OpenAPI: /admin/home, /admin/plans, /admin/coupons, /admin/ads) ───────────── */
export const HOME_PAGES = [["home", "Home"], ["movies", "Movies"], ["series", "Series"], ["kids", "Kids"]];
export const ROW_TYPES = [
  ["hero_banner", "Hero banner"], ["curated", "Picked by hand"], ["top10", "Top 10"], ["category", "Category"], ["genre", "Genre"], ["language", "Language"],
  ["new_releases", "New releases"], ["coming_soon", "Coming soon"], ["trending", "Trending"], ["continue_watching", "Continue watching"], ["watchlist", "Watchlist"],
];
/** Rows whose titles the admin sets by hand, with the most each one takes. */
export const ROW_ITEM_LIMIT = { hero_banner: 10, curated: 50, top10: 10 };
export const AUTO_ROW_TYPES = ["category", "genre", "language", "new_releases", "coming_soon"];
/** Row types that need config.<key>: [key, label, api collection]. */
export const ROW_REF = { category: ["categoryId", "Category", "categories"], genre: ["genreId", "Genre", "genres"], language: ["languageId", "Language", "languages"] };
/** Trending rows and automatic Top 10: how far back viewing counts. */
export const RANK_DAYS = [["1", "Last 24 hours"], ["7", "Last 7 days"], ["30", "Last 30 days"]];
export const RANK_TYPES = [["", "Movies and series"], ["movie", "Movies only"], ["series", "Series only"]];
export const TOP10_MODES = [["manual", "Picked by hand"], ["auto", "Automatic (most watched)"]];
export const ROW_SORTS = [["newest", "Newest first"], ["title", "Title A to Z"], ["release", "Release date"]];
export const CARD_STYLES = [["poster", "Poster"], ["landscape", "Landscape"], ["numbered", "Numbered"]];
export const APP_PLATFORMS = [["mobile", "Mobile"], ["tv", "TV"], ["web", "Web"]];

export const PLAN_PERIODS = [["monthly", "Monthly", "a month"], ["quarterly", "Quarterly (3 months)", "every 3 months"], ["yearly", "Yearly", "a year"]];
export const VIDEO_QUALITIES = ["480p", "720p", "1080p"];
export const COUPON_TYPES = [["percent", "Percent off"], ["amount", "Rupees off"], ["free_trial", "Free trial (days)"]];

export const AD_PLATFORMS = [
  ["android", "Android"], ["ios", "iOS"], ["web", "Web"], ["android_tv", "Android TV"], ["fire_tv", "Fire TV"], ["jio_stb", "Jio set-top box"],
  ["tizen", "Samsung TV (Tizen)"], ["webos", "LG TV (webOS)"], ["vidaa", "VIDAA"], ["tvos", "Apple TV (tvOS)"], ["roku", "Roku"],
];

/* ───────────── users, access, transactions (OpenAPI: /admin/users, /admin/transactions) ───────────── */
export const USER_STATUSES = [["active", "Active"], ["blocked", "Blocked"], ["deletion_requested", "Deletion requested"], ["deleted", "Deleted"]];
export const USER_SORTS = [["newest", "Newest first"], ["oldest", "Oldest first"], ["last_login", "Last sign-in"]];
export const DEVICE_PLATFORMS = AD_PLATFORMS;
export const ENTITLEMENT_KINDS = [["subscription", "Subscription"], ["rental", "Rental"], ["purchase", "Purchase"]];
export const PAYMENT_STATUSES = [["paid", "Paid"], ["failed", "Failed"], ["refunded", "Refunded"], ["partially_refunded", "Partly refunded"]];
export const PAYMENT_PURPOSES = [["new", "New"], ["renewal", "Renewal"], ["trial", "Trial"], ["upgrade", "Upgrade"], ["downgrade", "Downgrade"]];

/* ───────────── dashboard, settings, support, notifications (DASHBOARD_MODULES_API.md) ───────────── */
export const TICKET_STATUSES = [["open", "Open"], ["in_progress", "In progress"], ["waiting_on_user", "Waiting on user"], ["resolved", "Resolved"], ["closed", "Closed"]];
export const TICKET_PRIORITIES = [["low", "Low"], ["normal", "Normal"], ["high", "High"], ["urgent", "Urgent"]];
export const TICKET_CATEGORIES = [["playback", "Playback"], ["payment", "Payment"], ["account", "Account"], ["content", "Content"], ["device", "Device"], ["other", "Other"]];
export const TICKET_SORTS = [["priority", "Priority first"], ["newest", "Newest first"], ["oldest", "Oldest first"]];
export const NOTIFICATION_CATEGORIES = [["general", "General"], ["new_release", "New release"], ["offer", "Offer"]];
export const NOTIFICATION_STATUSES = [["scheduled", "Scheduled"], ["sending", "Sending"], ["sent", "Sent"], ["failed", "Failed"], ["cancelled", "Cancelled"]];

/* ───────────── moderation, rewards, creators (ADMIN_DASHBOARD_API.md) ───────────── */
export const REVIEW_QUEUE = [["submitted", "Waiting for review"], ["changes_requested", "Changes requested"], ["approved", "Approved"]];
export const REVIEW_STATUSES = [["flagged", "Flagged"], ["hidden", "Hidden"], ["published", "Published"], ["all", "All"]];
export const REPORT_STATUSES = [["open", "Open"], ["resolved", "Resolved"], ["dismissed", "Dismissed"], ["all", "All"]];
export const REFERRAL_STATUSES = [["invited", "Invited"], ["verified", "Verified"], ["held", "Held for review"], ["rewarded", "Rewarded"], ["rejected", "Rejected"]];
export const QUALIFY_ON = [["signup", "Right after the new user adds the code"], ["first_payment", "After the new user's first payment"]];
export const CREATOR_STATUSES = [["pending", "Pending"], ["active", "Active"], ["suspended", "Suspended"]];
export const CREATOR_TYPES = [["individual", "Individual"], ["studio", "Studio"]];

/* ───────────── My Store (scratch cards) ───────────── */
export const PRIZE_TYPES = [["cashback", "Cashback to wallet (₹)"], ["diamonds", "Diamonds"], ["coupon", "Coupon code"], ["gift", "Gift (you ship it)"], ["nothing", "Better luck next time"]];
export const PRIZE_STATUSES = [["to_ship", "To ship"], ["awaiting_address", "Waiting for address"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]];

/* ───────────── website enquiries (imaxxtvdigital.com forms) ───────────── */
export const ENQUIRY_FORMS = [["general", "General enquiries"], ["meeting", "Meeting requests"], ["content_submission", "Content submissions"], ["production", "Production proposals"], ["advertising", "Advertising"], ["investor", "Investors"], ["partnership", "Partnerships"], ["job_application", "Job applications"], ["casting", "Casting"]];
export const ENQUIRY_STATUSES = [["new", "New"], ["in_progress", "In progress"], ["replied", "Replied"], ["closed", "Closed"], ["spam", "Spam"]];
