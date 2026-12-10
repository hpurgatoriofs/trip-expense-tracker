import { describe, expect, it } from "vitest";
import { deletePayment, type DeletePaymentDeps } from "../../src/services/delete-payment";
import type { PaymentRecord } from "../../src/ports/payment-reader";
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
  { id: "jo", tripId: "trip-a" },
  { id: "lee", tripId: "trip-other" },
];

function paymentRecord(id: string, tripId: string): PaymentRecord {
  return {
    id,
    tripId,
    payerId: "jo",
    payeeId: "sam",
    amountCents: 4000,
    createdAt: FIXED_NOW,
  };
}

async function makeSetup(options: { loggedIn?: boolean } = {}) {
  const session = new FakeSessionStore();
  if (options.loggedIn !== false) {
    await session.start("user-1", LOGGED_IN_AT);
  }
  const payments = new InMemoryPaymentStore(TRIPS, PEOPLE);
  const logger = new FakeLogger();
  const deps: DeletePaymentDeps = {
    session,
    payments,
    now: () => FIXED_NOW,
    logger,
  };
  return { deps, payments, logger };
}

describe("deletePayment", () => {
  it("F6.AC8 a confirmed delete removes the payment from the store", async () => {
    const { deps, payments, logger } = await makeSetup();
    payments.records.set("p1", paymentRecord("p1", "trip-a"));

    const result = await deletePayment(deps, { tripId: "trip-a", paymentId: "p1" });

    expect(result).toEqual({ ok: true });
    expect(payments.records.has("p1")).toBe(false);
    expect(logger.entries.map((e) => e.message)).toEqual(["payment deleted"]);
    expect(logger.allText()).toContain("p1");
    expect(logger.allText()).not.toContain("4000");
  });

  it("F6.AC8 a payment already deleted in another tab gives not_found", async () => {
    const { deps, payments, logger } = await makeSetup();
    payments.records.set("p1", paymentRecord("p1", "trip-a"));
    expect(await deletePayment(deps, { tripId: "trip-a", paymentId: "p1" })).toEqual({ ok: true });

    const again = await deletePayment(deps, { tripId: "trip-a", paymentId: "p1" });

    expect(again).toEqual({ ok: false, error: "not_found" });
    expect(payments.records.size).toBe(0);
    expect(logger.entries.filter((e) => e.message === "payment deleted")).toHaveLength(1);
  });

  it("F6.AC12 refuses a request with no session and deletes nothing", async () => {
    const { deps, payments } = await makeSetup({ loggedIn: false });
    payments.records.set("p1", paymentRecord("p1", "trip-a"));

    const result = await deletePayment(deps, { tripId: "trip-a", paymentId: "p1" });

    expect(result).toEqual({ ok: false, error: "not_logged_in" });
    expect(payments.deleteCalls).toBe(0);
    expect(payments.writeCount).toBe(0);
    expect(payments.records.has("p1")).toBe(true);
  });

  it("F6.AC12 another owner's trip gives not_found and deletes nothing", async () => {
    const { deps, payments } = await makeSetup();
    payments.records.set("p2", paymentRecord("p2", "trip-other"));

    const result = await deletePayment(deps, { tripId: "trip-other", paymentId: "p2" });

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(payments.writeCount).toBe(0);
    expect(payments.records.has("p2")).toBe(true);
  });
});
