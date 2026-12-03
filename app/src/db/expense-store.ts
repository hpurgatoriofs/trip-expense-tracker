import { and, desc, eq, inArray, max } from "drizzle-orm";
import type {
  AddExpenseInput,
  AddExpenseResult,
  DeleteExpenseResult,
  ExpenseParticipant,
  ExpenseRecord,
  ExpenseStore,
} from "../ports/expense-store";
import type { Db } from "./client";
import { expenseParticipants, expenses, people, trips } from "./schema";

// SQLite error code for a foreign-key violation. Only this one is mapped (to person_not_on_trip).
const FOREIGN_KEY_VIOLATION = "SQLITE_CONSTRAINT_FOREIGNKEY";

// Drizzle wraps driver errors in DrizzleQueryError, with the driver error in `cause`. Only the
// driver error's code is inspected; the wrapper's message holds SQL and parameters and is never logged.
function isForeignKeyViolation(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const driver = (error.cause instanceof Error ? error.cause : error) as Error & { code?: unknown };
  return driver.code === FOREIGN_KEY_VIOLATION;
}

// Drizzle store for the expenses and expense_participants tables. Every query uses Drizzle's
// parameterised builders; no SQL is built from strings. Every query filters on the owner through
// the trips table, so a store never returns or changes another owner's expenses. add and
// deleteForOwner each run in one transaction. Errors are rethrown, not swallowed, except the
// foreign-key violation on add, which is mapped to person_not_on_trip.
export function createExpenseStore(db: Db): ExpenseStore {
  // True when the trip exists and belongs to the owner. Runs on the handle or inside a transaction.
  function ownsTrip(executor: Db, ownerId: string, tripId: string): boolean {
    const rows = executor
      .select({ id: trips.id })
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.ownerId, ownerId)))
      .limit(1)
      .all();
    return rows.length > 0;
  }

  // True when every id is a person on this trip. Compares the distinct ids to the rows found.
  function allOnTrip(executor: Db, tripId: string, personIds: string[]): boolean {
    const distinct = [...new Set(personIds)];
    const rows = executor
      .select({ id: people.id })
      .from(people)
      .where(and(eq(people.tripId, tripId), inArray(people.id, distinct)))
      .all();
    return rows.length === distinct.length;
  }

  function toRecord(
    row: typeof expenses.$inferSelect,
    participants: ExpenseParticipant[],
  ): ExpenseRecord {
    return {
      id: row.id,
      tripId: row.tripId,
      description: row.description,
      amountCents: row.amountCents,
      payerId: row.payerId,
      createdAt: new Date(row.createdAt),
      position: row.position,
      participants,
    };
  }

  return {
    async listByTrip(ownerId: string, tripId: string): Promise<ExpenseRecord[] | null> {
      if (!ownsTrip(db, ownerId, tripId)) return null;

      const rows = db
        .select()
        .from(expenses)
        .where(eq(expenses.tripId, tripId))
        .orderBy(desc(expenses.createdAt), desc(expenses.position))
        .all();
      if (rows.length === 0) return [];

      const participantRows = db
        .select()
        .from(expenseParticipants)
        .where(
          inArray(
            expenseParticipants.expenseId,
            rows.map((row) => row.id),
          ),
        )
        .all();

      const byExpense = new Map<string, ExpenseParticipant[]>();
      for (const p of participantRows) {
        const list = byExpense.get(p.expenseId) ?? [];
        list.push({ personId: p.personId, shareCents: p.shareCents });
        byExpense.set(p.expenseId, list);
      }

      return rows.map((row) => toRecord(row, byExpense.get(row.id) ?? []));
    },

    async add(ownerId: string, tripId: string, input: AddExpenseInput): Promise<AddExpenseResult> {
      try {
        // A throw inside db.transaction rolls back every insert made so far, so a
        // foreign-key violation on the participant rows leaves no expense row behind.
        return db.transaction((tx): AddExpenseResult => {
          if (!ownsTrip(tx, ownerId, tripId)) {
            return { ok: false, reason: "trip_not_found" };
          }

          const involved = [input.payerId, ...input.participants.map((p) => p.personId)];
          if (!allOnTrip(tx, tripId, involved)) {
            return { ok: false, reason: "person_not_on_trip" };
          }

          const maxRow = tx
            .select({ value: max(expenses.position) })
            .from(expenses)
            .where(eq(expenses.tripId, tripId))
            .all()[0];
          const position = (maxRow?.value ?? 0) + 1;
          const createdAt = input.createdAt.toISOString();

          tx.insert(expenses)
            .values({
              id: input.id,
              tripId,
              description: input.description,
              amountCents: input.amountCents,
              payerId: input.payerId,
              position,
              createdAt,
            })
            .run();

          const participants = input.participants.map((p) => ({
            personId: p.personId,
            shareCents: p.shareCents,
          }));
          tx.insert(expenseParticipants)
            .values(
              participants.map((p) => ({
                expenseId: input.id,
                personId: p.personId,
                shareCents: p.shareCents,
              })),
            )
            .run();

          return {
            ok: true,
            expense: {
              id: input.id,
              tripId,
              description: input.description,
              amountCents: input.amountCents,
              payerId: input.payerId,
              createdAt: input.createdAt,
              position,
              participants,
            },
          };
        });
      } catch (error) {
        // A person was removed after the membership check (a race): the foreign key refuses the row.
        if (isForeignKeyViolation(error)) {
          return { ok: false, reason: "person_not_on_trip" };
        }
        throw error;
      }
    },

    async deleteForOwner(
      ownerId: string,
      tripId: string,
      expenseId: string,
    ): Promise<DeleteExpenseResult> {
      return db.transaction((tx): DeleteExpenseResult => {
        // The owner filter is part of the delete itself: the trip must belong to the owner
        // (checked through trips). Participant rows are removed by the cascade.
        const result = tx
          .delete(expenses)
          .where(
            and(
              eq(expenses.id, expenseId),
              eq(expenses.tripId, tripId),
              inArray(
                expenses.tripId,
                tx.select({ id: trips.id }).from(trips).where(eq(trips.ownerId, ownerId)),
              ),
            ),
          )
          .run();
        if (result.changes === 0) {
          return { ok: false, reason: "not_found" };
        }
        return { ok: true };
      });
    },
  };
}
