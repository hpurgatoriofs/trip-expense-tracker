"use client";

// Delete payment confirmation (F6.AC8, F6.AC9). A native <dialog> opened with showModal() by the
// Settle up section. Its title, body and button labels come from deleteDialogText in settle-up-view.ts.
// Cancel and Escape both report "cancel"; only the delete button reports "confirm". While a delete is
// in flight, Escape is blocked and both buttons are disabled. The first action is Cancel, so focus
// lands there when the dialog opens. Cancel sends no request: the caller only closes the dialog.

import type { RefObject, SyntheticEvent } from "react";
import { deleteDialogText } from "@/domain/settle-up-view";

export type PaymentDeleteChoice = "confirm" | "cancel";

const TITLE_ID = "delete-payment-title";

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  payment: { payerName: string; payeeName: string; amountCents: number } | null;
  deleting: boolean;
  errorMessage: string | null;
  onChoose: (choice: PaymentDeleteChoice) => void;
  onClosed: () => void;
};

export function DeletePaymentDialog({
  dialogRef,
  payment,
  deleting,
  errorMessage,
  onChoose,
  onClosed,
}: Props) {
  // Escape fires "cancel". It is blocked while a delete is in flight.
  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    if (!deleting) {
      onChoose("cancel");
    }
  }

  const text =
    payment !== null
      ? deleteDialogText(payment)
      : deleteDialogText({ payerName: "", payeeName: "", amountCents: 0 });

  return (
    <dialog ref={dialogRef} aria-labelledby={TITLE_ID} onCancel={handleCancel} onClose={onClosed}>
      <h2 id={TITLE_ID}>{text.title}</h2>
      <p>{text.body}</p>
      {errorMessage !== null ? <p role="alert">{errorMessage}</p> : null}
      <button type="button" disabled={deleting} onClick={() => onChoose("cancel")}>
        {text.cancelLabel}
      </button>{" "}
      <button type="button" disabled={deleting} onClick={() => onChoose("confirm")}>
        {deleting ? text.deletingLabel : text.confirmLabel}
      </button>
    </dialog>
  );
}
