import { describe, expect, it } from "vitest";
import { computeBalances } from "../../src/domain/balances";

// Worked example 1 (product.md): Sam paid 90.00 for dinner, Alex paid 30.00 for a taxi,
// both shared by Sam, Alex and Jo. Shares: dinner 30.00 each, taxi 10.00 each.
const sam = { id: "sam" };
const alex = { id: "alex" };
const jo = { id: "jo" };
const trio = [sam, alex, jo];

const dinner = {
  amountCents: 9000,
  payerId: "sam",
  participants: [
    { personId: "sam", shareCents: 3000 },
    { personId: "alex", shareCents: 3000 },
    { personId: "jo", shareCents: 3000 },
  ],
};

const taxi = {
  amountCents: 3000,
  payerId: "alex",
  participants: [
    { personId: "sam", shareCents: 1000 },
    { personId: "alex", shareCents: 1000 },
    { personId: "jo", shareCents: 1000 },
  ],
};

function byId(rows: { id: string; balanceCents: number }[], id: string): number {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`missing row ${id}`);
  return row.balanceCents;
}

describe("computeBalances", () => {
  it("F5.AC1 worked example 1 gives Sam 50.00 owed, Alex 10.00 owed and Jo 40.00 owed", () => {
    const result = computeBalances({ people: trio, expenses: [dinner, taxi], payments: [] });
    expect(result).toEqual([
      { id: "sam", balanceCents: 5000 },
      { id: "alex", balanceCents: -1000 },
      { id: "jo", balanceCents: -4000 },
    ]);
  });

  it("F5.AC2 balances of worked example 1 add up to exactly zero", () => {
    const result = computeBalances({ people: trio, expenses: [dinner, taxi], payments: [] });
    const total = result.reduce((sum, r) => sum + r.balanceCents, 0);
    expect(total).toBe(0);
    expect(result.every((r) => Number.isInteger(r.balanceCents))).toBe(true);
  });

  it("F5.AC3 10.00 shared three ways gives Sam 6.66 owed and Alex and Jo 3.33 each", () => {
    // Worked example 2: stored shares are 3.34 (Sam), 3.33 (Alex), 3.33 (Jo).
    const expense = {
      amountCents: 1000,
      payerId: "sam",
      participants: [
        { personId: "sam", shareCents: 334 },
        { personId: "alex", shareCents: 333 },
        { personId: "jo", shareCents: 333 },
      ],
    };
    const result = computeBalances({ people: trio, expenses: [expense], payments: [] });
    expect(result).toEqual([
      { id: "sam", balanceCents: 666 },
      { id: "alex", balanceCents: -333 },
      { id: "jo", balanceCents: -333 },
    ]);
    const total = result.reduce((sum, r) => sum + r.balanceCents, 0);
    expect(total).toBe(0);
  });

  it("F5.AC4 a payer who is not a participant is owed the full amount", () => {
    // 30.00 paid by Sam, shared only by Alex and Jo.
    const expense = {
      amountCents: 3000,
      payerId: "sam",
      participants: [
        { personId: "alex", shareCents: 1500 },
        { personId: "jo", shareCents: 1500 },
      ],
    };
    const result = computeBalances({ people: trio, expenses: [expense], payments: [] });
    expect(result).toEqual([
      { id: "sam", balanceCents: 3000 },
      { id: "alex", balanceCents: -1500 },
      { id: "jo", balanceCents: -1500 },
    ]);
  });

  it("F5.AC5 a person in no expense has a zero balance while the others balance", () => {
    // Sam paid 20.00 shared by Sam and Alex; Jo is on the trip with no expenses.
    const expense = {
      amountCents: 2000,
      payerId: "sam",
      participants: [
        { personId: "sam", shareCents: 1000 },
        { personId: "alex", shareCents: 1000 },
      ],
    };
    const result = computeBalances({ people: trio, expenses: [expense], payments: [] });
    expect(byId(result, "sam")).toBe(1000);
    expect(byId(result, "alex")).toBe(-1000);
    expect(byId(result, "jo")).toBe(0);
  });

  it("F5.AC6 people with no expenses all have a zero balance", () => {
    const result = computeBalances({ people: trio, expenses: [], payments: [] });
    expect(result).toEqual([
      { id: "sam", balanceCents: 0 },
      { id: "alex", balanceCents: 0 },
      { id: "jo", balanceCents: 0 },
    ]);
  });

  it("F5.AC7 returns the balances in the order people were added", () => {
    const people = [{ id: "jo" }, { id: "sam" }, { id: "alex" }];
    const result = computeBalances({ people, expenses: [taxi], payments: [] });
    expect(result.map((r) => r.id)).toEqual(["jo", "sam", "alex"]);
  });

  it("F5.AC8 a payment of 40.00 from Jo to Sam leaves Jo at zero, Sam owed 10.00 and Alex owing 10.00", () => {
    const payment = { payerId: "jo", payeeId: "sam", amountCents: 4000 };
    const result = computeBalances({
      people: trio,
      expenses: [dinner, taxi],
      payments: [payment],
    });
    expect(byId(result, "jo")).toBe(0);
    expect(byId(result, "sam")).toBe(1000);
    expect(byId(result, "alex")).toBe(-1000);
    const total = result.reduce((sum, r) => sum + r.balanceCents, 0);
    expect(total).toBe(0);
  });

  it("F5.AC9 an expense left out of the input is not counted", () => {
    // Sam's 90.00 dinner is removed from the input; only the taxi remains.
    const result = computeBalances({ people: trio, expenses: [taxi], payments: [] });
    expect(result).toEqual([
      { id: "sam", balanceCents: -1000 },
      { id: "alex", balanceCents: 2000 },
      { id: "jo", balanceCents: -1000 },
    ]);
  });

  it("F5.AC9 throws when an expense names a person not on the trip", () => {
    const expense = {
      amountCents: 1000,
      payerId: "sam",
      participants: [{ personId: "ghost", shareCents: 1000 }],
    };
    expect(() =>
      computeBalances({ people: trio, expenses: [expense], payments: [] }),
    ).toThrow(Error);
  });

  it("F5.AC9 returns an empty result for an empty trip", () => {
    expect(computeBalances({ people: [], expenses: [], payments: [] })).toEqual([]);
  });
});
