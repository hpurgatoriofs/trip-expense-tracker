import { describe, expect, it } from "vitest";
import { addExpense, type AddExpenseDeps, type AddExpenseInput } from "../../src/services/add-expense";
import type { ExpenseRecord } from "../../src/ports/expense-store";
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

// People in the order they were added. Sam, Alex and Jo are on trip-a; Kim is on trip-b;
// Lee is on trip-other.
const PEOPLE_SEEDS: { id: string; tripId: string; name: string; position: number }[] = [
  { id: "sam", tripId: "trip-a", name: "Sam", position: 1 },
  { id: "alex", tripId: "trip-a", name: "Alex", position: 2 },
  { id: "jo", tripId: "trip-a", name: "Jo", position: 3 },
  { id: "kim", tripId: "trip-b", name: "Kim", position: 1 },
  { id: "lee", tripId: "trip-other", name: "Lee", position: 1 },
];

/** A store whose add always throws, to test the internal error path. */
class ThrowingExpenseStore extends InMemoryExpenseStore {
  override async add(): Promise<never> {
    throw new Error("disk gone");
  }
}

async function makeDeps(userId = "user-1", options: { expensesThrow?: boolean } = {}) {
  const session = new FakeSessionStore();
  await session.start(userId, LOGGED_IN_AT);

  const people = new InMemoryPersonStore(TRIPS);
  for (const seed of PEOPLE_SEEDS) {
    const record: PersonRecord = {
      id: seed.id,
      tripId: seed.tripId,
      name: seed.name,
      nameKey: seed.name.toLowerCase(),
      position: seed.position,
      addedAt: FIXED_NOW,
    };
    people.records.set(record.id, record);
  }

  const expenses = options.expensesThrow
    ? new ThrowingExpenseStore(TRIPS, PEOPLE_SEEDS)
    : new InMemoryExpenseStore(TRIPS, PEOPLE_SEEDS);

  const logger = new FakeLogger();
  let counter = 0;
  const deps: AddExpenseDeps = {
    session,
    expenses,
    people,
    newId: () => `expense-${++counter}`,
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, session, people, expenses, logger };
}

function validInput(overrides: Partial<AddExpenseInput> = {}): AddExpenseInput {
  return {
    tripId: "trip-a",
    description: "Dinner",
    amount: "10.00",
    payerId: "sam",
    participantIds: ["sam", "alex", "jo"],
    ...overrides,
  };
}

function storedOnTrip(expenses: InMemoryExpenseStore, tripId: string): ExpenseRecord[] {
  return [...expenses.records.values()].filter((e) => e.tripId === tripId);
}

describe("addExpense", () => {
  it("F4.AC1 saves a valid expense on the trip", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ amount: "12.50" }));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.expense.tripId).toBe("trip-a");
      expect(result.expense.description).toBe("Dinner");
      expect(result.expense.amountCents).toBe(1250);
      expect(result.expense.payerId).toBe("sam");
      expect(result.expense.createdAt).toEqual(FIXED_NOW);
      expect(result.payerName).toBe("Sam");
    }
    expect(expenses.writeCount).toBe(1);
    const stored = storedOnTrip(expenses, "trip-a");
    expect(stored).toHaveLength(1);
    expect(stored[0].amountCents).toBe(1250);
  });

  it("F4.AC2 writes nothing for a blank description", async () => {
    const { deps, expenses } = await makeDeps();

    const blank = await addExpense(deps, validInput({ description: "   " }));
    const missing = await addExpense(deps, validInput({ description: undefined }));

    expect(blank).toEqual({ ok: false, error: "blank_description" });
    expect(missing).toEqual({ ok: false, error: "blank_description" });
    expect(expenses.writeCount).toBe(0);
    expect(expenses.records.size).toBe(0);
  });

  it("F4.AC3 writes nothing for a description over 100 characters", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ description: "a".repeat(101) }));

    expect(result).toEqual({ ok: false, error: "description_too_long" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC4 saves the trimmed description", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ description: "  Lunch  " }));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.expense.description).toBe("Lunch");
    }
    expect(storedOnTrip(expenses, "trip-a").map((e) => e.description)).toEqual(["Lunch"]);
  });

  it("F4.AC5 writes nothing for an amount of zero", async () => {
    const { deps, expenses } = await makeDeps();

    const zero = await addExpense(deps, validInput({ amount: "0" }));
    const zeroDecimals = await addExpense(deps, validInput({ amount: "0.00" }));

    expect(zero).toEqual({ ok: false, error: "invalid_amount" });
    expect(zeroDecimals).toEqual({ ok: false, error: "invalid_amount" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC6 writes nothing for three decimal places", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ amount: "10.005" }));

    expect(result).toEqual({ ok: false, error: "too_many_decimals" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC7 writes nothing above 1,000,000.00", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ amount: "1000000.01" }));

    expect(result).toEqual({ ok: false, error: "amount_too_large" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC24 writes nothing for an amount with a comma", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ amount: "1,000.00" }));

    expect(result).toEqual({ ok: false, error: "amount_comma" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC8 refuses a missing payer and writes nothing", async () => {
    const { deps, expenses } = await makeDeps();

    const missing = await addExpense(deps, validInput({ payerId: undefined }));
    const empty = await addExpense(deps, validInput({ payerId: "" }));

    expect(missing).toEqual({ ok: false, error: "payer_required" });
    expect(empty).toEqual({ ok: false, error: "payer_required" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC9 refuses an empty participant list and writes nothing", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ participantIds: [] }));

    expect(result).toEqual({ ok: false, error: "participants_required" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC10 saves an expense whose payer is not a participant", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ payerId: "sam", participantIds: ["alex", "jo"] }));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.expense.payerId).toBe("sam");
      expect(result.expense.participants.map((p) => p.personId)).toEqual(["alex", "jo"]);
    }
    expect(expenses.writeCount).toBe(1);
  });

  it("F4.AC11 stores the shares 3.34, 3.33 and 3.33 for 10.00", async () => {
    const { deps, expenses } = await makeDeps();

    // Participants are given out of trip order, with a duplicate. Shares follow trip order (Sam, Alex, Jo).
    const result = await addExpense(
      deps,
      validInput({ amount: "10.00", participantIds: ["jo", "sam", "jo", "alex"] }),
    );

    expect(result.ok).toBe(true);
    const stored = storedOnTrip(expenses, "trip-a")[0];
    expect(stored.participants).toEqual([
      { personId: "sam", shareCents: 334 },
      { personId: "alex", shareCents: 333 },
      { personId: "jo", shareCents: 333 },
    ]);
    const total = stored.participants.reduce((sum, p) => sum + p.shareCents, 0);
    expect(total).toBe(1000);
  });

  it("F4.AC14 saves two expenses with the same description", async () => {
    const { deps, expenses } = await makeDeps();

    const first = await addExpense(deps, validInput({ description: "Taxi" }));
    const second = await addExpense(deps, validInput({ description: "Taxi", amount: "4.00" }));

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(storedOnTrip(expenses, "trip-a").map((e) => e.description)).toEqual(["Taxi", "Taxi"]);
    expect(expenses.writeCount).toBe(2);
  });

  it("F4.AC18 refuses a payer who is not on this trip and writes nothing", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ payerId: "kim" }));

    expect(result).toEqual({ ok: false, error: "person_not_on_trip" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC18 refuses a participant who is not on this trip and writes nothing", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ participantIds: ["sam", "kim"] }));

    expect(result).toEqual({ ok: false, error: "person_not_on_trip" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC18 refuses a person id that does not exist and writes nothing", async () => {
    const { deps, expenses } = await makeDeps();

    const result = await addExpense(deps, validInput({ participantIds: ["ghost"] }));

    expect(result).toEqual({ ok: false, error: "person_not_on_trip" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC21 refuses a request with no session and writes nothing", async () => {
    const { deps, session, expenses } = await makeDeps();
    session.session = null;

    const result = await addExpense(deps, validInput());

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(expenses.writeCount).toBe(0);
    expect(expenses.listCalls).toBe(0);
  });

  it("F4.AC21 a trip owned by another user gives not_found and writes nothing", async () => {
    const { deps, expenses } = await makeDeps("user-1");

    const result = await addExpense(deps, validInput({ tripId: "trip-other" }));

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(expenses.writeCount).toBe(0);
  });

  it("F4.AC1 a failed save gives an internal error and saves nothing", async () => {
    const { deps, expenses, logger } = await makeDeps("user-1", { expensesThrow: true });

    const result = await addExpense(deps, validInput({ description: "Secret dinner" }));

    expect(result).toEqual({ ok: false, error: "internal" });
    expect(expenses.writeCount).toBe(0);
    expect(logger.allText()).not.toContain("Secret dinner");
  });

  it("F4.AC1 logs the ids on success and never the description or the amount", async () => {
    const { deps, logger } = await makeDeps();

    const result = await addExpense(deps, validInput({ description: "Secret dinner", amount: "99.99" }));

    expect(result.ok).toBe(true);
    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].message).toBe("expense added");
    expect(logger.allText()).toContain("trip-a");
    expect(logger.allText()).toContain("user-1");
    expect(logger.allText()).not.toContain("Secret dinner");
    expect(logger.allText()).not.toContain("99.99");
    expect(logger.allText()).not.toContain("9999");
  });
});
