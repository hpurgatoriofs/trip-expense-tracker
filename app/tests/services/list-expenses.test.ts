import { describe, expect, it } from "vitest";
import { addExpense, type AddExpenseDeps } from "../../src/services/add-expense";
import { listExpenses, type ListExpensesDeps } from "../../src/services/list-expenses";
import type { ExpenseRecord, ExpenseStore } from "../../src/ports/expense-store";
import type { PersonRecord } from "../../src/ports/person-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryExpenseStore } from "../fakes/in-memory-expense-store";
import { InMemoryPersonStore } from "../fakes/in-memory-person-store";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

const TRIPS = [
  { id: "trip-a", ownerId: "user-1" },
  { id: "trip-b", ownerId: "user-1" },
  { id: "trip-other", ownerId: "user-2" },
];

const PEOPLE_SEEDS: { id: string; tripId: string; name: string; position: number }[] = [
  { id: "sam", tripId: "trip-a", name: "Sam", position: 1 },
  { id: "alex", tripId: "trip-a", name: "Alex", position: 2 },
  { id: "kim", tripId: "trip-b", name: "Kim", position: 1 },
  { id: "lee", tripId: "trip-other", name: "Lee", position: 1 },
];

function expenseRecord(
  id: string,
  tripId: string,
  payerId: string,
  createdAt: string,
  position: number,
  amountCents = 1000,
): ExpenseRecord {
  return {
    id,
    tripId,
    description: `Expense ${id}`,
    amountCents,
    payerId,
    createdAt: new Date(createdAt),
    position,
    participants: [{ personId: payerId, shareCents: amountCents }],
  };
}

/** A store whose listByTrip always throws, to test the internal error path. */
class ThrowingListExpenseStore extends InMemoryExpenseStore {
  override async listByTrip(): Promise<never> {
    throw new Error("disk gone");
  }
}

/** A people store whose listByTrip always throws, to test the internal error path for names. */
class ThrowingPersonStore extends InMemoryPersonStore {
  override async listByTrip(): Promise<PersonRecord[] | null> {
    throw new Error("people gone");
  }
}

async function makeDeps(
  userId: string | null = "user-1",
  options: { expensesThrow?: boolean; peopleThrow?: boolean } = {},
) {
  const session = new FakeSessionStore();
  if (userId !== null) {
    await session.start(userId, LOGGED_IN_AT);
  }

  const people: InMemoryPersonStore = options.peopleThrow
    ? new ThrowingPersonStore(TRIPS)
    : new InMemoryPersonStore(TRIPS);
  for (const seed of PEOPLE_SEEDS) {
    people.records.set(seed.id, {
      id: seed.id,
      tripId: seed.tripId,
      name: seed.name,
      nameKey: seed.name.toLowerCase(),
      position: seed.position,
      addedAt: FIXED_NOW,
    });
  }

  const expenses: InMemoryExpenseStore = options.expensesThrow
    ? new ThrowingListExpenseStore(TRIPS, PEOPLE_SEEDS)
    : new InMemoryExpenseStore(TRIPS, PEOPLE_SEEDS);

  const logger = new FakeLogger();
  const deps: ListExpensesDeps = {
    session,
    expenses: expenses as ExpenseStore,
    people,
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, session, people, expenses, logger };
}

describe("listExpenses", () => {
  it("F4.AC1 a newly added expense is listed first", async () => {
    const { deps, expenses, people, session, logger } = await makeDeps();
    expenses.records.set("old", expenseRecord("old", "trip-a", "sam", "2025-12-31T10:00:00.000Z", 1));

    let counter = 0;
    const addDeps: AddExpenseDeps = {
      session,
      expenses,
      people: people,
      newId: () => `new-${++counter}`,
      now: () => new Date("2026-01-02T09:00:00.000Z"),
      logger,
    };
    const added = await addExpense(addDeps, {
      tripId: "trip-a",
      description: "Dinner",
      amount: "12.00",
      payerId: "alex",
      participantIds: ["sam", "alex"],
    });
    expect(added.ok).toBe(true);

    const result = await listExpenses(deps, { tripId: "trip-a" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.expenses[0]?.id).toBe("new-1");
      expect(result.expenses[0]?.description).toBe("Dinner");
      expect(result.expenses).toHaveLength(2);
    }
  });

  it("F4.AC15 returns only this trip's expenses with payer names", async () => {
    const { deps, expenses } = await makeDeps();
    expenses.records.set("a1", expenseRecord("a1", "trip-a", "sam", "2026-01-01T10:00:00.000Z", 1, 1050));
    expenses.records.set("a2", expenseRecord("a2", "trip-a", "alex", "2026-01-01T11:00:00.000Z", 2, 300));
    expenses.records.set("b1", expenseRecord("b1", "trip-b", "kim", "2026-01-01T12:00:00.000Z", 1));

    const result = await listExpenses(deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      expenses: [
        {
          id: "a2",
          description: "Expense a2",
          amountCents: 300,
          payerId: "alex",
          payerName: "Alex",
          addedAt: "2026-01-01T11:00:00.000Z",
        },
        {
          id: "a1",
          description: "Expense a1",
          amountCents: 1050,
          payerId: "sam",
          payerName: "Sam",
          addedAt: "2026-01-01T10:00:00.000Z",
        },
      ],
    });
  });

  it("F4.AC15 returns them newest first", async () => {
    const { deps, expenses } = await makeDeps();
    // Stored out of order on purpose, so the result must come from the added time.
    expenses.records.set("mid", expenseRecord("mid", "trip-a", "sam", "2026-01-02T00:00:00.000Z", 2));
    expenses.records.set("early", expenseRecord("early", "trip-a", "sam", "2026-01-01T00:00:00.000Z", 1));
    expenses.records.set("late", expenseRecord("late", "trip-a", "sam", "2026-01-03T00:00:00.000Z", 3));

    const result = await listExpenses(deps, { tripId: "trip-a" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.expenses.map((e) => e.id)).toEqual(["late", "mid", "early"]);
    }
  });

  it("F4.AC21 refuses a request with no session and reads nothing", async () => {
    const { deps, expenses, people } = await makeDeps(null);
    expenses.records.set("a1", expenseRecord("a1", "trip-a", "sam", "2026-01-01T10:00:00.000Z", 1));

    const result = await listExpenses(deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(result).not.toHaveProperty("expenses");
    expect(expenses.listCalls).toBe(0);
    expect(people.listCalls).toBe(0);
  });

  it("F4.AC21 another user's trip gives not_found and no expenses", async () => {
    const { deps, expenses } = await makeDeps("user-1");
    expenses.records.set("x1", expenseRecord("x1", "trip-other", "lee", "2026-01-01T10:00:00.000Z", 1));

    const result = await listExpenses(deps, { tripId: "trip-other" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(result).not.toHaveProperty("expenses");
  });

  it("F4.AC15 a failed store read gives an internal error and no expenses", async () => {
    const { deps, logger } = await makeDeps("user-1", { expensesThrow: true });

    const result = await listExpenses(deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "internal" });
    expect(result).not.toHaveProperty("expenses");
    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0]?.level).toBe("error");
  });

  it("F4.AC27 a failed list read gives internal and no expenses for the failed state", async () => {
    const { deps } = await makeDeps("user-1", { peopleThrow: true });
    const result = await listExpenses(deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "internal" });
    expect(result).not.toHaveProperty("expenses");
  });
});
