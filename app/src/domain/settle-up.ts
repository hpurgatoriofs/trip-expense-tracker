// Suggested payments and payment rules (product.md R5, R6; F6.R1, F6.R2, F6.R6, F6.R7).
// Pure functions: no imports from db/, next/, iron-session or @node-rs/argon2.
// All values are whole cents.

export type SettleBalance = { id: string; balanceCents: number };

export type SuggestedPayment = {
  payerId: string;
  payeeId: string;
  amountCents: number;
};

export type PaymentRequest = {
  payerId: unknown;
  payeeId: unknown;
  amountCents: unknown;
};

export type PaymentRequestResult =
  | { ok: true }
  | { ok: false; error: "invalid_payment" };

/**
 * Suggested payments by product.md R6 (F6.R1, F6.R2).
 * Each step: the payer is the most negative balance, the payee is the most positive.
 * On a tie, the entry earlier in `balances` (added first) is chosen.
 * The amount is the smaller of the two absolute values; both balances are reduced by it.
 * Steps repeat until every balance is zero.
 * Throws if the balances are not whole cents or do not sum to exactly zero (R5).
 */
export function suggestPayments(
  balances: readonly SettleBalance[],
): SuggestedPayment[] {
  let sum = 0;
  for (const balance of balances) {
    if (!Number.isSafeInteger(balance.balanceCents)) {
      throw new Error(
        `Settle up: balance for "${balance.id}" is not a whole number of cents`,
      );
    }
    sum += balance.balanceCents;
  }
  if (sum !== 0) {
    throw new Error("Settle up: balances do not sum to zero");
  }

  const remaining = balances.map((balance) => ({
    id: balance.id,
    balanceCents: balance.balanceCents,
  }));
  const suggestions: SuggestedPayment[] = [];

  for (;;) {
    let payerIndex = -1;
    let payeeIndex = -1;
    for (let i = 0; i < remaining.length; i++) {
      const value = remaining[i].balanceCents;
      if (
        value < 0 &&
        (payerIndex === -1 || value < remaining[payerIndex].balanceCents)
      ) {
        payerIndex = i;
      }
      if (
        value > 0 &&
        (payeeIndex === -1 || value > remaining[payeeIndex].balanceCents)
      ) {
        payeeIndex = i;
      }
    }
    if (payerIndex === -1 || payeeIndex === -1) {
      break;
    }

    const payer = remaining[payerIndex];
    const payee = remaining[payeeIndex];
    const amountCents = Math.min(-payer.balanceCents, payee.balanceCents);

    suggestions.push({
      payerId: payer.id,
      payeeId: payee.id,
      amountCents,
    });
    payer.balanceCents += amountCents;
    payee.balanceCents -= amountCents;
  }

  return suggestions;
}

/**
 * True when one suggestion has the same payer, payee and amount as the candidate (F6.R7).
 */
export function isCurrentSuggestion(
  suggestions: readonly SuggestedPayment[],
  candidate: SuggestedPayment,
): boolean {
  return suggestions.some(
    (suggestion) =>
      suggestion.payerId === candidate.payerId &&
      suggestion.payeeId === candidate.payeeId &&
      suggestion.amountCents === candidate.amountCents,
  );
}

/**
 * Checks the shape of a payment request (F6.R6): payer and payee are non-empty and
 * different ids, and the amount is a whole number of cents above zero that is safe for JavaScript.
 */
export function validatePaymentRequest(
  input: PaymentRequest,
): PaymentRequestResult {
  const { payerId, payeeId, amountCents } = input;

  if (typeof payerId !== "string" || payerId.length === 0) {
    return { ok: false, error: "invalid_payment" };
  }
  if (typeof payeeId !== "string" || payeeId.length === 0) {
    return { ok: false, error: "invalid_payment" };
  }
  if (payerId === payeeId) {
    return { ok: false, error: "invalid_payment" };
  }
  if (
    typeof amountCents !== "number" ||
    !Number.isSafeInteger(amountCents) ||
    amountCents <= 0
  ) {
    return { ok: false, error: "invalid_payment" };
  }
  return { ok: true };
}
