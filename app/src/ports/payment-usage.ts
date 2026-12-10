// Port for the payment side of the "is this person in use?" check (F6.R15, F3.R9). Interface only.
// Implemented in src/db/payment-usage.ts (F6.T8). F3's PersonUsage combines this with the expense check.

export interface PaymentUsage {
  /** True when the person is the payer or the payee of any payment. */
  isPersonInPayment(personId: string): Promise<boolean>;
}
