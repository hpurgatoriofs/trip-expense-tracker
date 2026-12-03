// Port for the expense side of the "is this person in use?" check (F4.R13, F3.R9). Interface only.
// Implemented in src/db/expense-usage.ts. F3's PersonUsage combines this with the payment check (F6).

export interface ExpenseUsage {
  /** True when the person is the payer of any expense, or a row in expense_participants. */
  isPersonInExpense(personId: string): Promise<boolean>;
}
