// Port for expense persistence (F4). Interface only. Implemented on Drizzle in src/db/expense-store.ts.
//
// Contract: every method takes the owner id. A store must never return or change an expense
// on a trip that belongs to another owner. A missing trip and a trip owned by someone else
// look the same to the caller. The payer and every participant must be people on the same trip;
// a store refuses the add otherwise and writes nothing.

/** One participant's share of an expense, in whole cents. */
export type ExpenseParticipant = {
  personId: string;
  shareCents: number;
};

export type ExpenseRecord = {
  id: string;
  tripId: string;
  /** The description as saved (trimmed). */
  description: string;
  /** Whole cents, greater than zero. */
  amountCents: number;
  payerId: string;
  /** UTC. */
  createdAt: Date;
  /** 1-based order in which the expense was added to the trip. Unique per trip. */
  position: number;
  /** The participants and their shares. The shares add up to amountCents. */
  participants: ExpenseParticipant[];
};

export type AddExpenseInput = {
  id: string;
  description: string;
  amountCents: number;
  payerId: string;
  /** UTC. */
  createdAt: Date;
  participants: ExpenseParticipant[];
};

export type AddExpenseResult =
  | { ok: true; expense: ExpenseRecord }
  | { ok: false; reason: "trip_not_found" }
  | { ok: false; reason: "person_not_on_trip" };

export type DeleteExpenseResult = { ok: true } | { ok: false; reason: "not_found" };

export interface ExpenseStore {
  /** The trip's expenses, or null when the trip is missing or not owned. Order is set by the caller. */
  listByTrip(ownerId: string, tripId: string): Promise<ExpenseRecord[] | null>;
  /**
   * Adds the expense as the last on the trip. `position` is the trip's maximum plus one.
   * Refuses a missing or unowned trip, and a payer or participant who is not on the trip.
   */
  add(ownerId: string, tripId: string, input: AddExpenseInput): Promise<AddExpenseResult>;
  /** Removes the expense and its participant rows. Returns not_found when no row matched this owner, trip and id. */
  deleteForOwner(ownerId: string, tripId: string, expenseId: string): Promise<DeleteExpenseResult>;
}
