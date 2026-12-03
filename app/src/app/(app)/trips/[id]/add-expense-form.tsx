"use client";

// Add expense form on the trip page (F4.R1 to F4.R4, F4.R12). Fields: Description, Amount, Paid by
// (a radio group, nothing selected) and Shared by (a checkbox per person, all ticked). Posts
// POST /api/trips/[id]/expenses with amount as the typed string. A 400 shows the approved copy for
// its code next to its field (messageForCode) and keeps the typed values. A 400 without a field
// (person_not_on_trip, or any unknown code) shows its copy above the buttons. Any other failure shows
// the save failure copy. Save is disabled while the request is in flight, and a ref blocks a second
// submit before the disabled state renders. A 401 sends the user to the login page (F1.R9).

import { useId, useRef, useState, type FormEvent } from "react";
import {
  AMOUNT_LABEL,
  CANCEL_BUTTON,
  DESCRIPTION_LABEL,
  PAID_BY_LABEL,
  SAVE_EXPENSE_BUTTON,
  SAVE_EXPENSE_FAILED_MESSAGE,
  SAVING_BUTTON,
  SHARED_BY_LABEL,
  messageForCode,
  type ExpenseMessageField,
} from "@/domain/expense-messages";
import { addFormDefaults } from "@/domain/expense-view";

export type PersonOption = { id: string; name: string };

// The expense as the POST response returns it (F4.R8: no shares).
export type SavedExpense = {
  id: string;
  description: string;
  amountCents: number;
  payerName: string;
  addedAt: string;
};

type FieldErrors = Partial<Record<ExpenseMessageField, string>>;

type SaveOutcome =
  | { status: "saved"; expense: SavedExpense }
  | { status: "login" }
  | { status: "field"; field: ExpenseMessageField; message: string }
  | { status: "message"; message: string };

function isSavedExpense(value: unknown): value is SavedExpense {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<keyof SavedExpense, unknown>>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.description === "string" &&
    typeof candidate.amountCents === "number" &&
    Number.isSafeInteger(candidate.amountCents) &&
    typeof candidate.payerName === "string" &&
    typeof candidate.addedAt === "string"
  );
}

// Reads the error code from a failed response body. Returns no code when the body is not the usual shape.
async function readErrorCode(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { code?: unknown } };
    return typeof body.error?.code === "string" ? body.error.code : "";
  } catch {
    return "";
  }
}

async function sendExpense(
  tripId: string,
  body: { description: string; amount: string; payerId: string | null; participantIds: string[] },
): Promise<SaveOutcome> {
  let response: Response;
  try {
    response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/expenses`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { status: "message", message: SAVE_EXPENSE_FAILED_MESSAGE };
  }
  if (response.status === 401) {
    return { status: "login" };
  }
  if (response.status === 201) {
    try {
      const parsed = (await response.json()) as { expense?: unknown };
      if (isSavedExpense(parsed.expense)) {
        return { status: "saved", expense: parsed.expense };
      }
    } catch {
      // Falls through to the failed message below.
    }
    return { status: "message", message: SAVE_EXPENSE_FAILED_MESSAGE };
  }
  if (response.status === 400) {
    const mapped = messageForCode(await readErrorCode(response));
    if (mapped.field !== undefined) {
      return { status: "field", field: mapped.field, message: mapped.message };
    }
    return { status: "message", message: mapped.message };
  }
  return { status: "message", message: SAVE_EXPENSE_FAILED_MESSAGE };
}

function redirectToLogin(tripId: string): void {
  window.location.assign(`/login?next=/trips/${encodeURIComponent(tripId)}`);
}

export function AddExpenseForm({
  tripId,
  people,
  onSaved,
  onCancel,
}: {
  tripId: string;
  people: readonly PersonOption[];
  onSaved: (expense: SavedExpense) => void;
  onCancel: () => void;
}) {
  const uid = useId();
  const descriptionId = `${uid}-description`;
  const amountId = `${uid}-amount`;
  const payerGroupName = `${uid}-payer`;
  const payerErrorId = `${uid}-payer-error`;
  const participantsErrorId = `${uid}-participants-error`;
  const descriptionErrorId = `${uid}-description-error`;
  const amountErrorId = `${uid}-amount-error`;

  const [defaults] = useState(() => addFormDefaults(people));
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payerId, setPayerId] = useState<string | null>(defaults.payerId);
  const [participantIds, setParticipantIds] = useState<string[]>(defaults.participantIds);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  function toggleParticipant(personId: string) {
    setParticipantIds((current) =>
      current.includes(personId)
        ? current.filter((id) => id !== personId)
        : [...current, personId],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) {
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setFieldErrors({});
    setFormMessage(null);

    // Participants in the order the trip lists them. The typed amount is sent as it is typed.
    const outcome = await sendExpense(tripId, {
      description,
      amount,
      payerId,
      participantIds: people.filter((p) => participantIds.includes(p.id)).map((p) => p.id),
    });
    savingRef.current = false;
    setSaving(false);

    if (outcome.status === "saved") {
      onSaved(outcome.expense);
      return;
    }
    if (outcome.status === "login") {
      redirectToLogin(tripId);
      return;
    }
    if (outcome.status === "field") {
      // The typed values stay, so the user can correct the field.
      setFieldErrors({ [outcome.field]: outcome.message });
      return;
    }
    setFormMessage(outcome.message);
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate>
      <div>
        <label htmlFor={descriptionId}>{DESCRIPTION_LABEL}</label>{" "}
        <input
          id={descriptionId}
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          aria-invalid={fieldErrors.description !== undefined}
          aria-describedby={fieldErrors.description !== undefined ? descriptionErrorId : undefined}
          autoComplete="off"
        />
        {fieldErrors.description !== undefined ? (
          <p id={descriptionErrorId} role="alert">
            {fieldErrors.description}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor={amountId}>{AMOUNT_LABEL}</label>{" "}
        <input
          id={amountId}
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          aria-invalid={fieldErrors.amount !== undefined}
          aria-describedby={fieldErrors.amount !== undefined ? amountErrorId : undefined}
          autoComplete="off"
        />
        {fieldErrors.amount !== undefined ? (
          <p id={amountErrorId} role="alert">
            {fieldErrors.amount}
          </p>
        ) : null}
      </div>

      <fieldset aria-describedby={fieldErrors.payerId !== undefined ? payerErrorId : undefined}>
        <legend>{PAID_BY_LABEL}</legend>
        {people.map((person) => (
          <div key={person.id}>
            <label>
              <input
                type="radio"
                name={payerGroupName}
                value={person.id}
                checked={payerId === person.id}
                onChange={() => setPayerId(person.id)}
              />{" "}
              {person.name}
            </label>
          </div>
        ))}
        {fieldErrors.payerId !== undefined ? (
          <p id={payerErrorId} role="alert">
            {fieldErrors.payerId}
          </p>
        ) : null}
      </fieldset>

      <fieldset aria-describedby={fieldErrors.participantIds !== undefined ? participantsErrorId : undefined}>
        <legend>{SHARED_BY_LABEL}</legend>
        {people.map((person) => (
          <div key={person.id}>
            <label>
              <input
                type="checkbox"
                value={person.id}
                checked={participantIds.includes(person.id)}
                onChange={() => toggleParticipant(person.id)}
              />{" "}
              {person.name}
            </label>
          </div>
        ))}
        {fieldErrors.participantIds !== undefined ? (
          <p id={participantsErrorId} role="alert">
            {fieldErrors.participantIds}
          </p>
        ) : null}
      </fieldset>

      {formMessage !== null ? (
        <p role="alert">
          {formMessage}
        </p>
      ) : null}

      <div>
        <button type="submit" disabled={saving}>
          {saving ? SAVING_BUTTON : SAVE_EXPENSE_BUTTON}
        </button>{" "}
        <button type="button" onClick={onCancel}>
          {CANCEL_BUTTON}
        </button>
      </div>
    </form>
  );
}
