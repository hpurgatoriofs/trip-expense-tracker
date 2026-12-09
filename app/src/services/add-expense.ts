// Add-expense use case (F4.AC1 to F4.AC11, F4.AC14, F4.AC18, F4.AC21, F4.AC24). Pure orchestration:
// session, stores, clock, id generator and logger arrive as arguments. No imports from db/, next/,
// iron-session or @node-rs/argon2.

import { sortOldestFirst } from "../domain/people-view";
import type { ExpenseDescriptionErrorCode } from "../domain/expense-description";
import { validateExpenseDescription } from "../domain/expense-description";
import { splitEqually } from "../domain/split";
import { type AmountErrorCode, parseAmountToCents } from "../domain/money";
import type { AddExpenseResult as AddExpenseStoreResult, ExpenseRecord, ExpenseStore } from "../ports/expense-store";
import type { Logger } from "../ports/logger";
import type { PersonRecord, PersonStore } from "../ports/person-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type AddExpenseDeps = {
  session: SessionStore;
  expenses: ExpenseStore;
  people: PersonStore;
  /** Returns a new unique expense id. */
  newId: () => string;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

/** The request fields as they arrive from the body. Each is checked here before use. */
export type AddExpenseInput = {
  tripId: string;
  description: unknown;
  amount: unknown;
  payerId: unknown;
  participantIds: unknown;
};

export type AddExpenseErrorCode =
  | "not_logged_in"
  | "not_found"
  | "payer_required"
  | "participants_required"
  | "person_not_on_trip"
  | "internal"
  | ExpenseDescriptionErrorCode
  | AmountErrorCode;

export type AddExpenseResult =
  | { ok: true; expense: ExpenseRecord; payerName: string }
  | { ok: false; error: AddExpenseErrorCode };

/**
 * Adds an expense as the last on one trip the logged-in user owns. The owner comes from the session
 * only. Checks run in this order and the first failure returns before any write: session, description,
 * amount, payer, participants (duplicates removed), trip and people lookup, membership of the payer and
 * every participant. Shares are split equally between the participants in trip order, so the oldest
 * participants take the leftover cents. A payer need not be a participant. A missing or another user's
 * trip returns not_found. A throw from either store returns internal. The description and the amount
 * are never logged; the log line carries the ids only. A success also returns the payer's name, taken
 * from the trip's people list that was already read, so the route needs no second lookup.
 */
export async function addExpense(deps: AddExpenseDeps, input: AddExpenseInput): Promise<AddExpenseResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  const description = validateExpenseDescription(input.description);
  if (!description.ok) {
    return { ok: false, error: description.code };
  }

  const amount = parseAmountToCents(input.amount);
  if (!amount.ok) {
    return { ok: false, error: amount.code };
  }

  const payerId = input.payerId;
  if (typeof payerId !== "string" || payerId === "") {
    return { ok: false, error: "payer_required" };
  }

  if (!Array.isArray(input.participantIds) || !input.participantIds.every((id) => typeof id === "string")) {
    return { ok: false, error: "participants_required" };
  }
  const requestedIds = new Set<string>(input.participantIds as string[]);
  if (requestedIds.size === 0) {
    return { ok: false, error: "participants_required" };
  }

  let found: PersonRecord[] | null;
  try {
    found = await deps.people.listByTrip(auth.userId, input.tripId);
  } catch (error) {
    // Logs the ids and the error name only.
    deps.logger.error(
      {
        tripId: input.tripId,
        ownerId: auth.userId,
        errorName: error instanceof Error ? error.name : "unknown",
      },
      "expense add failed",
    );
    return { ok: false, error: "internal" };
  }

  if (found === null) {
    return { ok: false, error: "not_found" };
  }

  const onTrip = new Set(found.map((person) => person.id));
  const everyoneOnTrip = onTrip.has(payerId) && [...requestedIds].every((id) => onTrip.has(id));
  if (!everyoneOnTrip) {
    return { ok: false, error: "person_not_on_trip" };
  }
  // The payer is on the trip (checked above), so the name comes from the people already read.
  const payerName = found.find((person) => person.id === payerId)?.name ?? "";

  // Participants in trip order (oldest first), so the leftover cents go to the earliest-added.
  const participantIds = sortOldestFirst(found)
    .filter((person) => requestedIds.has(person.id))
    .map((person) => person.id);

  const shares = splitEqually(amount.cents, participantIds);

  let result: AddExpenseStoreResult;
  try {
    result = await deps.expenses.add(auth.userId, input.tripId, {
      id: deps.newId(),
      description: description.description,
      amountCents: amount.cents,
      payerId,
      createdAt: deps.now(),
      participants: shares,
    });
  } catch (error) {
    // Logs the ids and the error name only: never the description or the amount.
    deps.logger.error(
      {
        tripId: input.tripId,
        ownerId: auth.userId,
        errorName: error instanceof Error ? error.name : "unknown",
      },
      "expense add failed",
    );
    return { ok: false, error: "internal" };
  }

  if (!result.ok) {
    if (result.reason === "trip_not_found") {
      return { ok: false, error: "not_found" };
    }
    return { ok: false, error: "person_not_on_trip" };
  }

  deps.logger.info(
    { tripId: input.tripId, expenseId: result.expense.id, ownerId: auth.userId },
    "expense added",
  );
  return { ok: true, expense: result.expense, payerName };
}
