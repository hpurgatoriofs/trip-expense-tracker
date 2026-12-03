import { describe, expect, it } from "vitest";
import { deleteExpense, type DeleteExpenseDeps } from "../../src/services/delete-expense";
import type { ExpenseRecord } from "../../src/ports/expense-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryExpenseStore } from "../fakes/in-memory-expense-store";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

const TRIPS = [
  { id: "trip-a", ownerId: "user-1" },
  { id: "trip-other", ownerId: "user-2" },
];

const PEOPLE_SEEDS = [
  { id: "sam", tripId: "trip-a" },
  { id: "lee", tripId: "trip-other" },
];

function expenseRecord(id: string, tripId: string, payerId: string): ExpenseRecord {
  return {
    id,
    tripId,
    description: `Expense ${id}`,
    amountCents: 1000,
    payerId,
    createdAt: FIXED_NOW,
    position: 1,
    participants: [{ personId: payerId, shareCents: 1000 }],
  };
}

async function makeDeps(userId: string | null = "user-1") {
  const session = new FakeSessionStore();
  if (userId !== null) {
    await session.start(userId, LOGGED_IN_AT);
  }
  const expenses = new InMemoryExpenseStore(TRIPS, PEOPLE_SEEDS);
  const logger = new FakeLogger();
  const deps: DeleteExpenseDeps = {
    session,
    expenses,
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, expenses, logger };
}

describe("deleteExpense", () => {
  it("F4.AC17 removes the expense", async () => {
    const { deps, expenses, logger } = await makeDeps();
    expenses.records.set("e1", expenseRecord("e1", "trip-a", "sam"));

    const result = await deleteExpense(deps, { tripId: "trip-a", expenseId: "e1" });

    expect(result).toEqual({ ok: true });
    expect(expenses.records.has("e1")).toBe(false);
    expect(logger.entries.map((e) => e.message)).toEqual(["expense deleted"]);
    expect(logger.allText()).not.toContain("Expense e1");
  });

  it("F4.AC17 a second delete of the same expense gives not_found", async () => {
    const { deps, expenses } = await makeDeps();
    expenses.records.set("e1", expenseRecord("e1", "trip-a", "sam"));

    const first = await deleteExpense(deps, { tripId: "trip-a", expenseId: "e1" });
    const second = await deleteExpense(deps, { tripId: "trip-a", expenseId: "e1" });

    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: false, error: "not_found" });
    expect(expenses.writeCount).toBe(1);
  });

  it("F4.AC21 refuses a request with no session and deletes nothing", async () => {
    const { deps, expenses } = await makeDeps(null);
    expenses.records.set("e1", expenseRecord("e1", "trip-a", "sam"));

    const result = await deleteExpense(deps, { tripId: "trip-a", expenseId: "e1" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(expenses.deleteCalls).toBe(0);
    expect(expenses.records.has("e1")).toBe(true);
  });

  it("F4.AC21 another user's expense gives not_found and nothing is deleted", async () => {
    const { deps, expenses, logger } = await makeDeps("user-1");
    expenses.records.set("x1", expenseRecord("x1", "trip-other", "lee"));

    const result = await deleteExpense(deps, { tripId: "trip-other", expenseId: "x1" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(expenses.writeCount).toBe(0);
    expect(expenses.records.has("x1")).toBe(true);
    expect(logger.entries).toHaveLength(0);
  });
});
