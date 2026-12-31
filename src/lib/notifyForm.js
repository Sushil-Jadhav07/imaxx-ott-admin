/** The notification form <-> POST /admin/notifications (DASHBOARD_MODULES_API.md section 6). Pure. */
import { toIstOffset } from "./rules.js";

const text = (v) => String(v ?? "").trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_USERS = 1000;

export const AUDIENCE_TYPES = [["all", "Every active account"], ["plan", "Subscribers of chosen plans"], ["no_plan", "Users without a plan"], ["platform", "Users signed in on chosen platforms"], ["users", "Specific users"]];
export const LINK_TYPES = [["", "No link"], ["title", "A title"], ["url", "A web address"], ["screen", "An app screen"]];
const LINK_HELP = { title: "Title id or slug, for example demo-steel-city", url: "A full address starting with https://" };
export const linkHelp = (type) => LINK_HELP[type];
/** The app screens the phone, TV and web apps know how to open (ADMIN_DASHBOARD_PUSH.md, "App screen names"). */
export const APP_SCREENS = [["plans", "Plans"], ["account/billing", "Billing history"], ["account/subscription", "My subscription"]];

export const blankNotification = () => ({
  title: "", body: "", imageUrl: "", linkType: "", linkValue: "", category: "general",
  audienceType: "all", planIds: [], platforms: [], userIds: "", push: true, inbox: true, when: "now", scheduledAt: "",
});

/** User ids pasted one per line or separated by commas or spaces, without repeats. */
export const parseIds = (s) => [...new Set(String(s ?? "").split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))];

export function audienceBody(f) {
  const type = f.audienceType;
  return { type, ...(type === "plan" && { planIds: f.planIds }), ...(type === "platform" && { platforms: f.platforms }), ...(type === "users" && { userIds: parseIds(f.userIds) }) };
}

/** What is still missing from the audience, or "" when it is complete. */
export function audienceProblem(f) {
  const b = audienceBody(f);
  if (b.type === "plan" && !b.planIds.length) return "Choose at least one plan.";
  if (b.type === "platform" && !b.platforms.length) return "Choose at least one platform.";
  if (b.type === "users") {
    if (!b.userIds.length) return "Paste at least one user id.";
    if (b.userIds.length > MAX_USERS) return `At most ${MAX_USERS} users at once.`;
    if (b.userIds.some((id) => !UUID.test(id))) return "Every user id must be a full id, like the one in the user's address.";
  }
  return "";
}

export const channelsOf = (f) => [f.push && "push", f.inbox && "inbox"].filter(Boolean);

export function notificationErrors(f, now = Date.now()) {
  const err = {};
  if (text(f.title).length < 2 || text(f.title).length > 100) err.title = "Between 2 and 100 characters.";
  if (text(f.body).length < 2 || text(f.body).length > 500) err.body = "Between 2 and 500 characters.";
  if (text(f.imageUrl) && !/^https?:\/\/\S+$/i.test(text(f.imageUrl))) err.imageUrl = "A full image address.";
  if (f.linkType && !text(f.linkValue)) err.linkValue = "Fill in where the link goes.";
  if (f.linkType === "url" && text(f.linkValue) && !/^https:\/\/\S+$/i.test(text(f.linkValue))) err.linkValue = "A full address starting with https://";
  if (f.linkType === "screen" && text(f.linkValue) && !APP_SCREENS.some(([s]) => s === text(f.linkValue))) err.linkValue = "Choose one of the app screens.";
  const audience = audienceProblem(f);
  if (audience) err.audience = audience;
  if (!channelsOf(f).length) err.channels = "Choose at least one channel.";
  if (f.when === "later") {
    if (!f.scheduledAt) err.scheduledAt = "Choose when to send it.";
    else if (Date.parse(toIstOffset(f.scheduledAt)) <= now) err.scheduledAt = "Choose a time in the future.";
  }
  return err;
}

export function notificationBody(f) {
  return {
    title: text(f.title), body: text(f.body),
    ...(text(f.imageUrl) && { imageUrl: text(f.imageUrl) }),
    ...(f.linkType && { deepLink: { type: f.linkType, value: text(f.linkValue) } }),
    category: f.category, audience: audienceBody(f), channels: channelsOf(f),
    ...(f.when === "later" && { scheduledAt: toIstOffset(f.scheduledAt) }),
  };
}

/** One line about who a notification went to. */
export function audienceText(a) {
  if (!a) return "";
  const n = (list, one) => `${list?.length ?? 0} ${one}${list?.length === 1 ? "" : "s"}`;
  return ({ all: "Every active account", plan: `Subscribers of ${n(a.planIds, "plan")}`, no_plan: "Users without a plan", platform: `Users on ${a.platforms?.join(", ") ?? "chosen platforms"}`, users: n(a.userIds, "chosen user") })[a.type] ?? a.type;
}

/** Notification lists are documented only as "history": accept a plain list or { items, page, limit, total }. */
export function notificationList(data) {
  const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : null;
  if (!items) throw new Error("The server answered with a list shape the API documents do not describe.");
  return { items, total: Array.isArray(data) ? undefined : data.total, limit: Array.isArray(data) ? undefined : data.limit };
}
