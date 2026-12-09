// List-people use case (F3.AC7, F3.AC13, F3.AC15). Pure orchestration: session, store, clock and
// logger arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import { sortOldestFirst } from "../domain/people-view";
import type { Logger } from "../ports/logger";
import type { PersonRecord, PersonStore } from "../ports/person-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type ListPeopleDeps = {
  session: SessionStore;
  people: PersonStore;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

export type ListPeopleInput = { tripId: string };

export type ListPeopleResult =
  | { ok: true; people: PersonRecord[] }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "internal" };

/**
 * Returns the trip's people, oldest first. The owner comes from the session only. A refused session
 * returns not_logged_in and makes no store call. A missing or another user's trip returns not_found
 * with no people. A failed store read returns internal with no people; the log line carries the ids
 * and the error name only, never a person's name (F3.AC15).
 */
export async function listPeople(deps: ListPeopleDeps, input: ListPeopleInput): Promise<ListPeopleResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  let found: PersonRecord[] | null;
  try {
    found = await deps.people.listByTrip(auth.userId, input.tripId);
  } catch (error) {
    // Logs the ids and the error name only: never a person's name.
    deps.logger.error(
      {
        tripId: input.tripId,
        ownerId: auth.userId,
        errorName: error instanceof Error ? error.name : "unknown",
      },
      "people list failed",
    );
    return { ok: false, error: "internal" };
  }

  if (found === null) {
    return { ok: false, error: "not_found" };
  }

  return { ok: true, people: sortOldestFirst(found) };
}
