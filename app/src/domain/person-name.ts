// Pure person name rules (F3.AC1, F3.AC2, F3.AC3, F3.AC4, F3.AC5). No imports from db/, next/, iron-session or @node-rs/argon2.
// Kept separate from trip-name.ts so the F2 trip-name rules do not change.

export const PERSON_NAME_MAX_LENGTH = 50;

export type PersonNameErrorCode = "blank_name" | "name_too_long";

export type PersonNameResult =
  | { ok: true; name: string }
  | { ok: false; code: PersonNameErrorCode };

/**
 * Validates a person name. The name is trimmed first, then checked.
 * A non-string or a name that is empty after trimming gives `blank_name`.
 * Length counts code points, so an emoji counts as one character.
 * Inner spaces are kept as typed.
 */
export function validatePersonName(raw: unknown): PersonNameResult {
  if (typeof raw !== "string") {
    return { ok: false, code: "blank_name" };
  }
  const name = raw.trim();
  if (name === "") {
    return { ok: false, code: "blank_name" };
  }
  if ([...name].length > PERSON_NAME_MAX_LENGTH) {
    return { ok: false, code: "name_too_long" };
  }
  return { ok: true, name };
}

/**
 * Key used to compare person names on a trip (F3.AC5).
 * Callers pass the trimmed name.
 */
export function personNameKey(name: string): string {
  return name.toLowerCase();
}
