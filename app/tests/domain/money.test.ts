import { describe, expect, it } from "vitest";
import { formatCents, parseAmountToCents } from "../../src/domain/money";

describe("parseAmountToCents", () => {
  it("F4.AC5 refuses zero, 0.00 and a negative amount", () => {
    expect(parseAmountToCents("0")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("0.00")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("-5")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("-0.50")).toEqual({ ok: false, code: "invalid_amount" });
  });

  it("F4.AC5 refuses text that is not a number", () => {
    expect(parseAmountToCents("")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("abc")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("12a")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents(" 10")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("10 ")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("1e3")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents(10)).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents(null)).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents(undefined)).toEqual({ ok: false, code: "invalid_amount" });
  });

  it("F4.AC6 refuses three digits after the decimal point and does not round", () => {
    expect(parseAmountToCents("10.005")).toEqual({ ok: false, code: "too_many_decimals" });
    expect(parseAmountToCents("10.999")).toEqual({ ok: false, code: "too_many_decimals" });
  });

  it("F4.AC7 refuses an amount above 1,000,000.00", () => {
    expect(parseAmountToCents("1000000.01")).toEqual({ ok: false, code: "amount_too_large" });
    expect(parseAmountToCents("1000001")).toEqual({ ok: false, code: "amount_too_large" });
  });

  it("F4.AC7 accepts exactly 1,000,000.00", () => {
    expect(parseAmountToCents("1000000.00")).toEqual({ ok: true, cents: 100000000 });
    expect(parseAmountToCents("1000000")).toEqual({ ok: true, cents: 100000000 });
  });

  it("F4.AC24 refuses an amount containing a comma", () => {
    expect(parseAmountToCents("1,000.00")).toEqual({ ok: false, code: "amount_comma" });
    expect(parseAmountToCents("10,5")).toEqual({ ok: false, code: "amount_comma" });
  });

  it("F4.AC25 accepts \"10\", \"10.5\" and \"10.50\" as 1000, 1050 and 1050 cents", () => {
    expect(parseAmountToCents("10")).toEqual({ ok: true, cents: 1000 });
    expect(parseAmountToCents("10.5")).toEqual({ ok: true, cents: 1050 });
    expect(parseAmountToCents("10.50")).toEqual({ ok: true, cents: 1050 });
  });

  it("F4.AC26 refuses \".5\" and \"10.\"", () => {
    expect(parseAmountToCents(".5")).toEqual({ ok: false, code: "invalid_amount" });
    expect(parseAmountToCents("10.")).toEqual({ ok: false, code: "invalid_amount" });
  });
});

describe("formatCents", () => {
  it("F4.AC11 formats 1000 cents as 10.00", () => {
    expect(formatCents(1000)).toBe("10.00");
  });

  it("F4.AC7 formats 100000000 cents as 1,000,000.00", () => {
    expect(formatCents(100000000)).toBe("1,000,000.00");
  });

  it("F4.AC11 formats 1 cent as 0.01 and 9000 cents as 90.00", () => {
    expect(formatCents(1)).toBe("0.01");
    expect(formatCents(9000)).toBe("90.00");
  });

  it("F4.AC11 formats 1000 thousands separators correctly at each group", () => {
    expect(formatCents(100000)).toBe("1,000.00");
    expect(formatCents(99999900)).toBe("999,999.00");
  });
});

describe("formatCents for balance amounts (F5)", () => {
  it("F5.AC1 formats 5000 cents as 50.00", () => {
    expect(formatCents(5000)).toBe("50.00");
  });

  it("F5.AC3 formats 666 cents as 6.66", () => {
    expect(formatCents(666)).toBe("6.66");
  });

  it("F5.AC1 formats 125000 cents as 1,250.00", () => {
    expect(formatCents(125000)).toBe("1,250.00");
  });

  it("F5.AC1 formats zero as 0.00", () => {
    expect(formatCents(0)).toBe("0.00");
  });
});
