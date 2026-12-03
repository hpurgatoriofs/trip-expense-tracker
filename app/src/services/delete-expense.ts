// Delete-expense use case (F4.AC17, F4.AC21). Pure orchestration: session, store, clock and logger
// arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import type { ExpenseStore } from "../ports/expense-store";
import type { Logger } from "../ports/logger";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type DeleteExpenseDeps = {
  session: SessionStore;
  expenses: ExpenseStore;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

export type DeleteExpenseInput = { tripId: string; expenseId: string };

export type DeleteExpenseResult =
  | { ok: true }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" };

/**
 * Deletes one expense on a trip the logged-in user owns, with its share rows (the store does the
 * cascade). An expense on another user's trip, a missing expense and an already-deleted expense all
 * return not_found and remove nothing (F4.AC17, F4.AC21). A refused session returns not_logged_in
 * and makes no store call.
 */
export async function deleteExpense(deps: DeleteExpenseDeps, input: DeleteExpenseInput): Promise<DeleteExpenseResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  const result = await deps.expenses.deleteForOwner(auth.userId, input.tripId, input.expenseId);
  if (!result.ok) {
    return { ok: false, error: "not_found" };
  }

  // Logs the ids only.
  deps.logger.info(
    { tripId: input.tripId, expenseId: input.expenseId, ownerId: auth.userId },
    "expense deleted",
  );
  return { ok: true };
}
