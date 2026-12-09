import { describe, expect, it, vi } from "vitest";
import { addPerson, type AddPersonDeps } from "../../src/services/add-person";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryPersonStore } from "../fakes/in-memory-person-store";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

async function makeDeps(userId = "user-1") {
  const session = new FakeSessionStore();
  await session.start(userId, LOGGED_IN_AT);
  const people = new InMemoryPersonStore([
    { id: "trip-a", ownerId: "user-1" },
    { id: "trip-b", ownerId: "user-1" },
    { id: "trip-other", ownerId: "user-2" },
  ]);
  const logger = new FakeLogger();
  let counter = 0;
  const deps: AddPersonDeps = {
    session,
    people,
    now: () => FIXED_NOW,
    newId: () => `person-${++counter}`,
    logger,
  };
  return { deps, session, people, logger };
}

describe("addPerson", () => {
  it("F3.AC1 saves a valid name as the last person on the trip", async () => {
    const { deps, people } = await makeDeps();

    const first = await addPerson(deps, { tripId: "trip-a", name: "Ana" });
    const second = await addPerson(deps, { tripId: "trip-a", name: "Ben" });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.person.name).toBe("Ben");
      expect(second.person.position).toBe(2);
      expect(second.person.tripId).toBe("trip-a");
    }
    expect(people.writeCount).toBe(2);
  });

  it("F3.AC1 logs the ids and never the name", async () => {
    const { deps, logger } = await makeDeps();

    const result = await addPerson(deps, { tripId: "trip-a", name: "Ana Secret" });

    expect(result.ok).toBe(true);
    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].message).toBe("person added");
    expect(logger.allText()).toContain("trip-a");
    expect(logger.allText()).toContain("user-1");
    expect(logger.allText()).not.toContain("Ana Secret");
  });

  it("F3.AC2 writes nothing for a blank name", async () => {
    const { deps, people, logger } = await makeDeps();

    const blank = await addPerson(deps, { tripId: "trip-a", name: "   " });
    const missing = await addPerson(deps, { tripId: "trip-a", name: undefined });

    expect(blank).toEqual({ ok: false, error: "blank_name" });
    expect(missing).toEqual({ ok: false, error: "blank_name" });
    expect(people.writeCount).toBe(0);
    expect(people.records.size).toBe(0);
    expect(logger.entries).toHaveLength(0);
  });

  it("F3.AC3 writes nothing for a name over 50 characters", async () => {
    const { deps, people } = await makeDeps();

    const result = await addPerson(deps, { tripId: "trip-a", name: "a".repeat(51) });

    expect(result).toEqual({ ok: false, error: "name_too_long" });
    expect(people.writeCount).toBe(0);
  });

  it("F3.AC4 saves the trimmed name", async () => {
    const { deps, people } = await makeDeps();

    const result = await addPerson(deps, { tripId: "trip-a", name: "  Sam  " });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.person.name).toBe("Sam");
    }
    const stored = [...people.records.values()];
    expect(stored.map((p) => p.name)).toEqual(["Sam"]);
  });

  it("F3.AC5 refuses \"sam\" and \"Sam \" when \"Sam\" is on the trip and writes nothing", async () => {
    const { deps, people } = await makeDeps();
    await addPerson(deps, { tripId: "trip-a", name: "Sam" });

    const lower = await addPerson(deps, { tripId: "trip-a", name: "sam" });
    const trailing = await addPerson(deps, { tripId: "trip-a", name: "Sam " });

    expect(lower.ok).toBe(false);
    expect(trailing.ok).toBe(false);
    expect(people.writeCount).toBe(1);
    expect(people.records.size).toBe(1);
  });

  it("F3.AC5 the refusal gives the stored name, not the typed one", async () => {
    const { deps } = await makeDeps();
    await addPerson(deps, { tripId: "trip-a", name: "Sam" });

    const result = await addPerson(deps, { tripId: "trip-a", name: "sam " });

    expect(result).toEqual({ ok: false, error: "name_taken", existingName: "Sam" });
  });

  it("F3.AC6 saves Sam on a second trip while Sam is on the first", async () => {
    const { deps, people } = await makeDeps();
    await addPerson(deps, { tripId: "trip-a", name: "Sam" });

    const result = await addPerson(deps, { tripId: "trip-b", name: "Sam" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.person.tripId).toBe("trip-b");
      expect(result.person.position).toBe(1);
    }
    expect(people.writeCount).toBe(2);
  });

  it("F3.AC12 saves another person when the trip already has many", async () => {
    const { deps, people } = await makeDeps();
    for (let i = 1; i <= 30; i += 1) {
      const seeded = await addPerson(deps, { tripId: "trip-a", name: `Person ${i}` });
      expect(seeded.ok).toBe(true);
    }

    const result = await addPerson(deps, { tripId: "trip-a", name: "Latecomer" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.person.position).toBe(31);
    }
    expect(people.writeCount).toBe(31);
  });

  it("F3.AC13 refuses a request with no session and writes nothing", async () => {
    const { deps, session, people, logger } = await makeDeps();
    const addSpy = vi.spyOn(people, "add");
    await session.end();

    const result = await addPerson(deps, { tripId: "trip-a", name: "Ana" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(addSpy).not.toHaveBeenCalled();
    expect(people.writeCount).toBe(0);
    expect(logger.entries).toHaveLength(0);
  });

  it("F3.AC13 a trip owned by another user gives not_found and writes nothing", async () => {
    const { deps, people, logger } = await makeDeps("user-1");

    const result = await addPerson(deps, { tripId: "trip-other", name: "Ana" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(people.writeCount).toBe(0);
    expect(people.records.size).toBe(0);
    expect(logger.entries).toHaveLength(0);
  });
});
