import { describe, expect, it } from "vitest";
import { removePerson, type RemovePersonDeps } from "../../src/services/remove-person";
import { makePersonUsage } from "../../src/services/person-usage";
import type { PersonRecord } from "../../src/ports/person-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryExpenseStore } from "../fakes/in-memory-expense-store";
import { InMemoryPersonStore } from "../fakes/in-memory-person-store";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

function person(id: string, tripId: string, name: string, position: number): PersonRecord {
  return { id, tripId, name, nameKey: name.toLowerCase(), position, addedAt: FIXED_NOW };
}

// Trip "trip-a" (owned by user-1) with people Ana (payer), Ben (participant) and Cy (in no expense).
function makeFixture() {
  const expenses = new InMemoryExpenseStore(
    [{ id: "trip-a", ownerId: "user-1" }],
    [
      { id: "ana", tripId: "trip-a" },
      { id: "ben", tripId: "trip-a" },
      { id: "cy", tripId: "trip-a" },
    ],
  );
  const usage = makePersonUsage({ expenses });
  return { expenses, usage };
}

async function addExpense(expenses: InMemoryExpenseStore, payerId: string, participantId: string) {
  const result = await expenses.add("user-1", "trip-a", {
    id: "e1",
    description: "Dinner",
    amountCents: 1000,
    payerId,
    createdAt: FIXED_NOW,
    participants: [
      { personId: payerId, shareCents: 500 },
      { personId: participantId, shareCents: 500 },
    ],
  });
  if (!result.ok) throw new Error(`setup failed: ${result.reason}`);
}

describe("makePersonUsage", () => {
  it("F4.AC19 reports a payer as in use", async () => {
    const { expenses, usage } = makeFixture();
    await addExpense(expenses, "ana", "ben");

    expect(await usage.isInUse("ana")).toBe(true);
  });

  it("F4.AC19 reports a participant as in use", async () => {
    const { expenses, usage } = makeFixture();
    await addExpense(expenses, "ana", "ben");

    expect(await usage.isInUse("ben")).toBe(true);
  });

  it("F4.AC19 reports a person in no expense as not in use", async () => {
    const { expenses, usage } = makeFixture();
    await addExpense(expenses, "ana", "ben");

    expect(await usage.isInUse("cy")).toBe(false);
  });

  it("F4.AC19 removing a payer is refused and the person stays", async () => {
    const { expenses, usage } = makeFixture();
    await addExpense(expenses, "ana", "ben");

    const session = new FakeSessionStore();
    await session.start("user-1", LOGGED_IN_AT);
    const people = new InMemoryPersonStore([{ id: "trip-a", ownerId: "user-1" }]);
    people.records.set("ana", person("ana", "trip-a", "Ana", 1));
    const logger = new FakeLogger();
    const deps: RemovePersonDeps = { session, people, usage, now: () => FIXED_NOW, logger };

    const result = await removePerson(deps, { tripId: "trip-a", personId: "ana" });

    expect(result).toEqual({ ok: false, error: "in_use" });
    expect(people.records.has("ana")).toBe(true);
    expect(people.writeCount).toBe(0);
  });
});
