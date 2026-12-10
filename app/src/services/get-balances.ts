// Get-balances use case (F5.AC1, F5.AC5 to F5.AC11). Pure orchestration: session, stores, clock and
// logger arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import { computeBalances, type BalanceExpense, type BalancePayment } from "../domain/balances";
import { sortOldestFirst } from "../domain/people-view";
import type { ExpenseStore } from "../ports/expense-store";
import type { Logger } from "../ports/logger";
import type { PaymentReader } from "../ports/payment-reader";
import type { PersonStore } from "../ports/person-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type GetBalancesDeps = {
  session: SessionStore;
  people: PersonStore;
  expenses: ExpenseStore;
  payments: PaymentReader;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

export type GetBalancesInput = { tripId: string };

/** One row of the Balances section. balanceCents is positive when the person is owed money. */
export type BalanceListItem = {
  id: string;
  name: string;
  balanceCents: number;
};

export type GetBalancesResult =
  | { ok: true; balances: BalanceListItem[] }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "internal" };

/**
 * Returns each person on one trip the logged-in user owns, with their balance, oldest first (F5.AC7).
 * The owner comes from the session only. A refused session returns not_logged_in and makes no store
 * call. A missing or another user's trip returns not_found with no balances (F5.AC11). The balances
 * are built from the stored expense shares and the payments from the payment reader (F5.R1, F5.R12).
 * A trip with no people returns an empty list (F5.AC10). A failed store read, or a failed calculation,
 * returns internal with no balances, never zeros. The log line carries the trip id and the error
 * name only: never a name or an amount.
 */
export async function getBalances(deps: GetBalancesDeps, input: GetBalancesInput): Promise<GetBalancesResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  try {
    const foundPeople = await deps.people.listByTrip(auth.userId, input.tripId);
    if (foundPeople === null) {
      return { ok: false, error: "not_found" };
    }

    const [foundExpenses, foundPayments] = await Promise.all([
      deps.expenses.listByTrip(auth.userId, input.tripId),
      deps.payments.listByTrip(auth.userId, input.tripId),
    ]);
    if (foundExpenses === null || foundPayments === null) {
      return { ok: false, error: "not_found" };
    }

    const people = sortOldestFirst(foundPeople);

    // The stored shares are used as they are (F4.R5); nothing is recalculated here.
    const expenses: BalanceExpense[] = foundExpenses.map((expense) => ({
      amountCents: expense.amountCents,
      payerId: expense.payerId,
      participants: expense.participants.map((participant) => ({
        personId: participant.personId,
        shareCents: participant.shareCents,
      })),
    }));

    const payments: BalancePayment[] = foundPayments.map((payment) => ({
      payerId: payment.payerId,
      payeeId: payment.payeeId,
      amountCents: payment.amountCents,
    }));

    const computed = computeBalances({
      people: people.map((person) => ({ id: person.id })),
      expenses,
      payments,
    });

    const namesById = new Map(people.map((person) => [person.id, person.name]));
    const balances: BalanceListItem[] = computed.map((row) => ({
      id: row.id,
      name: namesById.get(row.id) ?? "",
      balanceCents: row.balanceCents,
    }));

    return { ok: true, balances };
  } catch (error) {
    // Logs the trip id, the owner id and the error name only: never a name or an amount.
    deps.logger.error(
      {
        tripId: input.tripId,
        ownerId: auth.userId,
        errorName: error instanceof Error ? error.name : "unknown",
      },
      "balance calculation failed",
    );
    return { ok: false, error: "internal" };
  }
}
