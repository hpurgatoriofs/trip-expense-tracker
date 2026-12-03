import { describe, expect, it, vi } from "vitest";
import { listPeople, type ListPeopleDeps } from "../../src/services/list-people";
import type { PersonRecord } from "../../src/ports/person-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryPersonStore } from "../fakes/in-memory-person-store";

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
  const logger = new FakeLogger();
  const deps: ListPeopleDeps = {
    session,
    people,
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, session, people, logger };
}

describe("listPeople", () => {
  it("F3.AC7 returns the trip's people oldest first", async () => {
    const { deps, people } = await makeDeps();
    // Stored out of order on purpose, so the result must come from the position, not the insert order.
    people.records.set("p3", person("p3", "trip-a", "Cy", 3));
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));
    people.records.set("p2", person("p2", "trip-a", "Ben", 2));
    people.records.set("px", person("px", "trip-other", "Zed", 1));

    const result = await listPeople(deps, { tripId: "trip-a" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.people.map((p) => p.name)).toEqual(["Ana", "Ben", "Cy"]);
    }
  });

  it("F3.AC13 refuses a request with no session and reads nothing", async () => {
    const { deps, people } = await makeDeps(null);
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));

    const result = await listPeople(deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(people.listCalls).toBe(0);
    expect(result).not.toHaveProperty("people");
  });

  it("F3.AC13 another user's trip gives not_found and no people", async () => {
    const { deps, people } = await makeDeps("user-1");
    people.records.set("p1", person("p1", "trip-other", "Ana", 1));

    const result = await listPeople(deps, { tripId: "trip-other" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(result).not.toHaveProperty("people");
  });

  it("F3.AC15 a failed store read gives an internal error and no people", async () => {
    const { deps, people, logger } = await makeDeps();
    people.records.set("p1", person("p1", "trip-a", "Ana", 1));
    vi.spyOn(people, "listByTrip").mockRejectedValueOnce(new Error("database is locked"));

    const result = await listPeople(deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "internal" });
    expect(result).not.toHaveProperty("people");
    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].level).toBe("error");
    expect(logger.allText()).toContain("trip-a");
    expect(logger.allText()).not.toContain("Ana");
  });
});
