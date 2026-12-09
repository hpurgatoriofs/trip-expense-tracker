// List-expenses use case (F4.AC1, F4.AC15, F4.AC21, F4.AC27). Pure orchestration: session, stores,
// clock and logger arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import { sortNewestFirst } from "../domain/expense-view";
import type { ExpenseRecord, ExpenseStore } from "../ports/expense-store";
import type { Logger } from "../ports/logger";
import type { PersonStore } from "../ports/person-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type ListExpensesDeps = {
  session: SessionStore;
  expenses: ExpenseStore;
  people: PersonStore;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

export type ListExpensesInput = { tripId: string };

/** One expense as the trip page shows it. Shares are not returned. */
export type ExpenseListItem = {
  id: string;
  description: string;
  amountCents: number;
  payerId: string;
  payerName: string;
  /** ISO 8601 instant in UTC. */
  addedAt: string;
};

export type ListExpensesResult =
  | { ok: true; expenses: ExpenseListItem[] }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "internal" };

/**
 * Returns the trip's expenses, newest first (F4.R7 tie-break by position), each with the payer's
 * name. The owner comes from the session only. A refused session returns not_logged_in and makes no
 * store call. A missing or another user's trip returns not_found with no expenses. A failed store
 * read returns internal with no expenses; the log line carries the ids and the error name only.
 */
export async function listExpenses(deps: ListExpensesDeps, input: ListExpensesInput): Promise<ListExpensesResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  let found: ExpenseRecord[] | null;
  let payerNames: Map<string, string>;
  try {
    found = await deps.expenses.listByTrip(auth.userId, input.tripId);
    if (found === null) {
      return { ok: false, error: "not_found" };
    }
    const people = await deps.people.listByTrip(auth.userId, input.tripId);
    payerNames = new Map((people ?? []).map((person) => [person.id, person.name]));
  } catch (error) {
    // Logs the ids and the error name only: never a description or an amount.
    deps.logger.error(
      {
        tripId: input.tripId,
        ownerId: auth.userId,
        errorName: error instanceof Error ? error.name : "unknown",
      },
      "expense list failed",
    );
    return { ok: false, error: "internal" };
  }

  const rows = found.map((expense) => ({
    position: expense.position,
    createdAt: expense.createdAt.toISOString(),
    item: {
      id: expense.id,
      description: expense.description,
      amountCents: expense.amountCents,
      payerId: expense.payerId,
      payerName: payerNames.get(expense.payerId) ?? "",
      addedAt: expense.createdAt.toISOString(),
    } satisfies ExpenseListItem,
  }));

  return { ok: true, expenses: sortNewestFirst(rows).map((row) => row.item) };
}
