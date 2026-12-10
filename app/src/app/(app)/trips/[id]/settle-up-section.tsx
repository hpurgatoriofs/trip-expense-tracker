"use client";

// Settle up section on the trip page (F6.R4, F6.R5, F6.R7 to F6.R10, F6.R12). Fetches
// GET /api/trips/<id>/settle-up on mount and whenever the version prop changes, and shows the state
// chosen by settleUpSectionState(). Each suggestion and payment row is one text unit from the view
// rules. "Mark as paid" records the suggestion at once, with no dialog. While it runs, the buttons are
// disabled and the saving row reads "Saving…". A refused mark (409) shows the refusal copy and refetches.
// Delete opens delete-payment-dialog.tsx; only a confirmed choice sends DELETE. A 404 on delete counts
// as deleted. A 401 sends the user to the login page with the trip as the return target (F1.R9).
// Calls onChanged after each payment change, so the Balances section refreshes too (F6.R8).

import { useCallback, useEffect, useRef, useState } from "react";
import { DeletePaymentDialog, type PaymentDeleteChoice } from "./delete-payment-dialog";
import {
  MARK_AS_PAID_SAVING_LABEL,
  SETTLE_UP_FAILED_MESSAGE,
  SETTLE_UP_HEADING,
  SETTLE_UP_LOADING_MESSAGE,
  SETTLE_UP_REFUSED_MESSAGE,
} from "@/domain/settle-up-messages";
import {
  paymentRow,
  settleUpSectionState,
  suggestionRow,
  type PaymentForView,
  type SettleUpSectionRequest,
  type SettleUpSectionState,
  type SuggestionForView,
} from "@/domain/settle-up-view";

// One suggestion as the settle-up API returns it. The ids are needed to record it (F6.R6).
export type SuggestionItem = SuggestionForView & { payerId: string; payeeId: string };

// One payment as the settle-up API returns it.
export type PaymentItem = {
  id: string;
  payerId: string;
  payerName: string;
  payeeId: string;
  payeeName: string;
  amountCents: number;
  createdAt: string;
};

type LoadedSection = { status: "loaded"; suggestions: SuggestionItem[]; payments: PaymentItem[] };
type ListState = "loading" | "failed" | LoadedSection;

function isSuggestionItem(value: unknown): value is SuggestionItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<string, unknown>>;
  return (
    typeof candidate.payerId === "string" &&
    typeof candidate.payerName === "string" &&
    typeof candidate.payeeId === "string" &&
    typeof candidate.payeeName === "string" &&
    typeof candidate.amountCents === "number" &&
    Number.isSafeInteger(candidate.amountCents) &&
    candidate.amountCents > 0
  );
}

function isPaymentItem(value: unknown): value is PaymentItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<string, unknown>>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.payerId === "string" &&
    typeof candidate.payerName === "string" &&
    typeof candidate.payeeId === "string" &&
    typeof candidate.payeeName === "string" &&
    typeof candidate.amountCents === "number" &&
    Number.isSafeInteger(candidate.amountCents) &&
    candidate.amountCents > 0 &&
    typeof candidate.createdAt === "string"
  );
}

function redirectToLogin(tripId: string): void {
  window.location.assign(`/login?next=/trips/${encodeURIComponent(tripId)}`);
}

// The view rules take the payments with their time zone, which the API does not send (F2.R7).
function toViewRequest(loaded: LoadedSection, timeZone: string): SettleUpSectionRequest {
  return {
    status: "loaded",
    suggestions: loaded.suggestions,
    payments: loaded.payments.map(
      (payment): PaymentForView => ({
        payerName: payment.payerName,
        payeeName: payment.payeeName,
        amountCents: payment.amountCents,
        createdAt: payment.createdAt,
        timeZone,
      }),
    ),
  };
}

type LoadOutcome = LoadedSection | "failed" | "login";

async function fetchSection(tripId: string): Promise<LoadOutcome> {
  let response: Response;
  try {
    response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/settle-up`, {
      cache: "no-store",
    });
  } catch {
    return "failed";
  }
  if (response.status === 401) {
    return "login";
  }
  if (!response.ok) {
    return "failed";
  }
  try {
    const body = (await response.json()) as { suggestions?: unknown; payments?: unknown };
    const suggestions = body.suggestions;
    const payments = body.payments;
    if (
      !Array.isArray(suggestions) ||
      !suggestions.every(isSuggestionItem) ||
      !Array.isArray(payments) ||
      !payments.every(isPaymentItem)
    ) {
      return "failed";
    }
    return { status: "loaded", suggestions, payments };
  } catch {
    return "failed";
  }
}

type RecordOutcome = "saved" | "changed" | "failed" | "login";

// Sends the suggestion's ids and amount. The server checks it is still a current suggestion (F6.R7).
async function sendPayment(tripId: string, suggestion: SuggestionItem): Promise<RecordOutcome> {
  let response: Response;
  try {
    response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payerId: suggestion.payerId,
        payeeId: suggestion.payeeId,
        amountCents: suggestion.amountCents,
      }),
    });
  } catch {
    return "failed";
  }
  if (response.status === 401) return "login";
  if (response.status === 409) return "changed";
  return response.ok ? "saved" : "failed";
}

type DeleteOutcome = "deleted" | "failed" | "login";

async function sendDelete(tripId: string, paymentId: string): Promise<DeleteOutcome> {
  let response: Response;
  try {
    response = await fetch(
      `/api/trips/${encodeURIComponent(tripId)}/payments/${encodeURIComponent(paymentId)}`,
      { method: "DELETE" },
    );
  } catch {
    return "failed";
  }
  if (response.status === 401) return "login";
  // Already deleted in another tab: the list is refreshed with no message (F6.AC8).
  if (response.status === 404) return "deleted";
  return response.ok ? "deleted" : "failed";
}

export function SettleUpSection({
  tripId,
  version,
  onChanged,
}: {
  tripId: string;
  version: number;
  onChanged: () => void;
}) {
  const [request, setRequest] = useState<ListState>("loading");
  // Index of the suggestion being recorded, or null. Its row shows "Saving…".
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Counts requests so that only the latest response is shown.
  const latestRef = useRef(0);
  const savingRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<PaymentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deletingRef = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The Delete button that opened the dialog. Null when the row is gone, so focus goes to the heading.
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);

  const load = useCallback(async () => {
    const requestId = ++latestRef.current;
    setRequest("loading");
    const outcome = await fetchSection(tripId);
    if (requestId !== latestRef.current) {
      return;
    }
    if (outcome === "login") {
      redirectToLogin(tripId);
      return;
    }
    setRequest(outcome === "failed" ? "failed" : outcome);
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load, version]);

  // The time zone of the user's browser, for display only (F2.R7).
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const loaded = typeof request === "object" ? request : null;
  const view: SettleUpSectionState =
    typeof request === "string" ? request : settleUpSectionState(toViewRequest(request, timeZone));

  async function handleMark(index: number, suggestion: SuggestionItem) {
    if (savingRef.current) {
      return;
    }
    savingRef.current = true;
    setSavingIndex(index);
    setNotice(null);

    const outcome = await sendPayment(tripId, suggestion);
    savingRef.current = false;
    setSavingIndex(null);

    if (outcome === "login") {
      redirectToLogin(tripId);
      return;
    }
    if (outcome === "failed") {
      setNotice(SETTLE_UP_FAILED_MESSAGE);
      return;
    }
    // Saved or refused: the rows may have changed, so refetch, and move focus off the removed button.
    if (outcome === "changed") {
      setNotice(SETTLE_UP_REFUSED_MESSAGE);
    }
    headingRef.current?.focus();
    void load();
    onChanged();
  }

  function openDelete(payment: PaymentItem, button: HTMLButtonElement) {
    returnFocusRef.current = button;
    setDeleteTarget(payment);
    setDeleteError(null);
    dialogRef.current?.showModal();
  }

  function handleClosed() {
    setDeleteTarget(null);
    setDeleteError(null);
    const returnTo = returnFocusRef.current;
    returnFocusRef.current = null;
    if (returnTo !== null && returnTo.isConnected) {
      returnTo.focus();
    } else {
      headingRef.current?.focus();
    }
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  async function handleChoose(choice: PaymentDeleteChoice) {
    if (choice === "cancel") {
      closeDialog();
      return;
    }
    const target = deleteTarget;
    if (target === null || deletingRef.current) {
      return;
    }
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError(null);

    const outcome = await sendDelete(tripId, target.id);
    deletingRef.current = false;
    setDeleting(false);

    if (outcome === "login") {
      redirectToLogin(tripId);
      return;
    }
    if (outcome === "failed") {
      // The dialog stays open so the user can try again or cancel.
      setDeleteError(SETTLE_UP_FAILED_MESSAGE);
      return;
    }
    returnFocusRef.current = null;
    closeDialog();
    void load();
    onChanged();
  }

  return (
    <section aria-labelledby="settle-up-heading">
      <h2 id="settle-up-heading" ref={headingRef} tabIndex={-1}>
        {SETTLE_UP_HEADING}
      </h2>

      {view === "loading" ? <p role="status">{SETTLE_UP_LOADING_MESSAGE}</p> : null}

      {view === "failed" ? <p role="alert">{SETTLE_UP_FAILED_MESSAGE}</p> : null}

      {loaded !== null && typeof view === "object" ? (
        <div>
          <p>{view.note}</p>

          {notice !== null ? <p role="alert">{notice}</p> : null}

          {view.settledCopy !== null ? <p>{view.settledCopy}</p> : null}

          {view.suggestions.length > 0 ? (
            <ul>
              {view.suggestions.map((row, index) => {
                const suggestion = loaded.suggestions[index];
                const saving = savingIndex === index;
                return (
                  <li key={`${suggestion.payerId}|${suggestion.payeeId}|${suggestion.amountCents}`}>
                    <span>{row.text}</span>{" "}
                    <button
                      type="button"
                      aria-label={row.buttonName}
                      disabled={savingIndex !== null}
                      onClick={() => void handleMark(index, suggestion)}
                    >
                      {saving ? MARK_AS_PAID_SAVING_LABEL : row.buttonLabel}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {view.emptyPaymentsCopy !== null ? <p>{view.emptyPaymentsCopy}</p> : null}

          {view.payments.length > 0 ? (
            <ul>
              {view.payments.map((row, index) => {
                const payment = loaded.payments[index];
                return (
                  <li key={payment.id}>
                    <span>{row.text}</span>{" "}
                    <time dateTime={payment.createdAt}>{row.dateLabel}</time>{" "}
                    <button
                      type="button"
                      aria-label={`Delete ${row.text}`}
                      onClick={(event) => openDelete(payment, event.currentTarget)}
                    >
                      Delete
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}

      <DeletePaymentDialog
        dialogRef={dialogRef}
        payment={deleteTarget}
        deleting={deleting}
        errorMessage={deleteError}
        onChoose={(choice) => void handleChoose(choice)}
        onClosed={handleClosed}
      />
    </section>
  );
}
