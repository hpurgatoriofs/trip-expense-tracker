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
