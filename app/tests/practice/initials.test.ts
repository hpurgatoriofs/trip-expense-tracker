import { describe, expect, it } from "vitest";
import { initials } from "../../src/practice/names";

describe("initials", () => {
  it("F99.AC1 Sam Lee gives SL", () => {
    expect(initials("Sam Lee")).toBe("SL");
  });

  it("F99.AC2 extra spaces are ignored", () => {
    expect(initials("  jo   ann  smith ")).toBe("JAS");
  });

  it("F99.AC3 empty and blank names give an empty string", () => {
    expect(initials("")).toBe("");
    expect(initials("   ")).toBe("");
  });
});
