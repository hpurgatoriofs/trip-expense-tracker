import { describe, expect, it } from "vitest";
import { splitEqually } from "../../src/domain/split";

describe("splitEqually", () => {
  it("F4.AC11 splits 10.00 among three as 3.34, 3.33, 3.33", () => {
    expect(splitEqually(1000, ["sam", "alex", "jo"])).toEqual([
      { personId: "sam", shareCents: 334 },
      { personId: "alex", shareCents: 333 },
      { personId: "jo", shareCents: 333 },
    ]);
  });

  it("F4.AC11 the shares add up to the amount in every case", () => {
    const amounts = [0, 1, 2, 3, 4, 5, 99, 100, 101, 999, 1000, 12345, 100000000];
    for (let n = 1; n <= 7; n++) {
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      for (const amount of amounts) {
        const shares = splitEqually(amount, ids);
        const total = shares.reduce((sum, s) => sum + s.shareCents, 0);
        expect(total).toBe(amount);
        expect(shares).toHaveLength(n);
      }
    }
  });

  it("F4.AC12 splits 90.00 among three as 30.00 each", () => {
    expect(splitEqually(9000, ["sam", "alex", "jo"])).toEqual([
      { personId: "sam", shareCents: 3000 },
      { personId: "alex", shareCents: 3000 },
      { personId: "jo", shareCents: 3000 },
    ]);
  });

  it("F4.AC13 gives the leftover cent to the earliest-added participant", () => {
    expect(splitEqually(1, ["sam", "alex", "jo"])).toEqual([
      { personId: "sam", shareCents: 1 },
      { personId: "alex", shareCents: 0 },
      { personId: "jo", shareCents: 0 },
    ]);
  });

  it("F4.AC23 skips a person who is not a participant: 0.05 gives Alex 0.03 and Jo 0.02", () => {
    // Sam was added to the trip first but is not a participant, so only Alex and Jo are passed in.
    expect(splitEqually(5, ["alex", "jo"])).toEqual([
      { personId: "alex", shareCents: 3 },
      { personId: "jo", shareCents: 2 },
    ]);
  });

  it("F4.AC13 throws for an empty participant list", () => {
    expect(() => splitEqually(1000, [])).toThrow();
  });
});
