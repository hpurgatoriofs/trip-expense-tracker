// In-memory fake for the ExpenseStore port (F4) and the ExpenseUsage port. Used by unit tests
// instead of SQLite. `records`, `writeCount`, `listCalls` and `deleteCalls` let a test prove what
// was (or was not) written or queried, for example that a refused request makes no store call.
// The fake enforces owner, trip and person membership the same way the Drizzle store does.

import type {
  AddExpenseInput,
  AddExpenseResult,
  DeleteExpenseResult,
  ExpenseRecord,
  ExpenseStore,
} from "../../src/ports/expense-store";
import type { ExpenseUsage } from "../../src/ports/expense-usage";

export type FakeExpenseTrip = { id: string; ownerId: string };
export type FakeExpensePerson = { id: string; tripId: string };

export class InMemoryExpenseStore implements ExpenseStore, ExpenseUsage {
  /** Keyed by expense id. */
  readonly records = new Map<string, ExpenseRecord>();
  /** Number of writes that changed a record: each successful add, and each delete that removed an expense. */
  writeCount = 0;
  /** Number of listByTrip calls, whether or not they matched. */
  listCalls = 0;
  /** Number of deleteForOwner calls, whether or not they matched. */
  deleteCalls = 0;

  private readonly trips: FakeExpenseTrip[];
  private readonly people: FakeExpensePerson[];

  constructor(trips: FakeExpenseTrip[], people: FakeExpensePerson[]) {
    this.trips = trips.map((t) => ({ id: t.id, ownerId: t.ownerId }));
    this.people = people.map((p) => ({ id: p.id, tripId: p.tripId }));
  }

  async listByTrip(ownerId: string, tripId: string): Promise<ExpenseRecord[] | null> {
    this.listCalls += 1;
    if (!this.ownsTrip(ownerId, tripId)) {
      return null;
    }
    return this.expensesOnTrip(tripId).sort((a, b) => a.position - b.position);
  }

  async add(ownerId: string, tripId: string, input: AddExpenseInput): Promise<AddExpenseResult> {
    if (!this.ownsTrip(ownerId, tripId)) {
      return { ok: false, reason: "trip_not_found" };
    }
    const involved = [input.payerId, ...input.participants.map((p) => p.personId)];
    if (!involved.every((personId) => this.isPersonOnTrip(personId, tripId))) {
      return { ok: false, reason: "person_not_on_trip" };
    }
    const position =
      this.expensesOnTrip(tripId).reduce((max, e) => Math.max(max, e.position), 0) + 1;
    const expense: ExpenseRecord = {
      id: input.id,
      tripId,
      description: input.description,
      amountCents: input.amountCents,
      payerId: input.payerId,
      createdAt: input.createdAt,
      position,
      participants: input.participants.map((p) => ({ personId: p.personId, shareCents: p.shareCents })),
    };
    this.records.set(expense.id, expense);
    this.writeCount += 1;
    return { ok: true, expense };
  }

  async deleteForOwner(ownerId: string, tripId: string, expenseId: string): Promise<DeleteExpenseResult> {
    this.deleteCalls += 1;
    if (!this.ownsTrip(ownerId, tripId)) {
      return { ok: false, reason: "not_found" };
    }
    const expense = this.records.get(expenseId);
    if (!expense || expense.tripId !== tripId) {
      return { ok: false, reason: "not_found" };
    }
    this.records.delete(expenseId);
    this.writeCount += 1;
    return { ok: true };
  }

  async isPersonInExpense(personId: string): Promise<boolean> {
    return [...this.records.values()].some(
      (e) => e.payerId === personId || e.participants.some((p) => p.personId === personId),
    );
  }

  private ownsTrip(ownerId: string, tripId: string): boolean {
    return this.trips.some((t) => t.id === tripId && t.ownerId === ownerId);
  }

  private isPersonOnTrip(personId: string, tripId: string): boolean {
    return this.people.some((p) => p.id === personId && p.tripId === tripId);
  }

  private expensesOnTrip(tripId: string): ExpenseRecord[] {
    return [...this.records.values()].filter((e) => e.tripId === tripId);
  }
}
