// Delete-payment use case (F6.AC8, F6.AC12). Pure orchestration: session, store, clock and logger
// arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import type { Logger } from "../ports/logger";
import type { PaymentStore } from "../ports/payment-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type DeletePaymentDeps = {
  session: SessionStore;
  payments: PaymentStore;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

export type DeletePaymentInput = { tripId: string; paymentId: string };

export type DeletePaymentResult =
  | { ok: true }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" };

/**
 * Deletes one payment of a trip the logged-in user owns (F6.R10). A payment on another user's trip,
 * a missing payment and a payment another tab already deleted all return not_found and remove nothing
 * (F6.AC8, F6.AC12). A refused session returns not_logged_in and makes no store call. The log line
 * carries the ids only.
 */
export async function deletePayment(deps: DeletePaymentDeps, input: DeletePaymentInput): Promise<DeletePaymentResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  const result = await deps.payments.deleteForOwner(auth.userId, input.tripId, input.paymentId);
  if (!result.ok) {
    return { ok: false, error: "not_found" };
  }

  deps.logger.info(
    { tripId: input.tripId, paymentId: input.paymentId, ownerId: auth.userId },
    "payment deleted",
  );
  return { ok: true };
}
