// Pure expense description rules (F4.AC2, F4.AC3, F4.AC4). No imports from db/, next/, iron-session or @node-rs/argon2.

export const EXPENSE_DESCRIPTION_MAX_LENGTH = 100;

export type ExpenseDescriptionErrorCode = "blank_description" | "description_too_long";

export type ExpenseDescriptionResult =
  | { ok: true; description: string }
  | { ok: false; code: ExpenseDescriptionErrorCode };

/**
 * Validates an expense description. The text is trimmed first, then checked.
 * A non-string or a description that is empty after trimming gives `blank_description`.
 * Length counts code points after trimming, so an emoji counts as one character.
 * Inner spaces are kept as typed.
 */
export function validateExpenseDescription(raw: unknown): ExpenseDescriptionResult {
  if (typeof raw !== "string") {
    return { ok: false, code: "blank_description" };
  }
  const description = raw.trim();
  if (description === "") {
    return { ok: false, code: "blank_description" };
  }
  if ([...description].length > EXPENSE_DESCRIPTION_MAX_LENGTH) {
    return { ok: false, code: "description_too_long" };
  }
  return { ok: true, description };
}
