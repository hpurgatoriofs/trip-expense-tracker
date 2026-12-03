// In-memory fake for the PersonStore port (F3). Used by unit tests instead of SQLite.
// `records`, `writeCount`, `listCalls` and `deleteCalls` let a test prove what was (or was not)
// written or queried, for example that a refused request makes no store call.
// The fake does not know about expenses or payments, so deleteForOwner never returns `in_use`;
// tests for that case use InMemoryPersonUsage instead.

import type {
  AddPersonInput,
  AddPersonResult,
  DeletePersonResult,
  PersonRecord,
  PersonStore,
} from "../../src/ports/person-store";

export type FakeTrip = { id: string; ownerId: string };

export class InMemoryPersonStore implements PersonStore {
  /** Keyed by person id. */
  readonly records = new Map<string, PersonRecord>();
  /** Number of writes that changed a record: each successful add, and each delete that removed a person. */
  writeCount = 0;
  /** Number of listByTrip calls, whether or not they matched. */
  listCalls = 0;
  /** Number of deleteForOwner calls, whether or not they matched. */
  deleteCalls = 0;

  private readonly trips: FakeTrip[];

  constructor(trips: FakeTrip[]) {
    this.trips = trips.map((t) => ({ id: t.id, ownerId: t.ownerId }));
  }

  async listByTrip(ownerId: string, tripId: string): Promise<PersonRecord[] | null> {
    this.listCalls += 1;
    if (!this.ownsTrip(ownerId, tripId)) {
      return null;
    }
    return this.peopleOnTrip(tripId).sort((a, b) => a.position - b.position);
  }

  async add(ownerId: string, tripId: string, input: AddPersonInput): Promise<AddPersonResult> {
    if (!this.ownsTrip(ownerId, tripId)) {
      return { ok: false, reason: "trip_not_found" };
    }
    const existing = this.peopleOnTrip(tripId).find((p) => p.nameKey === input.nameKey);
    if (existing) {
      return { ok: false, reason: "name_taken", existingName: existing.name };
    }
    const position = this.peopleOnTrip(tripId).reduce((max, p) => Math.max(max, p.position), 0) + 1;
    const person: PersonRecord = {
      id: input.id,
      tripId,
      name: input.name,
      nameKey: input.nameKey,
      position,
      addedAt: input.addedAt,
    };
    this.records.set(person.id, person);
    this.writeCount += 1;
    return { ok: true, person };
  }

  async findForOwner(ownerId: string, tripId: string, personId: string): Promise<PersonRecord | null> {
    if (!this.ownsTrip(ownerId, tripId)) {
      return null;
    }
    const person = this.records.get(personId);
    return person && person.tripId === tripId ? person : null;
  }

  async deleteForOwner(ownerId: string, tripId: string, personId: string): Promise<DeletePersonResult> {
    this.deleteCalls += 1;
    if (!this.ownsTrip(ownerId, tripId)) {
      return { ok: false, reason: "not_found" };
    }
    const person = this.records.get(personId);
    if (!person || person.tripId !== tripId) {
      return { ok: false, reason: "not_found" };
    }
    this.records.delete(personId);
    this.writeCount += 1;
    return { ok: true };
  }

  private ownsTrip(ownerId: string, tripId: string): boolean {
    return this.trips.some((t) => t.id === tripId && t.ownerId === ownerId);
  }

  private peopleOnTrip(tripId: string): PersonRecord[] {
    return [...this.records.values()].filter((p) => p.tripId === tripId);
  }
}
