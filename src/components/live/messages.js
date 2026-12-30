/** Plain words for the documented error codes of /admin/live. Anything else shows the server's message. Matched on error.code only. */
export const LIVE_MESSAGES = {
  LIVE_NOT_CONFIGURED: "Live streaming is not set up on the server yet",
  LIVE_PROVIDER_ERROR: "The live video service could not be reached just now. Nothing was changed. Try again in a moment.",
  CREATOR_NOT_FOUND: "That creator no longer exists. Pick another one or leave it empty.",
  SCHEDULE_IN_PAST: "The start time is in the past. Pick a time in the future.",
  NOT_SCHEDULED: "This event is no longer scheduled: it has already started, ended or was called off, so it cannot be prepared, started or edited that way. The page was reloaded.",
  NOT_LIVE: "This event is not live any more. The page was reloaded.",
  LIVE_IN_PROGRESS: "This event is live right now. Stop it first, then delete it.",
  LIVE_NOT_FOUND: "This event no longer exists.",
  NOT_FOUND: "This event no longer exists.",
};
