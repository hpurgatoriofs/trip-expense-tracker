// Pure view-model rules for the Settle up section (F6.AC4, F6.AC5, F6.AC8, F6.AC11, F6.AC14, F6.AC15,
// F6.AC16, F6.R9, F6.R10, F6.R12, F6.R16). No imports from db/, next/*, iron-session or @node-rs/argon2.
// Amounts are whole cents and are formatted once, here, through formatCents (F5.R4, F6.R9).

import { formatCents } from "./money";
import { formatTripDate } from "./trip-view";
import {
  DELETE_PAYMENT_CANCEL_LABEL,
  DELETE_PAYMENT_CONFIRM_LABEL,
  DELETE_PAYMENT_DELETING_LABEL,
  DELETE_PAYMENT_DIALOG_BODY_TEMPLATE,
  DELETE_PAYMENT_DIALOG_TITLE,
  MARK_AS_PAID_LABEL,
  SETTLE_UP_NO_PAYMENTS_MESSAGE,
  SETTLE_UP_NOTE,
  SETTLE_UP_SETTLED_MESSAGE,
} from "./settle-up-messages";

export type SuggestionForView = {
  payerName: string;
  payeeName: string;
  /** Whole cents, greater than zero. */
  amountCents: number;
};

export type PaymentForView = {
  payerName: string;
  payeeName: string;
  /** Whole cents, greater than zero. */
  amountCents: number;
  /** UTC instant the payment was recorded, as an ISO string. */
  createdAt: string;
  /** IANA time zone of the user, used for the displayed date only (F2.R7). */
  timeZone: string;
};

export type SuggestionRow = {
  text: string;
  buttonLabel: string;
  buttonName: string;
};

export type PaymentRow = {
  text: string;
  dateLabel: string;
};

export type DeleteDialogText = {
  title: string;
  body: string;
  confirmLabel: string;
  deletingLabel: string;
  cancelLabel: string;
};

export type SettleUpLoadedView = {
  status: "loaded";
  /** Always present (F6.R12). */
  note: string;
  suggestions: SuggestionRow[];
  payments: PaymentRow[];
  /** "Everyone is settled up." when there are no suggestions, otherwise null. */
  settledCopy: string | null;
  /** "No payments yet." when there are no payments, otherwise null. */
  emptyPaymentsCopy: string | null;
};

export type SettleUpSectionRequest =
  | "loading"
  | "failed"
  | {
      status: "loaded";
      suggestions: readonly SuggestionForView[];
      payments: readonly PaymentForView[];
    };

export type SettleUpSectionState = "loading" | "failed" | SettleUpLoadedView;

/** "[Payer] pays [Payee] [amount]" with the Mark as paid button (F6.R4, AC15). */
export function suggestionRow(suggestion: SuggestionForView): SuggestionRow {
  const { payerName, payeeName, amountCents } = suggestion;
  const amount = formatCents(amountCents);
  return {
    text: `${payerName} pays ${payeeName} ${amount}`,
    buttonLabel: MARK_AS_PAID_LABEL,
    buttonName: `Mark ${payerName} pays ${payeeName} ${amount} as paid`,
  };
}

/** "[Payer] paid [Payee] [amount]" and the date recorded, in the user's time zone (F6.R9, AC14). */
export function paymentRow(payment: PaymentForView): PaymentRow {
  const { payerName, payeeName, amountCents, createdAt, timeZone } = payment;
  return {
    text: `${payerName} paid ${payeeName} ${formatCents(amountCents)}`,
    dateLabel: formatTripDate(createdAt, timeZone),
  };
}

/** Title, body and button labels of the delete dialog (F6.R10, AC8). */
export function deleteDialogText(payment: {
  payerName: string;
  payeeName: string;
  amountCents: number;
}): DeleteDialogText {
  const { payerName, payeeName, amountCents } = payment;
  const amount = formatCents(amountCents);
  // Function replacers, so "$" in a name is inserted as-is and not read as a replacement pattern.
  const body = DELETE_PAYMENT_DIALOG_BODY_TEMPLATE.replace("[Payer]", () => payerName)
    .replace("[Payee]", () => payeeName)
    .replace("[amount]", () => amount);
  return {
    title: DELETE_PAYMENT_DIALOG_TITLE,
    body,
    confirmLabel: DELETE_PAYMENT_CONFIRM_LABEL,
    deletingLabel: DELETE_PAYMENT_DELETING_LABEL,
    cancelLabel: DELETE_PAYMENT_CANCEL_LABEL,
  };
}

/**
 * State of the Settle up section. A loaded section always carries the note (F6.R12). With no
 * suggestions it shows the settled copy, and the payments are still listed (AC5, AC11).
 */
export function settleUpSectionState(request: SettleUpSectionRequest): SettleUpSectionState {
  if (request === "loading" || request === "failed") {
    return request;
  }

  const suggestions = request.suggestions.map(suggestionRow);
  const payments = request.payments.map(paymentRow);

  return {
    status: "loaded",
    note: SETTLE_UP_NOTE,
    suggestions,
    payments,
    settledCopy: suggestions.length === 0 ? SETTLE_UP_SETTLED_MESSAGE : null,
    emptyPaymentsCopy: payments.length === 0 ? SETTLE_UP_NO_PAYMENTS_MESSAGE : null,
  };
}
