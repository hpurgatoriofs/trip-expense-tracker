/**
 * Approved copy for the Settle up section and the delete-payment dialog (spec F6, States & errors and
 * Labels, approved 2026-11-19). Wording is final: copy it word for word.
 * Pure: no imports from db/, next/*, iron-session or @node-rs/argon2.
 */

export const SETTLE_UP_HEADING = "Settle up";
export const SETTLE_UP_NOTE = "Money moves outside the app. Mark a payment as paid once it's done.";
export const SETTLE_UP_LOADING_MESSAGE = "Loading…";
export const SETTLE_UP_FAILED_MESSAGE = "We couldn't load settle up. Try again.";
export const SETTLE_UP_SETTLED_MESSAGE = "Everyone is settled up.";
export const SETTLE_UP_NO_PAYMENTS_MESSAGE = "No payments yet.";
export const SETTLE_UP_REFUSED_MESSAGE = "This payment has changed. Refresh to see the latest.";

export const MARK_AS_PAID_LABEL = "Mark as paid";
export const MARK_AS_PAID_SAVING_LABEL = "Saving…";

export const DELETE_PAYMENT_DIALOG_TITLE = "Delete this payment?";
/** Placeholders [Payer], [Payee] and [amount] are filled in by settle-up-view.ts. */
export const DELETE_PAYMENT_DIALOG_BODY_TEMPLATE =
  "[Payer] paid [Payee] [amount] will be removed and the balances will update.";
export const DELETE_PAYMENT_CONFIRM_LABEL = "Delete payment";
export const DELETE_PAYMENT_DELETING_LABEL = "Deleting…";
export const DELETE_PAYMENT_CANCEL_LABEL = "Cancel";
