import { describe, expect, it } from "vitest";
import { personNameKey, validatePersonName } from "../../src/domain/person-name";

describe("validatePersonName", () => {
  it("F3.AC1 accepts a name of 1 character", () => {
    expect(validatePersonName("A")).toEqual({ ok: true, name: "A" });
  });

  it("F3.AC2 refuses an empty name", () => {
    expect(validatePersonName("")).toEqual({ ok: false, code: "blank_name" });
  });

  it("F3.AC2 refuses a name of only spaces", () => {
    expect(validatePersonName("     ")).toEqual({ ok: false, code: "blank_name" });
  });

  it("F3.AC2 refuses a name that is not a string", () => {
    expect(validatePersonName(undefined)).toEqual({ ok: false, code: "blank_name" });
    expect(validatePersonName(null)).toEqual({ ok: false, code: "blank_name" });
    expect(validatePersonName(42)).toEqual({ ok: false, code: "blank_name" });
  });

  it("F3.AC3 accepts a name of exactly 50 characters", () => {
    const name = "a".repeat(50);
    expect(validatePersonName(name)).toEqual({ ok: true, name });
  });

  it("F3.AC3 refuses a name of 51 characters", () => {
    expect(validatePersonName("a".repeat(51))).toEqual({
      ok: false,
      code: "name_too_long",
    });
  });

  it("F3.AC3 counts characters by code point", () => {
    // 50 emoji: each is one code point but two UTF-16 units, so 100 units in total.
    const fifty = "😀".repeat(50);
    expect(fifty.length).toBe(100);
    expect(validatePersonName(fifty)).toEqual({ ok: true, name: fifty });

    const fiftyOne = "😀".repeat(51);
    expect(validatePersonName(fiftyOne)).toEqual({
      ok: false,
      code: "name_too_long",
    });
  });

  it("F3.AC4 removes leading and trailing spaces", () => {
    expect(validatePersonName("  Sam  ")).toEqual({ ok: true, name: "Sam" });
  });

  it("F3.AC4 keeps spaces inside the name", () => {
    expect(validatePersonName("  Mary Ann  ")).toEqual({ ok: true, name: "Mary Ann" });
  });
});

describe("personNameKey", () => {
  it("F3.AC5 names that differ only in capitals have the same key", () => {
    expect(personNameKey("Sam")).toBe(personNameKey("sam"));
    expect(personNameKey("SAM")).toBe("sam");
  });

  it("F3.AC5 a name with trailing spaces has the same key once trimmed", () => {
    const trimmed = validatePersonName("Sam ");
    expect(trimmed.ok).toBe(true);
    if (!trimmed.ok) return;
    expect(personNameKey(trimmed.name)).toBe(personNameKey("Sam"));
  });
});
