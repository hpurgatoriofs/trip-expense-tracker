// Builds the PersonUsage port (F3.R9) from its parts. F4 supplies the expense check; F6 adds its
// payment check here later. Imports only ports, so it is unit-tested with the in-memory fakes.

import type { ExpenseUsage } from "../ports/expense-usage";
import type { PersonUsage } from "../ports/person-usage";

export type MakePersonUsageDeps = { expenses: ExpenseUsage };

export function makePersonUsage({ expenses }: MakePersonUsageDeps): PersonUsage {
  return {
    isInUse: (personId: string) => expenses.isPersonInExpense(personId),
  };
}
