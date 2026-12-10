// Port for reading payments (F5). Interface only. F5 needs only the read side. F6 adds the rest of
// the payment operations (write, delete) to this port. Until F6 ships, the adapter in
// src/db/payment-reader.ts (F5.T6) returns an empty list for a trip the owner has.
//
// Contract: every method takes the owner id. A store must never return a payment on a trip
// that belongs to another owner. A missing trip and a trip owned by someone else look the same
// to the caller.

export type PaymentRecord = {
  id: string;
  tripId: string;
  payerId: string;
  payeeId: string;
  /** Whole cents. */
  amountCents: number;
  /** UTC. */
  createdAt: Date;
};

export interface PaymentReader {
  /** The trip's payments, or null when the trip is missing or not owned. */
  listByTrip(ownerId: string, tripId: string): Promise<PaymentRecord[] | null>;
}
