export const USER_MESSAGES = {
  USER_NOT_FOUND: "No such user. The account may have been removed.",
  ALREADY_BLOCKED: "This user is already blocked.",
  NOT_BLOCKED: "This user is not blocked.",
  USER_DELETED: "This account has been deleted, so it cannot be changed.",
  DEVICE_NOT_FOUND: "That device is already signed out.",
  PIN_NOT_SET: "This user has no parental PIN.",
  ENTITLEMENT_NOT_ACTIVE: "This access has already ended.",
  PLAN_NOT_FOUND: "That plan no longer exists. Reload the page.",
  TITLE_NOT_FOUND: "That title no longer exists.",
};
export const PAYMENT_MESSAGES = {
  NOT_REFUNDABLE: "This payment cannot be refunded: it is already fully refunded, failed or free.",
  INVALID_REFUND_AMOUNT: "The amount is more than what can still be refunded.",
  PAYMENTS_NOT_CONFIGURED: "Payments are not set up on the server. Nothing was refunded.",
  INVOICE_NOT_FOUND: "There is no invoice for this payment (unpaid or free).",
};
export const STATUS_TONE = { active: "ok", blocked: "bad", deletion_requested: "warn", deleted: "neutral" };
export const PAYMENT_TONE = { paid: "ok", failed: "bad", refunded: "neutral", partially_refunded: "warn", created: "neutral" };
