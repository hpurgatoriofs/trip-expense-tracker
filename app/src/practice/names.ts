/**
 * Practice helpers for people's names (F99). Pure functions: no I/O, and
 * they never change their input.
 */

/**
 * Returns the first letter of each word in `name`, upper-cased, with no spaces.
 * Words are split on runs of spaces; leading and trailing spaces are ignored.
 * F99.R1, F99.R2
 */
export function initials(name: string): string {
  return name
    .split(/ +/)
    .filter((word) => word.length > 0)
    .map((word) => Array.from(word)[0].toUpperCase())
    .join("");
}

/**
 * Joins names for a sentence: "" for none, "Sam" for one, "Sam and Jo" for two,
 * and "Sam, Alex and Jo" for three or more (no Oxford comma).
 * Does not change `names`. F99.R3, F99.R4
 */
export function listNames(names: readonly string[]): string {
  if (names.length === 0) {
    return "";
  }
  if (names.length === 1) {
    return names[0];
  }
  const head = names.slice(0, -1).join(", ");
  const last = names[names.length - 1];
  return `${head} and ${last}`;
}
