import { and, asc, eq, max } from "drizzle-orm";
import type {
  AddPersonInput,
  AddPersonResult,
  DeletePersonResult,
  PersonRecord,
  PersonStore,
} from "../ports/person-store";
import type { Db } from "./client";
import { people, trips } from "./schema";

// SQLite error codes for the two constraints this store maps. Anything else is rethrown.
const UNIQUE_VIOLATION = "SQLITE_CONSTRAINT_UNIQUE";
const FOREIGN_KEY_VIOLATION = "SQLITE_CONSTRAINT_FOREIGNKEY";
// SQLite names the columns in a unique violation, not the constraint. Only the name key counts.
const NAME_KEY_COLUMN_MESSAGE = "people.name_key";

// Drizzle wraps driver errors in DrizzleQueryError, with the driver error in `cause`. The
// wrapper's message contains the SQL and its parameters (which hold the name), so only the
// driver error's code and message are inspected, and neither is ever logged.
function driverError(error: unknown): (Error & { code?: unknown }) | undefined {
  if (!(error instanceof Error)) return undefined;
  const cause = error.cause instanceof Error ? error.cause : error;
  return cause as Error & { code?: unknown };
}

// True only when the error is a unique violation on people (trip_id, name_key).
function isNameKeyUniqueViolation(error: unknown): boolean {
  const driver = driverError(error);
  return (
    driver !== undefined &&
    driver.code === UNIQUE_VIOLATION &&
    driver.message.includes(NAME_KEY_COLUMN_MESSAGE)
  );
}

// True only when the error is a foreign-key violation (a child row still refers to the person).
function isForeignKeyViolation(error: unknown): boolean {
  const driver = driverError(error);
  return driver !== undefined && driver.code === FOREIGN_KEY_VIOLATION;
}

function toRecord(row: typeof people.$inferSelect): PersonRecord {
  return {
    id: row.id,
    tripId: row.tripId,
    name: row.name,
    nameKey: row.nameKey,
    position: row.position,
    addedAt: new Date(row.addedAt),
  };
}

// Drizzle store for the people table. Every query uses Drizzle's parameterised builders;
// no SQL is built from strings. Every method first checks that the trip belongs to the owner
// through the trips table, so a store never returns or changes another owner's people.
// add and deleteForOwner run in one transaction each. Errors are rethrown, not swallowed,
// except the two mapped constraint violations.
export function createPersonStore(db: Db): PersonStore {
  // Runs inside a transaction (or on the handle) so the ownership check and the write see the same state.
  function ownsTrip(executor: Db, ownerId: string, tripId: string): boolean {
    const rows = executor
      .select({ id: trips.id })
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.ownerId, ownerId)))
      .limit(1)
      .all();
    return rows.length > 0;
  }

  function findPersonOnTrip(executor: Db, tripId: string, personId: string) {
    return executor
      .select()
      .from(people)
      .where(and(eq(people.id, personId), eq(people.tripId, tripId)))
      .limit(1)
      .all()[0];
  }

  function findByNameKey(executor: Db, tripId: string, nameKey: string) {
    return executor
      .select()
      .from(people)
      .where(and(eq(people.tripId, tripId), eq(people.nameKey, nameKey)))
      .limit(1)
      .all()[0];
  }

  return {
    async listByTrip(ownerId: string, tripId: string): Promise<PersonRecord[] | null> {
      if (!ownsTrip(db, ownerId, tripId)) return null;
      const rows = db
        .select()
        .from(people)
        .where(eq(people.tripId, tripId))
        .orderBy(asc(people.position))
        .all();
      return rows.map(toRecord);
    },

    async add(ownerId: string, tripId: string, input: AddPersonInput): Promise<AddPersonResult> {
      return db.transaction((tx): AddPersonResult => {
        if (!ownsTrip(tx, ownerId, tripId)) {
          return { ok: false, reason: "trip_not_found" };
        }

        const existing = findByNameKey(tx, tripId, input.nameKey);
        if (existing) {
          return { ok: false, reason: "name_taken", existingName: existing.name };
        }

        const maxRow = tx
          .select({ value: max(people.position) })
          .from(people)
          .where(eq(people.tripId, tripId))
          .all()[0];
        const position = (maxRow?.value ?? 0) + 1;
        const addedAt = input.addedAt.toISOString();

        try {
          tx.insert(people)
            .values({
              id: input.id,
              tripId,
              name: input.name,
              nameKey: input.nameKey,
              position,
              addedAt,
            })
            .run();
        } catch (error) {
          if (!isNameKeyUniqueViolation(error)) throw error;
          // Two requests raced: the other one already holds this name key. Read it back.
          const winner = findByNameKey(tx, tripId, input.nameKey);
          if (!winner) throw error;
          return { ok: false, reason: "name_taken", existingName: winner.name };
        }

        return {
          ok: true,
          person: {
            id: input.id,
            tripId,
            name: input.name,
            nameKey: input.nameKey,
            position,
            addedAt: input.addedAt,
          },
        };
      });
    },

    async findForOwner(
      ownerId: string,
      tripId: string,
      personId: string,
    ): Promise<PersonRecord | null> {
      if (!ownsTrip(db, ownerId, tripId)) return null;
      const row = findPersonOnTrip(db, tripId, personId);
      return row ? toRecord(row) : null;
    },

    async deleteForOwner(
      ownerId: string,
      tripId: string,
      personId: string,
    ): Promise<DeletePersonResult> {
      return db.transaction((tx): DeletePersonResult => {
        if (!ownsTrip(tx, ownerId, tripId)) {
          return { ok: false, reason: "not_found" };
        }
        if (!findPersonOnTrip(tx, tripId, personId)) {
          return { ok: false, reason: "not_found" };
        }

        try {
          const result = tx
            .delete(people)
            .where(and(eq(people.id, personId), eq(people.tripId, tripId)))
            .run();
          if (result.changes === 0) {
            return { ok: false, reason: "not_found" };
          }
          return { ok: true };
        } catch (error) {
          // F3.R9 race guard: an expense or payment referenced the person after the usage check.
          if (isForeignKeyViolation(error)) {
            return { ok: false, reason: "in_use" };
          }
          throw error;
        }
      });
    },
  };
}
