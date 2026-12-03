// Port for the "is this person in use?" check (F3.R9). Interface only.
// Implemented in src/db/person-usage.ts. F4 adds the expense read and F6 adds the payment read.

export interface PersonUsage {
  /** True when the person is the payer or a participant in an expense, or the payer or payee of a payment. */
  isInUse(personId: string): Promise<boolean>;
}
