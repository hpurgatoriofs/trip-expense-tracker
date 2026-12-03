// Pure view rules for the People section (F3.AC7, F3.AC8, F3.AC9, F3.AC15, F3.R6).
// No imports from db/, next/*, iron-session or @node-rs/argon2.

export type PersonForView = { position: number };

/** Returns a new array with people ordered by `position`, oldest first (F3.R6). */
export function sortOldestFirst<T extends PersonForView>(people: readonly T[]): T[] {
  return [...people].sort((a, b) => a.position - b.position);
}

export type PeopleListRequest =
  | "loading"
  | "failed"
  | { status: "loaded"; people: readonly unknown[] };

export type PeopleSectionState = "loading" | "failed" | "empty" | "loaded";

/** Chooses which state the People section shows (F3.AC7, F3.AC15). */
export function peopleSectionState(request: PeopleListRequest): PeopleSectionState {
  if (request === "loading") {
    return "loading";
  }
  if (request === "failed") {
    return "failed";
  }
  return request.people.length === 0 ? "empty" : "loaded";
}

export type RemoveDialogChoice = "confirm" | "cancel";

/** Only Confirm sends the remove request; Cancel (and Escape) change nothing (F3.AC8, F3.AC9). */
export function removeDialogChoice(choice: RemoveDialogChoice): { callRemove: boolean } {
  return { callRemove: choice === "confirm" };
}
