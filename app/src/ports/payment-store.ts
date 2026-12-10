// Port for payment writes (F6). Extends the F5 read port. Interface only. Implemented on Drizzle in src/db/payment-store.ts (F6.T8).
//
// Contract: every method takes the owner id. A store must never return or change a payment
// on a trip that belongs to another owner. A missing trip and a trip owned by someone else
// look the same to the caller.

import type { BalanceInput } from "../domain/balances";
import type { PaymentReader, PaymentRecord } from "./payment-reader";

export type NewPayment = {
  id: string;
  payerId: string;
  payeeId: string;
  /** Whole cents, greater than zero. */
  amountCents: number;
  /** UTC. */
  createdAt: Date;
};

export type RecordPaymentResult =
  | { ok: true; payment: PaymentRecord }
  | { ok: false; reason: "not_found" | "payment_changed" };

export type DeletePaymentResult = { ok: true } | { ok: false; reason: "not_found" };

export interface PaymentStore extends PaymentReader {
  /**
   * The trip's payments, newest first (by position, descending), or null when the trip is
   * missing or not owned.
   */
  listByTrip(ownerId: string, tripId: string): Promise<PaymentRecord[] | null>;
  /**
   * Reads the trip's people (in order added), expenses (with participants) and payments, builds
   * the BalanceInput, and calls isCurrent with it. The payment is inserted only when isCurrent
   * returns true; otherwise nothing is written and the result is payment_changed.
   * A missing or unowned trip gives not_found.
   */
  recordIfCurrent(
    ownerId: string,
    tripId: string,
    payment: NewPayment,
    isCurrent: (state: BalanceInput) => boolean,
  ): Promise<RecordPaymentResult>;
  /** Removes the payment. Returns not_found when no row matched this owner, trip and id. */
  deleteForOwner(ownerId: string, tripId: string, paymentId: string): Promise<DeletePaymentResult>;
}
