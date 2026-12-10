"use client";

// Expenses section on the trip page (F4.AC15, F4.AC16, F4.AC17, F4.AC27). Fetches the expenses and
// the people of the trip, and shows the state chosen by expenseSectionState(). The people are needed
// only to decide whether Add expense is offered (canAddExpense, F4.R15). Rows are newest first.
// Delete opens the native dialog; only a confirmed choice sends DELETE. A 404 on delete closes the
// dialog and refreshes the list with no message. A failed delete keeps the row and shows the failure
// copy. A 401 sends the user to the login page with the trip as the return target (F1.R9).
// Add expense opens the form (add-expense-form.tsx). A saved expense is prepended to the list and the
// form closes. The form is offered only when canAddExpense is true (F4.R15).

import { useCallback, useEffect, useRef, useState } from "react";
import { AddExpenseForm, type PersonOption, type SavedExpense } from "./add-expense-form";
import { DeleteExpenseDialog } from "./delete-expense-dialog";
import {
  ADD_EXPENSE_BUTTON,
  DELETE_EXPENSE_FAILED_MESSAGE,
  DELETE_ROW_BUTTON,
  EXPENSES_EMPTY_MESSAGE,
  EXPENSES_EMPTY_NO_PEOPLE_MESSAGE,
  EXPENSES_FAILED_MESSAGE,
  EXPENSES_HEADING,
  EXPENSES_LOADING_MESSAGE,
  TRY_AGAIN_BUTTON,
  deleteButtonLabel,
} from "@/domain/expense-messages";
import {
  canAddExpense,
  deleteDialogChoice,
  expenseSectionState,
  sortNewestFirst,
  type ExpenseDeleteChoice,
  type ExpenseForView,
  type ExpenseSectionRequest,
} from "@/domain/expense-view";
import { formatCents } from "@/domain/money";
import { formatTripDate } from "@/domain/trip-view";

// One expense row as the list API returns it. Shares are not returned (F4.R8).
export type ExpenseRow = ExpenseForView & {
  id: string;
  description: string;
  amountCents: number;
  payerName: string;
  addedAt: string;
};

type ListState = ExpenseSectionRequest<ExpenseRow>;

function isExpenseItem(value: unknown): value is Omit<ExpenseRow, "createdAt" | "position"> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<string, unknown>>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.description === "string" &&
    typeof candidate.amountCents === "number" &&
    Number.isSafeInteger(candidate.amountCents) &&
    typeof candidate.payerName === "string" &&
    typeof candidate.addedAt === "string"
  );
}

function isPersonOption(value: unknown): value is PersonOption {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<string, unknown>>;
  return typeof candidate.id === "string" && typeof candidate.name === "string";
}

function redirectToLogin(tripId: string): void {
  window.location.assign(`/login?next=/trips/${encodeURIComponent(tripId)}`);
}

type JsonResult = { kind: "ok"; body: unknown } | { kind: "login" } | { kind: "failed" };

async function getJson(url: string): Promise<JsonResult> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store" });
  } catch {
    return { kind: "failed" };
  }
  if (response.status === 401) {
    return { kind: "login" };
  }
  if (!response.ok) {
    return { kind: "failed" };
  }
  try {
    return { kind: "ok", body: await response.json() };
  } catch {
    return { kind: "failed" };
  }
}

type LoadOutcome = { request: ListState; people: PersonOption[] };

// Fetches the expenses and the people. Any failure, including the people, shows the failed state,
// because the section cannot decide whether Add expense is offered without the people.
async function fetchSection(tripId: string): Promise<LoadOutcome | "login"> {
  const base = `/api/trips/${encodeURIComponent(tripId)}`;
  const [expenseResult, peopleResult] = await Promise.all([
    getJson(`${base}/expenses`),
    getJson(`${base}/people`),
  ]);
  if (expenseResult.kind === "login" || peopleResult.kind === "login") {
    return "login";
  }
  const failed: LoadOutcome = { request: "failed", people: [] };
  if (expenseResult.kind === "failed" || peopleResult.kind === "failed") {
    return failed;
  }

  const expenseBody = expenseResult.body as { expenses?: unknown };
  const peopleBody = peopleResult.body as { people?: unknown };
  if (
    !Array.isArray(expenseBody.expenses) ||
    !expenseBody.expenses.every(isExpenseItem) ||
    !Array.isArray(peopleBody.people) ||
    !peopleBody.people.every(isPersonOption)
  ) {
    return failed;
  }

  // The API already returns newest first. The position follows that order, so expenses added at the
  // same time keep the server's order when sortNewestFirst runs (F4.R7).
  const total = expenseBody.expenses.length;
  const expenses: ExpenseRow[] = expenseBody.expenses.map((item, index) => ({
    ...item,
    createdAt: item.addedAt,
    position: total - index,
  }));
  return {
    request: { status: "loaded", expenses, peopleCount: peopleBody.people.length },
    people: peopleBody.people,
  };
}

type DeleteOutcome = "deleted" | "gone" | "failed" | "login";

async function sendDelete(tripId: string, expenseId: string): Promise<DeleteOutcome> {
  let response: Response;
  try {
    response = await fetch(
      `/api/trips/${encodeURIComponent(tripId)}/expenses/${encodeURIComponent(expenseId)}`,
      { method: "DELETE" },
    );
  } catch {
    return "failed";
  }
  if (response.status === 401) return "login";
  if (response.ok) return "deleted";
  // Already deleted in another tab: no message, and the list is refreshed (F4 edge case).
  if (response.status === 404) return "gone";
  return "failed";
}

export function ExpensesSection({ tripId, onChanged }: { tripId: string; onChanged?: () => void }) {
  const [request, setRequest] = useState<ListState>("loading");
  const [people, setPeople] = useState<PersonOption[]>([]);
  const [formOpen, setFormOpen] = useState(false);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deletingRef = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The Delete button that opened the dialog. Null when the row is gone, so focus goes to the heading.
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setRequest("loading");
    const outcome = await fetchSection(tripId);
    if (outcome === "login") {
      redirectToLogin(tripId);
      return;
    }
    setRequest(outcome.request);
    setPeople(outcome.people);
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load]);

  const state = expenseSectionState(request);
  const loaded = typeof request === "object" ? request : null;
  const expenses = loaded !== null ? sortNewestFirst(loaded.expenses) : [];
  const showAdd = loaded !== null && canAddExpense(loaded.peopleCount);
  // The time zone of the user's browser, for display only (F4.R8).
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  // The saved expense goes to the top of the list (F4.R7). Its position is one above every row, so
  // it stays first when two expenses share an added time.
  function handleSaved(saved: SavedExpense) {
    setRequest((previous) => {
      if (typeof previous !== "object") {
        return previous;
      }
      const top = previous.expenses.reduce((max, expense) => Math.max(max, expense.position), 0) + 1;
      const row: ExpenseRow = {
        id: saved.id,
        description: saved.description,
        amountCents: saved.amountCents,
        payerName: saved.payerName,
        addedAt: saved.addedAt,
        createdAt: saved.addedAt,
        position: top,
      };
      return {
        status: "loaded",
        expenses: [row, ...previous.expenses],
        peopleCount: previous.peopleCount,
      };
    });
    setFormOpen(false);
    headingRef.current?.focus();
    onChanged?.();
  }

  function closeForm() {
    setFormOpen(false);
    headingRef.current?.focus();
  }

  function openDelete(expense: ExpenseRow, button: HTMLButtonElement) {
    returnFocusRef.current = button;
    setDeleteTarget(expense);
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

  async function handleChoose(choice: ExpenseDeleteChoice) {
    if (!deleteDialogChoice(choice).callDelete) {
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
      // The row stays and the dialog stays open so the user can try again or cancel.
      setDeleteError(DELETE_EXPENSE_FAILED_MESSAGE);
      return;
    }
    if (outcome === "deleted") {
      returnFocusRef.current = null;
      setRequest((previous) =>
        typeof previous === "object"
          ? {
              status: "loaded",
              expenses: previous.expenses.filter((expense) => expense.id !== target.id),
              peopleCount: previous.peopleCount,
            }
          : previous,
      );
      closeDialog();
      onChanged?.();
      return;
    }
    // gone: the row was deleted elsewhere. Close, and refresh the list with no message.
    returnFocusRef.current = null;
    closeDialog();
    void load();
    onChanged?.();
  }

  return (
    <section aria-labelledby="expenses-heading">
      <h2 id="expenses-heading" ref={headingRef} tabIndex={-1}>
        {EXPENSES_HEADING}
      </h2>

      {state === "loading" ? <p role="status">{EXPENSES_LOADING_MESSAGE}</p> : null}

      {state === "failed" ? (
        <div>
          <p role="alert">{EXPENSES_FAILED_MESSAGE}</p>
          <button type="button" onClick={() => void load()}>
            {TRY_AGAIN_BUTTON}
          </button>
        </div>
      ) : null}

      {state === "empty_no_people" ? <p>{EXPENSES_EMPTY_NO_PEOPLE_MESSAGE}</p> : null}

      {state === "empty" ? <p>{EXPENSES_EMPTY_MESSAGE}</p> : null}

      {state === "loaded" ? (
        <ul>
          {expenses.map((expense) => (
            <li key={expense.id}>
              <span>{expense.description}</span>{" "}
              <span>{formatCents(expense.amountCents)}</span>{" "}
              <span>Paid by {expense.payerName}</span>{" "}
              <time dateTime={expense.addedAt}>{formatTripDate(expense.addedAt, timeZone)}</time>{" "}
              <button
                type="button"
                aria-label={deleteButtonLabel(expense.description, formatCents(expense.amountCents))}
                onClick={(event) => openDelete(expense, event.currentTarget)}
              >
                {DELETE_ROW_BUTTON}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {formOpen && loaded !== null ? (
        <AddExpenseForm
          tripId={tripId}
          people={people}
          onSaved={handleSaved}
          onCancel={closeForm}
        />
      ) : null}

      {showAdd && !formOpen ? (
        <button type="button" onClick={() => setFormOpen(true)}>
          {ADD_EXPENSE_BUTTON}
        </button>
      ) : null}

      <DeleteExpenseDialog
        dialogRef={dialogRef}
        description={deleteTarget?.description ?? ""}
        deleting={deleting}
        errorMessage={deleteError}
        onChoose={(choice) => void handleChoose(choice)}
        onClosed={handleClosed}
      />
    </section>
  );
}
