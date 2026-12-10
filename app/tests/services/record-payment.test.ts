import { describe, expect, it } from "vitest";
import { recordPayment, type RecordPaymentDeps } from "../../src/services/record-payment";
import type { ExpenseRecord } from "../../src/ports/expense-store";
import { FakeLogger } from "../fakes/fake-logger";
import { FakeSessionStore } from "../fakes/fake-session-store";
import { InMemoryPaymentStore } from "../fakes/in-memory-payment-store";

const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");
const LOGGED_IN_AT = "2026-01-01T00:00:00.000Z";

const TRIPS = [
  { id: "trip-a", ownerId: "user-1" },
  { id: "trip-other", ownerId: "user-2" },
];

const PEOPLE = [
  { id: "sam", tripId: "trip-a" },
  { id: "alex", tripId: "trip-a" },
  { id: "jo", tripId: "trip-a" },
  { id: "lee", tripId: "trip-other" },
];

/**
 * Worked example 1 (product.md): Sam paid 50.00 for an expense shared by Jo (40.00) and Alex (10.00).
 * Balances: Sam +50.00, Jo -40.00, Alex -10.00. Suggestions: Jo pays Sam 40.00, Alex pays Sam 10.00.
 */
function workedExampleExpense(): ExpenseRecord {
  return {
    id: "e1",
    tripId: "trip-a",
    description: "Dinner",
    amountCents: 5000,
    payerId: "sam",
    createdAt: FIXED_NOW,
    position: 1,
    participants: [
      { personId: "jo", shareCents: 4000 },
      { personId: "alex", shareCents: 1000 },
    ],
  };
}

async function makeSetup(options: { loggedIn?: boolean } = {}) {
  const session = new FakeSessionStore();
  if (options.loggedIn !== false) {
    await session.start("user-1", LOGGED_IN_AT);
  }
  const payments = new InMemoryPaymentStore(TRIPS, PEOPLE, (tripId) =>
    tripId === "trip-a" ? [workedExampleExpense()] : [],
  );
  const logger = new FakeLogger();
  const deps: RecordPaymentDeps = {
    session,
    payments,
    newId: () => "pay-1",
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, payments, logger };
}

const JO_PAYS_SAM_40 = { tripId: "trip-a", payerId: "jo", payeeId: "sam", amountCents: 4000 };
const ALEX_PAYS_SAM_10 = { tripId: "trip-a", payerId: "alex", payeeId: "sam", amountCents: 1000 };

describe("recordPayment", () => {
  it("F6.AC4 recording a matching suggestion stores its payer, payee and amount", async () => {
    const { deps, payments, logger } = await makeSetup();

    const result = await recordPayment(deps, JO_PAYS_SAM_40);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payment).toMatchObject({
      id: "pay-1",
      tripId: "trip-a",
      payerId: "jo",
      payeeId: "sam",
      amountCents: 4000,
    });
    const stored = payments.records.get("pay-1");
    expect(stored).toMatchObject({ payerId: "jo", payeeId: "sam", amountCents: 4000 });
    expect(logger.entries.map((e) => e.message)).toEqual(["payment recorded"]);
    expect(logger.allText()).toContain("pay-1");
    expect(logger.allText()).not.toContain("4000");
  });

  it("F6.AC15 a suggestion is recorded in one call with no confirm step", async () => {
    const { deps, payments } = await makeSetup();

    const result = await recordPayment(deps, ALEX_PAYS_SAM_10);

    expect(result.ok).toBe(true);
    expect(payments.checkCalls).toBe(1);
    expect(payments.writeCount).toBe(1);
    expect(payments.records.size).toBe(1);
  });

  it("F6.AC6 the same suggestion sent again is refused and no second payment is recorded", async () => {
    const { deps, payments } = await makeSetup();
    const first = await recordPayment(deps, JO_PAYS_SAM_40);
    expect(first.ok).toBe(true);

    const second = await recordPayment(
      { ...deps, newId: () => "pay-2" },
      JO_PAYS_SAM_40,
    );

    expect(second).toEqual({ ok: false, error: "payment_changed" });
    expect(payments.records.size).toBe(1);
    expect(payments.records.has("pay-2")).toBe(false);
    expect(payments.writeCount).toBe(1);
  });

  it("F6.AC6 an amount that is no longer a suggestion is refused and nothing is recorded", async () => {
    const { deps, payments } = await makeSetup();

    const result = await recordPayment(deps, { ...JO_PAYS_SAM_40, amountCents: 3000 });

    expect(result).toEqual({ ok: false, error: "payment_changed" });
    expect(payments.records.size).toBe(0);
    expect(payments.writeCount).toBe(0);
  });

  it("F6.AC7 payer equal to payee is refused and nothing is recorded", async () => {
    const { deps, payments } = await makeSetup();

    const result = await recordPayment(deps, { ...JO_PAYS_SAM_40, payeeId: "jo" });

    expect(result).toEqual({ ok: false, error: "invalid_payment" });
    expect(payments.checkCalls).toBe(0);
    expect(payments.records.size).toBe(0);
  });

  it("F6.AC7 a zero or negative amount is refused and nothing is recorded", async () => {
    const { deps, payments } = await makeSetup();

    const zero = await recordPayment(deps, { ...JO_PAYS_SAM_40, amountCents: 0 });
    const negative = await recordPayment(deps, { ...JO_PAYS_SAM_40, amountCents: -4000 });

    expect(zero).toEqual({ ok: false, error: "invalid_payment" });
    expect(negative).toEqual({ ok: false, error: "invalid_payment" });
    expect(payments.checkCalls).toBe(0);
    expect(payments.records.size).toBe(0);
  });

  it("F6.AC12 refuses a request with no session and writes nothing", async () => {
    const { deps, payments } = await makeSetup({ loggedIn: false });

    const result = await recordPayment(deps, JO_PAYS_SAM_40);

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(payments.checkCalls).toBe(0);
    expect(payments.writeCount).toBe(0);
    expect(payments.records.size).toBe(0);
  });

  it("F6.AC12 another owner's trip gives not_found and writes nothing", async () => {
    const { deps, payments } = await makeSetup();

    const result = await recordPayment(deps, { ...JO_PAYS_SAM_40, tripId: "trip-other" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(payments.writeCount).toBe(0);
    expect(payments.records.size).toBe(0);
  });
});
