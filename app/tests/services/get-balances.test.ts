import { describe, expect, it } from "vitest";
import { getBalances, type GetBalancesDeps } from "../../src/services/get-balances";
import { deleteExpense } from "../../src/services/delete-expense";
import type { PaymentRecord } from "../../src/ports/payment-reader";
import type { PersonRecord } from "../../src/ports/person-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryExpenseStore } from "../fakes/in-memory-expense-store";
import { InMemoryPaymentReader } from "../fakes/in-memory-payment-reader";
import { InMemoryPersonStore } from "../fakes/in-memory-person-store";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

const TRIPS = [
  { id: "trip-a", ownerId: "user-1" },
  { id: "trip-other", ownerId: "user-2" },
];

/** Adds people to a trip in the given order, so the positions are 1, 2, 3 and so on. */
async function seedPeople(people: InMemoryPersonStore, tripId: string, names: string[]): Promise<PersonRecord[]> {
  const ownerId = tripId === "trip-a" ? "user-1" : "user-2";
  const added: PersonRecord[] = [];
  for (const name of names) {
    const result = await people.add(ownerId, tripId, {
      id: name.toLowerCase(),
      name,
      nameKey: name.toLowerCase(),
      addedAt: FIXED_NOW,
    });
    if (!result.ok) {
      throw new Error("seed failed");
    }
    added.push(result.person);
  }
  return added;
}

type Setup = {
  deps: GetBalancesDeps;
  session: FakeSessionStore;
  people: InMemoryPersonStore;
  expenses: InMemoryExpenseStore;
  payments: InMemoryPaymentReader;
  logger: FakeLogger;
};

async function makeSetup(options: { loggedIn?: boolean; payments?: PaymentRecord[] } = {}): Promise<Setup> {
  const session = new FakeSessionStore();
  if (options.loggedIn !== false) {
    await session.start("user-1", LOGGED_IN_AT);
  }
  const people = new InMemoryPersonStore(TRIPS);
  const expenses = new InMemoryExpenseStore(TRIPS, [
    { id: "sam", tripId: "trip-a" },
    { id: "alex", tripId: "trip-a" },
    { id: "jo", tripId: "trip-a" },
    { id: "lee", tripId: "trip-other" },
  ]);
  const payments = new InMemoryPaymentReader(TRIPS, options.payments ?? []);
  const logger = new FakeLogger();
  const deps: GetBalancesDeps = {
    session,
    people,
    expenses,
    payments,
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, session, people, expenses, payments, logger };
}

/** Worked example 1: Sam paid 90.00 for dinner, Alex paid 30.00 for a taxi, both shared three ways. */
async function seedWorkedExample1(setup: Setup): Promise<void> {
  await seedPeople(setup.people, "trip-a", ["Sam", "Alex", "Jo"]);
  await setup.expenses.add("user-1", "trip-a", {
    id: "dinner",
    description: "Dinner",
    amountCents: 9000,
    payerId: "sam",
    createdAt: FIXED_NOW,
    participants: [
      { personId: "sam", shareCents: 3000 },
      { personId: "alex", shareCents: 3000 },
      { personId: "jo", shareCents: 3000 },
    ],
  });
  await setup.expenses.add("user-1", "trip-a", {
    id: "taxi",
    description: "Taxi",
    amountCents: 3000,
    payerId: "alex",
    createdAt: FIXED_NOW,
    participants: [
      { personId: "sam", shareCents: 1000 },
      { personId: "alex", shareCents: 1000 },
      { personId: "jo", shareCents: 1000 },
    ],
  });
}

describe("getBalances", () => {
  it("F5.AC11 refuses a request with no session and reads nothing", async () => {
    const setup = await makeSetup({ loggedIn: false });
    await seedWorkedExample1(setup);
    const peopleReads = setup.people.listCalls;
    const expenseReads = setup.expenses.listCalls;
    const paymentReads = setup.payments.listCalls;

    const result = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(setup.people.listCalls).toBe(peopleReads);
    expect(setup.expenses.listCalls).toBe(expenseReads);
    expect(setup.payments.listCalls).toBe(paymentReads);
  });

  it("F5.AC11 another owner's trip gives not_found and no balances", async () => {
    const setup = await makeSetup();
    await seedPeople(setup.people, "trip-other", ["Lee"]);

    const result = await getBalances(setup.deps, { tripId: "trip-other" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(result).not.toHaveProperty("balances");
  });

  it("F5.AC6 a trip with people and no expenses shows every person settled", async () => {
    const setup = await makeSetup();
    await seedPeople(setup.people, "trip-a", ["Sam", "Alex"]);

    const result = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      balances: [
        { id: "sam", name: "Sam", balanceCents: 0 },
        { id: "alex", name: "Alex", balanceCents: 0 },
      ],
    });
  });

  it("F5.AC7 the rows follow the order people were added", async () => {
    const setup = await makeSetup();
    await seedPeople(setup.people, "trip-a", ["Sam", "Alex", "Jo"]);

    const result = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.balances.map((row) => row.name)).toEqual(["Sam", "Alex", "Jo"]);
    }
  });

  it("F5.AC8 a payment from the payment reader is included in the balances", async () => {
    const setup = await makeSetup({
      payments: [
        {
          id: "pay-1",
          tripId: "trip-a",
          payerId: "jo",
          payeeId: "sam",
          amountCents: 4000,
          createdAt: FIXED_NOW,
        },
      ],
    });
    await seedWorkedExample1(setup);

    const result = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      balances: [
        { id: "sam", name: "Sam", balanceCents: 1000 },
        { id: "alex", name: "Alex", balanceCents: -1000 },
        { id: "jo", name: "Jo", balanceCents: 0 },
      ],
    });
  });

  it("F5.AC9 after deleteExpense, the next request leaves that expense out", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);

    const before = await getBalances(setup.deps, { tripId: "trip-a" });
    const deleted = await deleteExpense(
      { session: setup.session, expenses: setup.expenses, now: () => FIXED_NOW, logger: setup.logger },
      { tripId: "trip-a", expenseId: "dinner" },
    );
    const after = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(before.ok && before.balances.map((row) => row.balanceCents)).toEqual([5000, -1000, -4000]);
    expect(deleted).toEqual({ ok: true });
    expect(after).toEqual({
      ok: true,
      balances: [
        { id: "sam", name: "Sam", balanceCents: -1000 },
        { id: "alex", name: "Alex", balanceCents: 2000 },
        { id: "jo", name: "Jo", balanceCents: -1000 },
      ],
    });
  });

  it("F5.AC10 a trip with no people returns an empty list", async () => {
    const setup = await makeSetup();

    const result = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: true, balances: [] });
  });

  it("F5.AC5 a person in no expense is settled in the returned rows", async () => {
    const setup = await makeSetup();
    await seedPeople(setup.people, "trip-a", ["Sam", "Alex", "Jo"]);
    await setup.expenses.add("user-1", "trip-a", {
      id: "snacks",
      description: "Snacks",
      amountCents: 2000,
      payerId: "sam",
      createdAt: FIXED_NOW,
      participants: [
        { personId: "sam", shareCents: 1000 },
        { personId: "alex", shareCents: 1000 },
      ],
    });

    const result = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      balances: [
        { id: "sam", name: "Sam", balanceCents: 1000 },
        { id: "alex", name: "Alex", balanceCents: -1000 },
        { id: "jo", name: "Jo", balanceCents: 0 },
      ],
    });
  });

  it("F5.AC1 returns Sam 50.00 owed, Alex 10.00 owing and Jo 40.00 owing for worked example 1", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);

    const result = await getBalances(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      balances: [
        { id: "sam", name: "Sam", balanceCents: 5000 },
        { id: "alex", name: "Alex", balanceCents: -1000 },
        { id: "jo", name: "Jo", balanceCents: -4000 },
      ],
    });
  });

  it("F5.AC11 a failed store read gives an internal error and no balances", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);
    const failingExpenses = new InMemoryExpenseStore(TRIPS, []);
    failingExpenses.listByTrip = async () => {
      throw new Error("database is down");
    };
    const deps: GetBalancesDeps = { ...setup.deps, expenses: failingExpenses };

    const result = await getBalances(deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "internal" });
    expect(result).not.toHaveProperty("balances");
    expect(setup.logger.entries).toHaveLength(1);
    expect(setup.logger.entries[0].level).toBe("error");
    expect(setup.logger.allText()).toContain("trip-a");
    expect(setup.logger.allText()).not.toContain("Sam");
    expect(setup.logger.allText()).not.toContain("90");
  });
});
