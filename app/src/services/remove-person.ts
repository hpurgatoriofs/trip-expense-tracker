// Remove-person use case (F3.AC9, F3.AC10, F3.AC11, F3.AC13, F3.AC16). Pure orchestration: session,
// stores, clock and logger arrive as arguments. No imports from db/, next/, iron-session or @node-rs/argon2.

import type { Logger } from "../ports/logger";
import type { PersonStore } from "../ports/person-store";
import type { PersonUsage } from "../ports/person-usage";
import type { SessionStore } from "../ports/session-store";
import { requireUser } from "./require-user";

export type RemovePersonDeps = {
  session: SessionStore;
  people: PersonStore;
  usage: PersonUsage;
  /** Returns the current time. Passed in so tests do not depend on the clock. */
  now: () => Date;
  logger: Logger;
};

export type RemovePersonInput = { tripId: string; personId: string };

export type RemovePersonResult =
  | { ok: true }
  | { ok: false; error: "not_logged_in" }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "in_use" };

/**
 * Removes one person from a trip the logged-in user owns. A refused session returns not_logged_in
 * and makes no store call. A missing, another user's or already-removed person returns not_found
 * and makes no usage check and no delete (F3.AC13, F3.AC16). A person who is a payer or participant
 * in an expense, or a payer or payee of a payment, returns in_use and stays (F3.AC10, F3.AC11).
 * The store's own in_use result (the F3.R9 race guard) is passed through as in_use.
 */
export async function removePerson(deps: RemovePersonDeps, input: RemovePersonInput): Promise<RemovePersonResult> {
  const auth = await requireUser({ session: deps.session, now: deps.now });
  if (!auth.ok) {
    return { ok: false, error: "not_logged_in" };
  }

  const existing = await deps.people.findForOwner(auth.userId, input.tripId, input.personId);
  if (existing === null) {
    return { ok: false, error: "not_found" };
  }

  if (await deps.usage.isInUse(input.personId)) {
    return { ok: false, error: "in_use" };
  }

  const deleted = await deps.people.deleteForOwner(auth.userId, input.tripId, input.personId);
  if (!deleted.ok) {
    return { ok: false, error: deleted.reason };
  }

  // Logs the ids only: never the name.
  deps.logger.info(
    { tripId: input.tripId, personId: input.personId, ownerId: auth.userId },
    "person removed",
  );
  return { ok: true };
}
