import { describe, expect, it, vi } from "vitest";
import { removePerson, type RemovePersonDeps } from "../../src/services/remove-person";
import type { PersonRecord } from "../../src/ports/person-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryPersonStore } from "../fakes/in-memory-person-store";
import { InMemoryPersonUsage } from "../fakes/in-memory-person-usage";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

function person(id: string, tripId: string, name: string, position: number): PersonRecord {
  return { id, tripId, name, nameKey: name.toLowerCase(), position, addedAt: FIXED_NOW };
}

async function makeDeps(userId: string | null = "user-1") {
  const session = new FakeSessionStore();
  if (userId !== null) {
    await session.start(userId, LOGGED_IN_AT);
  }
  const people = new InMemoryPersonStore([
    { id: "trip-a", ownerId: "user-1" },
    { id: "trip-other", ownerId: "user-2" },
  ]);
  const usage = new InMemoryPersonUsage();
  const logger = new FakeLogger();
  const deps: RemovePersonDeps = {
    session,
    people,
    usage,
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, session, people, usage, logger };
}

describe("removePerson", () => {
  it("F3.AC9 removes a person in no expense or payment", async () => {
    const { deps, people, usage, logger } = await makeDeps();
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));

    const result = await removePerson(deps, { tripId: "trip-a", personId: "p1" });

    expect(result).toEqual({ ok: true });
    expect(usage.checkCalls).toBe(1);
    expect(people.records.has("p1")).toBe(false);
    expect(people.writeCount).toBe(1);
    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].message).toBe("person removed");
    expect(logger.allText()).toContain("trip-a");
    expect(logger.allText()).toContain("p1");
    expect(logger.allText()).toContain("user-1");
    expect(logger.allText()).not.toContain("Ana");
  });

  it("F3.AC16 a person already removed gives not_found and writes nothing", async () => {
    const { deps, people, usage } = await makeDeps();
    people.records.set("p2", person("p2", "trip-a", "Ben", 2));

    const result = await removePerson(deps, { tripId: "trip-a", personId: "gone" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(usage.checkCalls).toBe(0);
    expect(people.deleteCalls).toBe(0);
    expect(people.writeCount).toBe(0);
    expect(people.records.has("p2")).toBe(true);
  });

  it("F3.AC10 refuses removal of a payer or participant and keeps the person", async () => {
    const { deps, people, usage } = await makeDeps();
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));
    usage.inUse.add("p1");

    const result = await removePerson(deps, { tripId: "trip-a", personId: "p1" });

    expect(result).toEqual({ ok: false, error: "in_use" });
    expect(people.deleteCalls).toBe(0);
    expect(people.writeCount).toBe(0);
    expect(people.records.has("p1")).toBe(true);
  });

  it("F3.AC10 passes the store's in_use result through and keeps the person", async () => {
    const { deps, people, usage } = await makeDeps();
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));
    // The usage check says no, but the database refuses the delete (the F3.R9 race guard).
    vi.spyOn(people, "deleteForOwner").mockResolvedValueOnce({ ok: false, reason: "in_use" });

    const result = await removePerson(deps, { tripId: "trip-a", personId: "p1" });

    expect(usage.checkCalls).toBe(1);
    expect(result).toEqual({ ok: false, error: "in_use" });
    expect(people.records.has("p1")).toBe(true);
  });

  it("F3.AC11 refuses removal of a payment's payer or payee and keeps the person", async () => {
    const { deps, people, usage } = await makeDeps();
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));
    // The usage port covers expenses and payments alike; here the person is a payment payee.
    usage.inUse.add("p1");

    const result = await removePerson(deps, { tripId: "trip-a", personId: "p1" });

    expect(result).toEqual({ ok: false, error: "in_use" });
    expect(people.deleteCalls).toBe(0);
    expect(people.records.has("p1")).toBe(true);
  });

  it("F3.AC13 refuses a request with no session and removes nothing", async () => {
    const { deps, people, usage } = await makeDeps(null);
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));

    const result = await removePerson(deps, { tripId: "trip-a", personId: "p1" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(usage.checkCalls).toBe(0);
    expect(people.deleteCalls).toBe(0);
    expect(people.writeCount).toBe(0);
    expect(people.records.has("p1")).toBe(true);
  });

  it("F3.AC13 another user's person gives not_found and nothing is removed", async () => {
    const { deps, people, usage } = await makeDeps("user-1");
    people.records.set("p9", person("p9", "trip-other", "Zed", 1));

    const result = await removePerson(deps, { tripId: "trip-other", personId: "p9" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(usage.checkCalls).toBe(0);
    expect(people.writeCount).toBe(0);
    expect(people.records.has("p9")).toBe(true);
  });
});
