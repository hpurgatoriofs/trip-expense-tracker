// Money rules: convert user-typed amounts to whole cents once, and format cents for display once.
// Pure functions only. No floats are used for amounts (project-rules: Data and money).

export type AmountErrorCode =
  | "invalid_amount"
  | "amount_comma"
  | "too_many_decimals"
  | "amount_too_large";

export type ParseAmountResult =
  | { ok: true; cents: number }
  | { ok: false; code: AmountErrorCode };

// 1,000,000.00 expressed in cents (F4.AC7).
const MAX_AMOUNT_CENTS = BigInt(100000000);

// Digits, optionally followed by a decimal point and digits. No sign, no spaces, no ".5", no "10.".
const AMOUNT_PATTERN = /^\d+(\.\d+)?$/;

function fail(code: AmountErrorCode): ParseAmountResult {
  return { ok: false, code };
}

/**
 * Converts the text typed by the user into whole cents.
 * Checks run in this order and the first failure wins:
 * non-string, comma, pattern, more than two decimals, zero, above 1,000,000.00.
 * Nothing is rounded and spaces are not trimmed.
 */
export function parseAmountToCents(raw: unknown): ParseAmountResult {
  if (typeof raw !== "string") {
    return fail("invalid_amount");
  }

  if (raw.includes(",")) {
    return fail("amount_comma");
  }

  if (!AMOUNT_PATTERN.test(raw)) {
    return fail("invalid_amount");
  }

  const [whole, decimals = ""] = raw.split(".");

  if (decimals.length > 2) {
    return fail("too_many_decimals");
  }

  const digits = whole + decimals.padEnd(2, "0");
  const cents = BigInt(digits);

  if (cents === BigInt(0)) {
    return fail("invalid_amount");
  }

  if (cents > MAX_AMOUNT_CENTS) {
    return fail("amount_too_large");
  }

  // Exact: the value is at most 100000000 (checked above), far below 2^53, so parseInt returns the
  // same integer as the BigInt.
  return { ok: true, cents: Number.parseInt(digits, 10) };
}

/**
 * Formats whole cents for display: two decimals and thousands separators.
 * formatCents(1000) === "10.00", formatCents(100000000) === "1,000,000.00".
 */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError("formatCents expects a safe integer number of cents");
  }

  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  const wholeUnits = Math.floor(absolute / 100);
  const fraction = absolute % 100;

  const wholeText = String(wholeUnits).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return `${sign}${wholeText}.${String(fraction).padStart(2, "0")}`;
}
