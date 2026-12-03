// Drizzle side of the expense check for "is this person in use?" (F4.R13, F3.R9). The only
// filter is the person id passed in, and every query uses Drizzle's parameterised builders.
// No SQL is built from strings. The ownership check for removal lives in the people store.

import { eq } from "drizzle-orm";
import type { ExpenseUsage } from "../ports/expense-usage";
import type { Db } from "./client";
import { expenseParticipants, expenses } from "./schema";

export function createExpenseUsage(db: Db): ExpenseUsage {
  return {
    async isPersonInExpense(personId: string): Promise<boolean> {
      const asPayer = db
        .select({ id: expenses.id })
        .from(expenses)
        .where(eq(expenses.payerId, personId))
        .limit(1)
        .all();
      if (asPayer.length > 0) return true;

      const asParticipant = db
        .select({ expenseId: expenseParticipants.expenseId })
        .from(expenseParticipants)
        .where(eq(expenseParticipants.personId, personId))
        .limit(1)
        .all();
      return asParticipant.length > 0;
    },
  };
}
