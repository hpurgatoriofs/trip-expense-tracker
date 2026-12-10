// In-memory fake for the PaymentReader port (F5). Used by unit tests instead of SQLite.
// `listCalls` lets a test prove whether the read ran at all, for example that a refused
// request makes no store call. The fake enforces the owner check the same way the store does.

import type { PaymentReader, PaymentRecord } from "../../src/ports/payment-reader";

export type FakePaymentTrip = { id: string; ownerId: string };

export class InMemoryPaymentReader implements PaymentReader {
  /** Number of listByTrip calls, whether or not they matched. */
  listCalls = 0;

  private readonly trips: FakePaymentTrip[];
  private readonly payments: PaymentRecord[];

  constructor(trips: FakePaymentTrip[], payments: PaymentRecord[] = []) {
    this.trips = trips.map((t) => ({ id: t.id, ownerId: t.ownerId }));
    this.payments = payments.map((p) => ({ ...p, createdAt: new Date(p.createdAt) }));
  }

  async listByTrip(ownerId: string, tripId: string): Promise<PaymentRecord[] | null> {
    this.listCalls += 1;
    if (!this.trips.some((t) => t.id === tripId && t.ownerId === ownerId)) {
      return null;
    }
    return this.payments
      .filter((p) => p.tripId === tripId)
      .map((p) => ({ ...p, createdAt: new Date(p.createdAt) }));
  }
}
