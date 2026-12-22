/** Plain words for the documented error codes of Moderation, Rewards and Creators (ADMIN_DASHBOARD_API.md). Anything else shows the server's message. */
export const MODERATION_MESSAGES = {
  NOT_SUBMITTED: "This title is not waiting for review any more. The list was reloaded.",
  ALREADY_SUBMITTED: "This title is already waiting in the review queue.",
  REPORT_CLOSED: "Someone already closed this report. The list was reloaded.",
  NOT_READY_TO_PUBLISH: "It cannot be published yet.",
  TITLE_NOT_FOUND: "This title no longer exists.",
};
export const REWARD_MESSAGES = {
  NOT_PENDING: "This referral was already decided. The list was reloaded.",
  INSUFFICIENT_COINS: "The user does not have that many coins to remove.",
};
export const CREATOR_MESSAGES = {
  NOT_PENDING: "This creator is not pending any more. The page was reloaded.",
  NOT_SUSPENDED: "This creator is not suspended. The page was reloaded.",
  ALREADY_SUSPENDED: "This creator is already suspended. The page was reloaded.",
  REASON_REQUIRED: "Say why the creator is suspended.",
};
export const REVIEW_TONE = { submitted: "warn", changes_requested: "bad", approved: "ok", none: "neutral" };
export const REVIEW_NAME = { submitted: "Waiting for review", changes_requested: "Changes requested", approved: "Approved", none: "Not submitted" };
export const REFERRAL_TONE = { invited: "neutral", verified: "info", held: "warn", rewarded: "ok", rejected: "bad" };
export const CREATOR_TONE = { pending: "warn", active: "ok", suspended: "bad" };
