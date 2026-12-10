import { describe, expect, it } from "vitest";
import { getSettleUp, type GetSettleUpDeps } from "../../src/services/get-settle-up";
import { deleteExpense } from "../../src/services/delete-expense";
import type { PersonRecord } from "../../src/ports/person-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryExpenseStore } from "../fakes/in-memory-expense-store";
import { InMemoryPaymentStore } from "../fakes/in-memory-payment-store";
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
  deps: GetSettleUpDeps;
  session: FakeSessionStore;
  people: InMemoryPersonStore;
  expenses: InMemoryExpenseStore;
  payments: InMemoryPaymentStore;
  logger: FakeLogger;
};

async function makeSetup(options: { loggedIn?: boolean } = {}): Promise<Setup> {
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
  const payments = new InMemoryPaymentStore(
    TRIPS,
    [
      { id: "sam", tripId: "trip-a" },
      { id: "alex", tripId: "trip-a" },
      { id: "jo", tripId: "trip-a" },
      { id: "lee", tripId: "trip-other" },
    ],
    (tripId) => [...expenses.records.values()].filter((e) => e.tripId === tripId),
  );
  const logger = new FakeLogger();
  const deps: GetSettleUpDeps = {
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

/** Records a payment on trip-a. The recorded payment is accepted as is, so the test sets the state. */
async function recordPayment(
  setup: Setup,
  id: string,
  payerId: string,
  payeeId: string,
  amountCents: number,
): Promise<void> {
  const result = await setup.payments.recordIfCurrent(
    "user-1",
    "trip-a",
    { id, payerId, payeeId, amountCents, createdAt: FIXED_NOW },
    () => true,
  );
  if (!result.ok) {
    throw new Error("seed payment failed");
  }
}

describe("getSettleUp", () => {
  it("F6.AC12 refuses a request with no session and reads nothing", async () => {
    const setup = await makeSetup({ loggedIn: false });
    await seedWorkedExample1(setup);
    const peopleReads = setup.people.listCalls;
    const expenseReads = setup.expenses.listCalls;
    const paymentReads = setup.payments.listCalls;

    const result = await getSettleUp(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(setup.people.listCalls).toBe(peopleReads);
    expect(setup.expenses.listCalls).toBe(expenseReads);
    expect(setup.payments.listCalls).toBe(paymentReads);
  });

  it("F6.AC12 another owner's trip gives not_found and no data", async () => {
    const setup = await makeSetup();
    await seedPeople(setup.people, "trip-other", ["Lee"]);

    const result = await getSettleUp(setup.deps, { tripId: "trip-other" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(result).not.toHaveProperty("suggestions");
    expect(result).not.toHaveProperty("payments");
  });

  it("F6.AC1 lists Jo pays Sam 40.00 and Alex pays Sam 10.00 for worked example 1", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);

    const result = await getSettleUp(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      suggestions: [
        { payerId: "jo", payerName: "Jo", payeeId: "sam", payeeName: "Sam", amountCents: 4000 },
        { payerId: "alex", payerName: "Alex", payeeId: "sam", payeeName: "Sam", amountCents: 1000 },
      ],
      payments: [],
    });
  });

  it("F6.AC3 after a recorded Jo to Sam payment the only suggestion is Alex pays Sam 10.00", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);
    await recordPayment(setup, "jo-sam", "jo", "sam", 4000);

    const result = await getSettleUp(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      suggestions: [
        { payerId: "alex", payerName: "Alex", payeeId: "sam", payeeName: "Sam", amountCents: 1000 },
      ],
      payments: [
        {
          id: "jo-sam",
          payerId: "jo",
          payerName: "Jo",
          payeeId: "sam",
          payeeName: "Sam",
          amountCents: 4000,
          createdAt: FIXED_NOW,
        },
      ],
    });
  });

  it("F6.AC5 once every suggestion is recorded no suggestions remain", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);
    await recordPayment(setup, "jo-sam", "jo", "sam", 4000);
    await recordPayment(setup, "alex-sam", "alex", "sam", 1000);

    const result = await getSettleUp(setup.deps, { tripId: "trip-a" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.suggestions).toEqual([]);
      expect(result.payments.map((p) => p.id)).toEqual(["alex-sam", "jo-sam"]);
    }
  });

  it("F6.AC10 payments are listed newest first", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);
    await recordPayment(setup, "A", "jo", "sam", 1000);
    await recordPayment(setup, "B", "alex", "sam", 500);
    await recordPayment(setup, "C", "jo", "alex", 200);

    const result = await getSettleUp(setup.deps, { tripId: "trip-a" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payments.map((p) => p.id)).toEqual(["C", "B", "A"]);
    }
  });

  it("F6.AC11 a trip with no expenses has no suggestions", async () => {
    const setup = await makeSetup();
    await seedPeople(setup.people, "trip-a", ["Sam", "Alex"]);

    const result = await getSettleUp(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({ ok: true, suggestions: [], payments: [] });
  });

  it("F6.AC13 a payment that now exceeds the debt stays listed, the expense delete is not blocked, and the suggestions show the new direction", async () => {
    const setup = await makeSetup();
    await seedWorkedExample1(setup);
    await recordPayment(setup, "jo-sam", "jo", "sam", 4000);

    // Deleting the taxi leaves Jo owed 10.00 and Sam owed 20.00 more than Alex owes.
    const deleted = await deleteExpense(
      { session: setup.session, expenses: setup.expenses, now: () => FIXED_NOW, logger: setup.logger },
      { tripId: "trip-a", expenseId: "taxi" },
    );
    expect(deleted).toEqual({ ok: true });

    const result = await getSettleUp(setup.deps, { tripId: "trip-a" });

    expect(result).toEqual({
      ok: true,
      suggestions: [
        { payerId: "alex", payerName: "Alex", payeeId: "sam", payeeName: "Sam", amountCents: 2000 },
        { payerId: "alex", payerName: "Alex", payeeId: "jo", payeeName: "Jo", amountCents: 1000 },
      ],
      payments: [
        {
          id: "jo-sam",
          payerId: "jo",
          payerName: "Jo",
          payeeId: "sam",
          payeeName: "Sam",
          amountCents: 4000,
          createdAt: FIXED_NOW,
        },
      ],
    });
  });
});
