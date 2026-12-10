// Get-settle-up use case (F6.AC1, F6.AC3, F6.AC5, F6.AC10 to F6.AC13). Pure orchestration: session,
// stores, clock and logger arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import { computeBalances, type BalanceExpense, type BalancePayment } from "../domain/balances";
import { sortOldestFirst } from "../domain/people-view";
import { suggestPayments } from "../domain/settle-up";
import type { ExpenseStore } from "../ports/expense-store";
import type { Logger } from "../ports/logger";
import type { PaymentReader } from "../ports/payment-reader";
import type { PersonStore } from "../ports/person-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type GetSettleUpDeps = {
  session: SessionStore;
  people: PersonStore;
  expenses: ExpenseStore;
  /** Read side of the payment store. A PaymentStore satisfies it. */
  payments: PaymentReader;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

export type GetSettleUpInput = { tripId: string };

/** One suggested payment (F6.R1, F6.R2), with the names of both people. Whole cents. */
export type SettleUpSuggestion = {
  payerId: string;
  payerName: string;
  payeeId: string;
  payeeName: string;
  amountCents: number;
};

/** One recorded payment (F6.R9), with the names of both people. Whole cents. */
export type SettleUpPayment = {
  id: string;
  payerId: string;
  payerName: string;
  payeeId: string;
  payeeName: string;
  amountCents: number;
  /** UTC instant the payment was recorded. */
  createdAt: Date;
};

export type GetSettleUpResult =
  | { ok: true; suggestions: SettleUpSuggestion[]; payments: SettleUpPayment[] }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "internal" };

/**
 * Returns the suggested payments and the recorded payments of one trip the logged-in user owns.
 * The owner comes from the session only. A refused session returns not_logged_in and makes no store
 * call. A missing or another user's trip returns not_found with no data (F6.AC12). The balances are
 * built from the stored expense shares and the payments, through computeBalances, so the suggestions
 * always match the balances (F6.R1, F6.R8, F6.R13). Suggestions keep the order matched by suggestPayments
 * (F6.R2). Payments keep the order the store returns them, newest first (F6.R9). A trip with no
 * expenses has no suggestions (F6.AC11). A failed store read or a failed calculation returns internal
 * with no data. The log line carries the trip id only: never a name or an amount.
 */
export async function getSettleUp(deps: GetSettleUpDeps, input: GetSettleUpInput): Promise<GetSettleUpResult> {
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

    const balances = computeBalances({
      people: people.map((person) => ({ id: person.id })),
      expenses,
      payments,
    });
    const suggested = suggestPayments(balances);

    const namesById = new Map(people.map((person) => [person.id, person.name]));
    const nameOf = (personId: string): string => {
      const name = namesById.get(personId);
      if (name === undefined) {
        // computeBalances already refuses a reference to a person not on the trip; this is a guard.
        throw new Error("Settle up: person is not on the trip");
      }
      return name;
    };

    const suggestions: SettleUpSuggestion[] = suggested.map((suggestion) => ({
      payerId: suggestion.payerId,
      payerName: nameOf(suggestion.payerId),
      payeeId: suggestion.payeeId,
      payeeName: nameOf(suggestion.payeeId),
      amountCents: suggestion.amountCents,
    }));

    const paymentRows: SettleUpPayment[] = foundPayments.map((payment) => ({
      id: payment.id,
      payerId: payment.payerId,
      payerName: nameOf(payment.payerId),
      payeeId: payment.payeeId,
      payeeName: nameOf(payment.payeeId),
      amountCents: payment.amountCents,
      createdAt: payment.createdAt,
    }));

    return { ok: true, suggestions, payments: paymentRows };
  } catch {
    // Logs the trip id only: never a name, an amount or the error text.
    deps.logger.error({ tripId: input.tripId }, "settle-up failed");
    return { ok: false, error: "internal" };
  }
}
