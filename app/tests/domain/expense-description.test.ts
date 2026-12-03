import { describe, expect, it } from "vitest";
import { validateExpenseDescription } from "../../src/domain/expense-description";

describe("validateExpenseDescription", () => {
  it("F4.AC2 refuses an empty description", () => {
    expect(validateExpenseDescription("")).toEqual({ ok: false, code: "blank_description" });
  });

  it("F4.AC2 refuses a description of only spaces", () => {
    expect(validateExpenseDescription("     ")).toEqual({ ok: false, code: "blank_description" });
  });

  it("F4.AC2 refuses a description that is not a string", () => {
    expect(validateExpenseDescription(undefined)).toEqual({ ok: false, code: "blank_description" });
    expect(validateExpenseDescription(null)).toEqual({ ok: false, code: "blank_description" });
    expect(validateExpenseDescription(42)).toEqual({ ok: false, code: "blank_description" });
  });

  it("F4.AC3 accepts 100 characters and refuses 101", () => {
    const ok = "a".repeat(100);
    expect(validateExpenseDescription(ok)).toEqual({ ok: true, description: ok });
    expect(validateExpenseDescription("a".repeat(101))).toEqual({
      ok: false,
      code: "description_too_long",
    });
  });

  it("F4.AC3 counts after trimming", () => {
    const padded = `   ${"a".repeat(100)}   `;
    expect(validateExpenseDescription(padded)).toEqual({ ok: true, description: "a".repeat(100) });
    const tooLong = `   ${"a".repeat(101)}   `;
    expect(validateExpenseDescription(tooLong)).toEqual({
      ok: false,
      code: "description_too_long",
    });
  });

  it("F4.AC3 counts characters by code point", () => {
    // Each emoji is one code point but two UTF-16 units.
    const hundredEmoji = "😀".repeat(100);
    expect(validateExpenseDescription(hundredEmoji)).toEqual({
      ok: true,
      description: hundredEmoji,
    });
    expect(validateExpenseDescription("😀".repeat(101))).toEqual({
      ok: false,
      code: "description_too_long",
    });
  });

  it("F4.AC4 removes leading and trailing spaces", () => {
    expect(validateExpenseDescription("  Lunch  ")).toEqual({ ok: true, description: "Lunch" });
  });

  it("F4.AC4 keeps spaces inside the description", () => {
    expect(validateExpenseDescription("  Taxi to the airport  ")).toEqual({
      ok: true,
      description: "Taxi to the airport",
    });
  });
});
