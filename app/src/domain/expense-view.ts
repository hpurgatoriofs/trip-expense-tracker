// Pure view-model rules for the expenses section and the Add expense form (F4.AC8, F4.AC9, F4.AC15,
// F4.AC16, F4.AC17, F4.AC20, F4.AC27, F4.R3, F4.R4, F4.R7, F4.R15).
// No imports from db/, next/*, iron-session or @node-rs/argon2.

export type ExpenseForView = {
  /** ISO 8601 instant in UTC, e.g. "2026-11-18T09:30:00.000Z". */
  createdAt: string;
  /** Order within the trip; a later save has a higher position (F4.R7 tie-break). */
  position: number;
};

export type ExpenseSectionRequest<T extends ExpenseForView = ExpenseForView> =
  | "loading"
  | "failed"
  | { status: "loaded"; expenses: readonly T[]; peopleCount: number };

export type ExpenseSectionState = "loading" | "failed" | "empty" | "empty_no_people" | "loaded";

export type ExpenseDeleteChoice = "confirm" | "cancel";

export type AddFormDefaults = {
  payerId: null;
  participantIds: string[];
};

/**
 * Returns a new array ordered by createdAt, newest first. When two expenses share the same added
 * time, the one with the higher position (saved later) comes first (F4.R7). The input is not changed.
 */
export function sortNewestFirst<T extends ExpenseForView>(expenses: readonly T[]): T[] {
  return [...expenses].sort((a, b) => {
    const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (diff !== 0) {
      return diff;
    }
    return b.position - a.position;
  });
}

/** Which expenses-section state to show (F4.AC15, F4.AC20, F4.AC27). */
export function expenseSectionState(request: ExpenseSectionRequest): ExpenseSectionState {
  if (request === "loading") {
    return "loading";
  }
  if (request === "failed") {
    return "failed";
  }
  if (request.expenses.length > 0) {
    return "loaded";
  }
  return request.peopleCount === 0 ? "empty_no_people" : "empty";
}

/** Add expense is offered only when the trip has people, because the payer is required (F4.R15). */
export function canAddExpense(peopleCount: number): boolean {
  return peopleCount > 0;
}

/** The form opens with no payer and every person ticked as a participant (F4.R3, F4.R4). */
export function addFormDefaults(people: readonly { id: string }[]): AddFormDefaults {
  return {
    payerId: null,
    participantIds: people.map((person) => person.id),
  };
}

/** Only "confirm" calls delete. Cancel, and Escape (same as Cancel), do not (F4.AC16, F4.AC17). */
export function deleteDialogChoice(choice: ExpenseDeleteChoice): { callDelete: boolean } {
  return { callDelete: choice === "confirm" };
}
