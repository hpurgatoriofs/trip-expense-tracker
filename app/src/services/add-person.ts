// Add-person use case (F3.AC1 to F3.AC6, F3.AC12, F3.AC13). Pure orchestration: session, store,
// clock, id generator and logger arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import { personNameKey, validatePersonName, type PersonNameErrorCode } from "../domain/person-name";
import type { Logger } from "../ports/logger";
import type { PersonRecord, PersonStore } from "../ports/person-store";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type AddPersonDeps = {
  session: SessionStore;
  people: PersonStore;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  /** Returns a new unique person id. */
  newId: () => string;
  logger: Logger;
};

/** Only the name is read from the request. Any other field, such as an owner id, is ignored. */
export type AddPersonInput = {
  tripId: string;
  name: unknown;
};

export type AddPersonResult =
  | { ok: true; person: PersonRecord }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" }
  | { ok: false; error: PersonNameErrorCode }
  | { ok: false; error: "name_taken"; existingName: string };

/**
 * Adds a person as the last on one trip the logged-in user owns. The owner comes from the session
 * only. A refused session returns not_logged_in with no store call. A missing or another user's
 * trip returns not_found. An invalid name returns its code. A name whose key is already on the
 * trip returns name_taken with the stored name, not the typed one. The duplicate check runs in
 * the store, in one transaction. Nothing is written on any refusal. The name is never logged.
 */
export async function addPerson(deps: AddPersonDeps, input: AddPersonInput): Promise<AddPersonResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  const validated = validatePersonName(input.name);
  if (!validated.ok) {
    return { ok: false, error: validated.code };
  }

  const name = validated.name;
  const result = await deps.people.add(auth.userId, input.tripId, {
    id: deps.newId(),
    name,
    nameKey: personNameKey(name),
    addedAt: deps.now(),
  });

  if (!result.ok) {
    if (result.reason === "trip_not_found") {
      return { ok: false, error: "not_found" };
    }
    return { ok: false, error: "name_taken", existingName: result.existingName };
  }

  // Logs the ids only: never the name.
  deps.logger.info(
    { tripId: input.tripId, personId: result.person.id, ownerId: auth.userId },
    "person added",
  );
  return { ok: true, person: result.person };
}
