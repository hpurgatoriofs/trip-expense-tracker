// Port for person persistence (F3). Interface only. Implemented on Drizzle in src/db/person-store.ts.
//
// Contract: every method takes the owner id. A store must never return or change a person
// on a trip that belongs to another owner. A missing trip and a trip owned by someone else
// look the same to the caller. Name keys are computed by the caller (personNameKey in
// src/domain/person-name.ts); the store compares them and never sees the raw comparison rule.

export type PersonRecord = {
  id: string;
  tripId: string;
  /** The name as typed (trimmed), with capitals kept. */
  name: string;
  /** The comparison key for the name (capitals folded). Unique per trip. */
  nameKey: string;
  /** 1-based order in which the person was added to the trip. Unique per trip. */
  position: number;
  /** UTC. */
  addedAt: Date;
};

export type AddPersonInput = {
  id: string;
  name: string;
  nameKey: string;
  addedAt: Date;
};

export type AddPersonResult =
  | { ok: true; person: PersonRecord }
  | { ok: false; reason: "trip_not_found" }
  | { ok: false; reason: "name_taken"; existingName: string };

export type DeletePersonResult =
  | { ok: true }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "in_use" };

export interface PersonStore {
  /** The trip's people ordered by position, or null when the trip is missing or not owned. */
  listByTrip(ownerId: string, tripId: string): Promise<PersonRecord[] | null>;
  /** Adds the person as the last on the trip, unless the trip is missing or the name key is taken. */
  add(ownerId: string, tripId: string, input: AddPersonInput): Promise<AddPersonResult>;
  /** The person if the owner's trip has them, otherwise null. */
  findForOwner(ownerId: string, tripId: string, personId: string): Promise<PersonRecord | null>;
  /**
   * Removes the person. `in_use` is returned when the database refuses the delete because a
   * child row (expense or payment) references the person.
   */
  deleteForOwner(ownerId: string, tripId: string, personId: string): Promise<DeletePersonResult>;
}
