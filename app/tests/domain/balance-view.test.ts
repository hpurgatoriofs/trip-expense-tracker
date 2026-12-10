import { describe, expect, it } from "vitest";
import { balanceRow, balanceSectionState } from "../../src/domain/balance-view";

describe("balance view", () => {
  it('F5.AC1 a positive balance reads "is owed" with the amount', () => {
    expect(balanceRow({ name: "Sam", balanceCents: 5000 })).toEqual({
      kind: "owed",
      text: "Sam is owed 50.00",
    });
    expect(balanceRow({ name: "Sam", balanceCents: 125000 })).toEqual({
      kind: "owed",
      text: "Sam is owed 1,250.00",
    });
  });

  it('F5.AC1 a negative balance reads "owes" with a positive amount', () => {
    expect(balanceRow({ name: "Alex", balanceCents: -1000 })).toEqual({
      kind: "owes",
      text: "Alex owes 10.00",
    });
    expect(balanceRow({ name: "Jo", balanceCents: -4000 })).toEqual({
      kind: "owes",
      text: "Jo owes 40.00",
    });
    expect(balanceRow({ name: "Jo", balanceCents: -125000 })).toEqual({
      kind: "owes",
      text: "Jo owes 1,250.00",
    });
  });

  it('F5.AC5 a zero balance reads "is settled" with no amount', () => {
    expect(balanceRow({ name: "Jo", balanceCents: 0 })).toEqual({
      kind: "settled",
      text: "Jo is settled",
    });
  });

  it('F5.AC6 every zero balance reads "is settled"', () => {
    const names = ["Sam", "Alex", "Jo"];
    for (const name of names) {
      const row = balanceRow({ name, balanceCents: 0 });
      expect(row.kind).toBe("settled");
      expect(row.text).toBe(`${name} is settled`);
    }
  });

  it("F5.AC10 no people gives the empty state", () => {
    expect(balanceSectionState({ status: "loaded", balances: [] })).toBe("empty");
  });

  it("F5.AC10 people with balances give the loaded state", () => {
    expect(
      balanceSectionState({
        status: "loaded",
        balances: [{ name: "Sam", balanceCents: 5000 }],
      }),
    ).toBe("loaded");
  });

  it("F5.AC10 a request in flight gives the loading state", () => {
    expect(balanceSectionState("loading")).toBe("loading");
  });

  it("F5.AC10 a failed request gives the failed state", () => {
    expect(balanceSectionState("failed")).toBe("failed");
  });
});
