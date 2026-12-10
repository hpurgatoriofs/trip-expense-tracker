// Builds the PersonUsage port (F3.R9, F6.R15) from its parts. F4 supplies the expense check and F6
// the payment check. Imports only ports, so it is unit-tested with the in-memory fakes.

import type { ExpenseUsage } from "../ports/expense-usage";
import type { PaymentUsage } from "../ports/payment-usage";
import type { PersonUsage } from "../ports/person-usage";

export type MakePersonUsageDeps = { expenses: ExpenseUsage; payments: PaymentUsage };

export function makePersonUsage({ expenses, payments }: MakePersonUsageDeps): PersonUsage {
  return {
    isInUse: async (personId: string) =>
      (await expenses.isPersonInExpense(personId)) || (await payments.isPersonInPayment(personId)),
  };
}
