// Drizzle side of the payment check for "is this person in use?" (F6.R15, F3.R9). The only
// filter is the person id passed in, and every query uses Drizzle's parameterised builders.
// No SQL is built from strings. The ownership check for removal lives in the people store.

import { eq, or } from "drizzle-orm";
import type { PaymentUsage } from "../ports/payment-usage";
import type { Db } from "./client";
import { payments } from "./schema";

export function createPaymentUsage(db: Db): PaymentUsage {
  return {
    async isPersonInPayment(personId: string): Promise<boolean> {
      const rows = db
        .select({ id: payments.id })
        .from(payments)
        .where(or(eq(payments.payerId, personId), eq(payments.payeeId, personId)))
        .limit(1)
        .all();
      return rows.length > 0;
    },
  };
}
