import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from "@/contracts";

export const TICKET_MESSAGES = {
  TICKET_CLOSED: "This ticket is closed, so it cannot get replies. The viewer has to open a new one.",
  TICKET_NOT_FOUND: "This ticket no longer exists.",
};
export const FAQ_MESSAGES = {
  FAQ_NOT_FOUND: "That FAQ no longer exists. The list was reloaded.",
  ORDER_MISMATCH: "The list changed in the meantime. It was reloaded; try the move again.",
};
export const NOTIFICATION_MESSAGES = {
  NOT_CANCELLABLE: "It was already sent or cancelled, so it cannot be cancelled now.",
  NOTIFICATION_NOT_FOUND: "That notification no longer exists.",
};

export const STATUS_TONE = { open: "warn", in_progress: "info", waiting_on_user: "neutral", resolved: "ok", closed: "neutral" };
export const PRIORITY_TONE = { urgent: "bad", high: "warn", normal: "neutral", low: "neutral" };
const nameOf = (pairs) => Object.fromEntries(pairs);
export const statusName = nameOf(TICKET_STATUSES);
export const priorityName = nameOf(TICKET_PRIORITIES);
export const categoryName = nameOf(TICKET_CATEGORIES);
/** A ticket the viewer is still waiting on staff to answer. */
export const needsStaff = (t) => t.lastReplyBy === "user" && ["open", "in_progress", "waiting_on_user"].includes(t.status);
