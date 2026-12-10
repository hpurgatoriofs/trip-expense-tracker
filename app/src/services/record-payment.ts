// Record-payment use case (F6.AC4, F6.AC6, F6.AC7, F6.AC12, F6.AC15). Pure orchestration: session,
// store, id generator, clock and logger arrive as arguments. No imports from db/, next/, iron-session
// or @node-rs/argon2.

import { computeBalances } from "../domain/balances";
import { isCurrentSuggestion, suggestPayments, validatePaymentRequest } from "../domain/settle-up";
import type { Logger } from "../ports/logger";
import type { PaymentRecord } from "../ports/payment-reader";
import type { PaymentStore, RecordPaymentResult as RecordPaymentStoreResult } from "../ports/payment-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type RecordPaymentDeps = {
  session: SessionStore;
  payments: PaymentStore;
  /** Returns a new unique payment id. */
  newId: () => string;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

/** The request fields after they arrive from the body. Each is checked here before use. */
export type RecordPaymentInput = {
  tripId: string;
  payerId: unknown;
  payeeId: unknown;
  amountCents: unknown;
};

export type RecordPaymentResult =
  | { ok: true; payment: PaymentRecord }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "invalid_payment" }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "payment_changed" }
  | { ok: false; error: "internal" };

/**
 * Records one suggested payment on a trip the logged-in user owns (F6.R16: no confirm step). The owner
 * comes from the session only. Checks run in this order and the first failure returns before any write:
 * session, request shape (F6.R6), then the store's re-check in one transaction (F6.R7). A suggestion
 * that is no longer current, including one already recorded, returns payment_changed and writes nothing.
 * A missing or another user's trip returns not_found. A throw from the store returns internal. The log
 * line carries the ids only: never an amount.
 */
export async function recordPayment(
  deps: RecordPaymentDeps,
  input: RecordPaymentInput,
): Promise<RecordPaymentResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  const shape = validatePaymentRequest({
    payerId: input.payerId,
    payeeId: input.payeeId,
    amountCents: input.amountCents,
  });
  if (!shape.ok) {
    return { ok: false, error: "invalid_payment" };
  }

  // Validated above: these are a non-empty string pair and a safe positive integer.
  const payerId = input.payerId as string;
  const payeeId = input.payeeId as string;
  const amountCents = input.amountCents as number;

  let result: RecordPaymentStoreResult;
  try {
    result = await deps.payments.recordIfCurrent(
      auth.userId,
      input.tripId,
      {
        id: deps.newId(),
        payerId,
        payeeId,
        amountCents,
        createdAt: deps.now(),
      },
      (state) =>
        isCurrentSuggestion(suggestPayments(computeBalances(state)), {
          payerId,
          payeeId,
          amountCents,
        }),
    );
  } catch (error) {
    // Logs the ids and the error name only: never the amount.
    deps.logger.error(
      {
        tripId: input.tripId,
        ownerId: auth.userId,
        errorName: error instanceof Error ? error.name : "unknown",
      },
      "payment record failed",
    );
    return { ok: false, error: "internal" };
  }

  if (!result.ok) {
    return { ok: false, error: result.reason };
  }

  deps.logger.info(
    { tripId: input.tripId, paymentId: result.payment.id, ownerId: auth.userId },
    "payment recorded",
  );
  return { ok: true, payment: result.payment };
}
