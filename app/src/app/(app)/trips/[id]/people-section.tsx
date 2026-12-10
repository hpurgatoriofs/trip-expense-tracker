"use client";

// People section on the trip page (F3.AC7, F3.AC8, F3.AC9, F3.AC10, F3.AC14, F3.AC15, F3.AC16).
// Fetches GET /api/trips/<id>/people and shows the state chosen by peopleSectionState(). Add posts a
// name and shows the approved field errors next to the field. Remove opens the native dialog; only a
// confirmed choice sends DELETE. A 409 shows the refused message above the list and the person stays.
// A 404 on remove shows no message and refreshes the list. There is no name-edit action (F3.AC14).
// A 401 sends the user to the login page with the trip as the return target (F1.R9).

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { RemovePersonDialog } from "./remove-person-dialog";
import {
  ADD_PERSON_BUTTON,
  ADD_PERSON_FAILED_MESSAGE,
  ADDING_BUTTON,
  PEOPLE_EMPTY_MESSAGE,
  PEOPLE_FAILED_MESSAGE,
  PEOPLE_HEADING,
  PEOPLE_LOADING_MESSAGE,
  PERSON_NAME_BLANK_MESSAGE,
  PERSON_NAME_LABEL,
  PERSON_NAME_TOO_LONG_MESSAGE,
  REMOVE_FAILED_MESSAGE,
  REMOVE_REFUSED_MESSAGE,
  TRY_AGAIN_BUTTON,
  nameTakenMessage,
} from "@/domain/people-messages";
import {
  peopleSectionState,
  removeDialogChoice,
  type RemoveDialogChoice,
} from "@/domain/people-view";

export type PersonRow = { id: string; name: string; addedAt: string };

// Assignable to PeopleListRequest, with the people typed as rows.
type ListState = "loading" | "failed" | { status: "loaded"; people: PersonRow[] };

const NAME_INPUT_ID = "person-name";
const NAME_ERROR_ID = "person-name-error";

function isPersonRow(value: unknown): value is PersonRow {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<keyof PersonRow, unknown>>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.addedAt === "string"
  );
}

function redirectToLogin(tripId: string): void {
  window.location.assign(`/login?next=/trips/${encodeURIComponent(tripId)}`);
}

// Reads the error code from a failed response body. Returns no code when the body is not the usual shape.
async function readError(response: Response): Promise<{ code?: string; existingName?: string }> {
  try {
    const body = (await response.json()) as { error?: { code?: unknown; existingName?: unknown } };
    const code = typeof body.error?.code === "string" ? body.error.code : undefined;
    const existingName =
      typeof body.error?.existingName === "string" ? body.error.existingName : undefined;
    return { code, existingName };
  } catch {
    return {};
  }
}

async function fetchPeople(tripId: string): Promise<ListState | "login"> {
  let response: Response;
  try {
    response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/people`, { cache: "no-store" });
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
    const body = (await response.json()) as { people?: unknown };
    if (!Array.isArray(body.people) || !body.people.every(isPersonRow)) {
      return "failed";
    }
    return { status: "loaded", people: body.people };
  } catch {
    return "failed";
  }
}

type AddOutcome =
  | { status: "added"; person: PersonRow }
  | { status: "login" }
  | { status: "failed"; message: string };

async function sendAdd(tripId: string, name: string): Promise<AddOutcome> {
  let response: Response;
  try {
    response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/people`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
  } catch {
    return { status: "failed", message: ADD_PERSON_FAILED_MESSAGE };
  }
  if (response.status === 401) {
    return { status: "login" };
  }
  if (response.status === 201) {
    try {
      const body = (await response.json()) as { person?: unknown };
      if (isPersonRow(body.person)) {
        return { status: "added", person: body.person };
      }
    } catch {
      // Falls through to the failed message below.
    }
    return { status: "failed", message: ADD_PERSON_FAILED_MESSAGE };
  }
  if (response.status === 400) {
    const { code } = await readError(response);
    if (code === "blank_name") return { status: "failed", message: PERSON_NAME_BLANK_MESSAGE };
    if (code === "name_too_long") return { status: "failed", message: PERSON_NAME_TOO_LONG_MESSAGE };
    return { status: "failed", message: ADD_PERSON_FAILED_MESSAGE };
  }
  if (response.status === 409) {
    // The stored name, not the typed one (F3.R4, F3.AC5).
    const { existingName } = await readError(response);
    if (existingName !== undefined) {
      return { status: "failed", message: nameTakenMessage(existingName) };
    }
  }
  return { status: "failed", message: ADD_PERSON_FAILED_MESSAGE };
}

type RemoveOutcome = "removed" | "gone" | "in_use" | "failed" | "login";

async function sendRemove(tripId: string, personId: string): Promise<RemoveOutcome> {
  let response: Response;
  try {
    response = await fetch(
      `/api/trips/${encodeURIComponent(tripId)}/people/${encodeURIComponent(personId)}`,
      { method: "DELETE" },
    );
  } catch {
    return "failed";
  }
  if (response.status === 401) return "login";
  if (response.ok) return "removed";
  if (response.status === 404) return "gone";
  if (response.status === 409) return "in_use";
  return "failed";
}

export function PeopleSection({ tripId, onChanged }: { tripId: string; onChanged?: () => void }) {
  const [request, setRequest] = useState<ListState>("loading");

  // Add form
  const [nameDraft, setNameDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const addingRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Remove
  const [removeTarget, setRemoveTarget] = useState<PersonRow | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [refusedMessage, setRefusedMessage] = useState<string | null>(null);
  const removingRef = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The Remove button that opened the dialog. Null when the row is gone, so focus goes to the heading.
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setRequest("loading");
    const outcome = await fetchPeople(tripId);
    if (outcome === "login") {
      redirectToLogin(tripId);
      return;
    }
    setRequest(outcome);
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load]);

  const state = peopleSectionState(request);
  const people = typeof request === "object" ? request.people : [];

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (addingRef.current) {
      return;
    }
    addingRef.current = true;
    setAdding(true);
    setAddError(null);

    const outcome = await sendAdd(tripId, nameDraft);
    addingRef.current = false;
    setAdding(false);

    if (outcome.status === "login") {
      redirectToLogin(tripId);
      return;
    }
    if (outcome.status === "added") {
      const added = outcome.person;
      setNameDraft("");
      setRequest((previous) =>
        typeof previous === "object"
          ? { status: "loaded", people: [...previous.people, added] }
          : previous,
      );
      onChanged?.();
    } else {
      // The typed name is kept so the user can correct it.
      setAddError(outcome.message);
    }
    nameInputRef.current?.focus();
  }

  function openRemove(person: PersonRow, button: HTMLButtonElement) {
    returnFocusRef.current = button;
    setRemoveTarget(person);
    setRemoveError(null);
    setRefusedMessage(null);
    dialogRef.current?.showModal();
  }

  function handleClosed() {
    setRemoveTarget(null);
    setRemoveError(null);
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

  async function handleChoose(choice: RemoveDialogChoice) {
    if (!removeDialogChoice(choice).callRemove) {
      closeDialog();
      return;
    }
    const target = removeTarget;
    if (target === null || removingRef.current) {
      return;
    }
    removingRef.current = true;
    setRemoving(true);
    setRemoveError(null);

    const outcome = await sendRemove(tripId, target.id);
    removingRef.current = false;
    setRemoving(false);

    if (outcome === "login") {
      redirectToLogin(tripId);
      return;
    }
    if (outcome === "failed") {
      // The dialog stays open so the user can try again or cancel.
      setRemoveError(REMOVE_FAILED_MESSAGE);
      return;
    }
    if (outcome === "removed") {
      returnFocusRef.current = null;
      setRequest((previous) =>
        typeof previous === "object"
          ? { status: "loaded", people: previous.people.filter((person) => person.id !== target.id) }
          : previous,
      );
      closeDialog();
      onChanged?.();
      return;
    }
    if (outcome === "gone") {
      // Already removed in another tab: no message, and the list is refreshed (F3.AC16).
      returnFocusRef.current = null;
      closeDialog();
      void load();
      onChanged?.();
      return;
    }
    // in_use: the person stays and the refusal is shown above the list (F3.R9, F3.AC10).
    setRefusedMessage(REMOVE_REFUSED_MESSAGE);
    closeDialog();
  }

  return (
    <section aria-labelledby="people-heading">
      <h2 id="people-heading" ref={headingRef} tabIndex={-1}>
        {PEOPLE_HEADING}
      </h2>

      {refusedMessage !== null ? <p role="alert">{refusedMessage}</p> : null}

      {state === "loading" ? <p role="status">{PEOPLE_LOADING_MESSAGE}</p> : null}

      {state === "failed" ? (
        <div>
          <p role="alert">{PEOPLE_FAILED_MESSAGE}</p>
          <button type="button" onClick={() => void load()}>
            {TRY_AGAIN_BUTTON}
          </button>
        </div>
      ) : null}

      {state === "empty" ? <p>{PEOPLE_EMPTY_MESSAGE}</p> : null}

      {state === "loaded" ? (
        <ul>
          {people.map((person) => (
            <li key={person.id}>
              {person.name}{" "}
              <button
                type="button"
                aria-label={`Remove ${person.name}`}
                onClick={(event) => openRemove(person, event.currentTarget)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {state === "empty" || state === "loaded" ? (
        <form onSubmit={(event) => void handleAdd(event)}>
          <label htmlFor={NAME_INPUT_ID}>{PERSON_NAME_LABEL}</label>{" "}
          <input
            id={NAME_INPUT_ID}
            ref={nameInputRef}
            type="text"
            value={nameDraft}
            onChange={(event) => setNameDraft(event.target.value)}
            aria-invalid={addError !== null}
            aria-describedby={addError !== null ? NAME_ERROR_ID : undefined}
          />{" "}
          <button type="submit" disabled={adding}>
            {adding ? ADDING_BUTTON : ADD_PERSON_BUTTON}
          </button>
          {addError !== null ? (
            <p id={NAME_ERROR_ID} role="alert">
              {addError}
            </p>
          ) : null}
        </form>
      ) : null}

      <RemovePersonDialog
        dialogRef={dialogRef}
        personName={removeTarget?.name ?? ""}
        removing={removing}
        errorMessage={removeError}
        onChoose={(choice) => void handleChoose(choice)}
        onClosed={handleClosed}
      />
    </section>
  );
}
