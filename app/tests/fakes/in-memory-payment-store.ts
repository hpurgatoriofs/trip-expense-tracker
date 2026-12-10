// In-memory fake for the PaymentStore port (F6) and the PaymentUsage port. Used by unit tests
// instead of SQLite. `records`, `writeCount`, `listCalls`, `deleteCalls` and `checkCalls` let a
// test prove what was (or was not) written or queried, for example that a refused request makes
// no store call, or that a stale suggestion writes nothing.
//
// The fake enforces owner and trip checks the same way the Drizzle store does. It builds the
// BalanceInput from the people, the expenses from `readExpenses`, and its own payments, so a
// payment recorded here changes the next recordIfCurrent check, as it does in the database.

import type { BalanceInput, BalancePayment } from "../../src/domain/balances";
import type { ExpenseRecord } from "../../src/ports/expense-store";
import type { PaymentRecord } from "../../src/ports/payment-reader";
import type {
  DeletePaymentResult,
  NewPayment,
  PaymentStore,
  RecordPaymentResult,
} from "../../src/ports/payment-store";
import type { PaymentUsage } from "../../src/ports/payment-usage";

export type FakePaymentTrip = { id: string; ownerId: string };
export type FakePaymentPerson = { id: string; tripId: string };

export class InMemoryPaymentStore implements PaymentStore, PaymentUsage {
  /** Keyed by payment id. */
  readonly records = new Map<string, PaymentRecord>();
  /** Number of writes that changed a record: each successful recordIfCurrent insert, and each delete that removed a payment. */
  writeCount = 0;
  /** Number of listByTrip calls, whether or not they matched. */
  listCalls = 0;
  /** Number of deleteForOwner calls, whether or not they matched. */
  deleteCalls = 0;
  /** Number of times the isCurrent check ran (recordIfCurrent on a trip the owner has). */
  checkCalls = 0;

  /** 1-based order in which each payment was recorded on its trip, keyed by payment id. */
  private readonly positions = new Map<string, number>();
  private readonly trips: FakePaymentTrip[];
  private readonly people: FakePaymentPerson[];
  private readonly readExpenses: (tripId: string) => ExpenseRecord[];

  constructor(
    trips: FakePaymentTrip[],
    people: FakePaymentPerson[],
    readExpenses: (tripId: string) => ExpenseRecord[] = () => [],
  ) {
    this.trips = trips.map((t) => ({ id: t.id, ownerId: t.ownerId }));
    this.people = people.map((p) => ({ id: p.id, tripId: p.tripId }));
    this.readExpenses = readExpenses;
  }

  async listByTrip(ownerId: string, tripId: string): Promise<PaymentRecord[] | null> {
    this.listCalls += 1;
    if (!this.ownsTrip(ownerId, tripId)) {
      return null;
    }
    return this.paymentsOnTrip(tripId)
      .sort((a, b) => this.positionOf(b.id) - this.positionOf(a.id))
      .map((p) => this.copy(p));
  }

  async recordIfCurrent(
    ownerId: string,
    tripId: string,
    payment: NewPayment,
    isCurrent: (state: BalanceInput) => boolean,
  ): Promise<RecordPaymentResult> {
    if (!this.ownsTrip(ownerId, tripId)) {
      return { ok: false, reason: "not_found" };
    }

    const state = this.buildState(tripId);
    this.checkCalls += 1;
    if (!isCurrent(state)) {
      return { ok: false, reason: "payment_changed" };
    }

    // The database refuses a payer or payee who is not on the trip (composite foreign keys).
    // The fake raises an error for the same case, so the service maps it to internal.
    const involved = [payment.payerId, payment.payeeId];
    if (!involved.every((personId) => this.isPersonOnTrip(personId, tripId))) {
      throw new Error("Payment refers to a person who is not on the trip");
    }

    const position =
      this.paymentsOnTrip(tripId).reduce((max, p) => Math.max(max, this.positionOf(p.id)), 0) + 1;
    const record: PaymentRecord = {
      id: payment.id,
      tripId,
      payerId: payment.payerId,
      payeeId: payment.payeeId,
      amountCents: payment.amountCents,
      createdAt: new Date(payment.createdAt),
    };
    this.records.set(record.id, record);
    this.positions.set(record.id, position);
    this.writeCount += 1;
    return { ok: true, payment: this.copy(record) };
  }

  async deleteForOwner(
    ownerId: string,
    tripId: string,
    paymentId: string,
  ): Promise<DeletePaymentResult> {
    this.deleteCalls += 1;
    if (!this.ownsTrip(ownerId, tripId)) {
      return { ok: false, reason: "not_found" };
    }
    const payment = this.records.get(paymentId);
    if (!payment || payment.tripId !== tripId) {
      return { ok: false, reason: "not_found" };
    }
    this.records.delete(paymentId);
    this.positions.delete(paymentId);
    this.writeCount += 1;
    return { ok: true };
  }

  async isPersonInPayment(personId: string): Promise<boolean> {
    return [...this.records.values()].some(
      (p) => p.payerId === personId || p.payeeId === personId,
    );
  }

  private ownsTrip(ownerId: string, tripId: string): boolean {
    return this.trips.some((t) => t.id === tripId && t.ownerId === ownerId);
  }

  private isPersonOnTrip(personId: string, tripId: string): boolean {
    return this.people.some((p) => p.id === personId && p.tripId === tripId);
  }

  private buildState(tripId: string): BalanceInput {
    const people = this.people.filter((p) => p.tripId === tripId).map((p) => ({ id: p.id }));
    const expenses = this.readExpenses(tripId).map((e) => ({
      amountCents: e.amountCents,
      payerId: e.payerId,
      participants: e.participants.map((p) => ({ personId: p.personId, shareCents: p.shareCents })),
    }));
    const payments: BalancePayment[] = this.paymentsOnTrip(tripId).map((p) => ({
      payerId: p.payerId,
      payeeId: p.payeeId,
      amountCents: p.amountCents,
    }));
    return { people, expenses, payments };
  }

  /** The trip's stored payments, in the order they were recorded. */
  private paymentsOnTrip(tripId: string): PaymentRecord[] {
    return [...this.records.values()].filter((p) => p.tripId === tripId);
  }

  private positionOf(paymentId: string): number {
    return this.positions.get(paymentId) ?? 0;
  }

  private copy(p: PaymentRecord): PaymentRecord {
    return {
      id: p.id,
      tripId: p.tripId,
      payerId: p.payerId,
      payeeId: p.payeeId,
      amountCents: p.amountCents,
      createdAt: new Date(p.createdAt),
    };
  }
}
