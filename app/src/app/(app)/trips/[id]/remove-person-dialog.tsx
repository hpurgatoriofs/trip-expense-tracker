"use client";

// Remove person confirmation (F3.AC8, F3.AC9, F3.AC16). A native <dialog> opened with showModal() by
// the people section. Its copy comes from people-messages.ts. Cancel and Escape both report "cancel";
// only the remove button reports "confirm". While a remove is in flight, Escape is blocked and both
// buttons are disabled.

import type { RefObject, SyntheticEvent } from "react";
import type { RemoveDialogChoice } from "@/domain/people-view";
import {
  CANCEL_BUTTON,
  REMOVE_BUTTON,
  REMOVE_DIALOG_BODY,
  REMOVING_BUTTON,
  removeTitle,
} from "@/domain/people-messages";

const TITLE_ID = "remove-person-title";

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  personName: string;
  removing: boolean;
  errorMessage: string | null;
  onChoose: (choice: RemoveDialogChoice) => void;
  onClosed: () => void;
};

export function RemovePersonDialog({
  dialogRef,
  personName,
  removing,
  errorMessage,
  onChoose,
  onClosed,
}: Props) {
  // Escape fires "cancel". It is blocked while a remove is in flight.
  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    if (!removing) {
      onChoose("cancel");
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={TITLE_ID} onCancel={handleCancel} onClose={onClosed}>
      <h2 id={TITLE_ID}>{removeTitle(personName)}</h2>
      <p>{REMOVE_DIALOG_BODY}</p>
      {errorMessage !== null ? <p role="alert">{errorMessage}</p> : null}
      <button type="button" disabled={removing} onClick={() => onChoose("cancel")}>
        {CANCEL_BUTTON}
      </button>{" "}
      <button type="button" disabled={removing} onClick={() => onChoose("confirm")}>
        {removing ? REMOVING_BUTTON : REMOVE_BUTTON}
      </button>
    </dialog>
  );
}
