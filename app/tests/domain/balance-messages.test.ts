import { describe, expect, it } from "vitest";
import {
  BALANCES_EMPTY_MESSAGE,
  BALANCES_FAILED_MESSAGE,
  BALANCES_HEADING,
  BALANCES_LOADING_MESSAGE,
} from "../../src/domain/balance-messages";

describe("balance messages", () => {
  it("F5.AC10 empty-state copy matches the approved text", () => {
    expect(BALANCES_EMPTY_MESSAGE).toBe("Add people to see balances.");
  });

  it("F5.AC1 heading, loading and failed-load copy match the approved text", () => {
    expect(BALANCES_HEADING).toBe("Balances");
    expect(BALANCES_LOADING_MESSAGE).toBe("Loading balances…");
    expect(BALANCES_FAILED_MESSAGE).toBe("We couldn't load balances. Try again.");
  });
});
