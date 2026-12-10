// Balance calculation (product.md R4, R5). Pure function: no imports from db/, next/, iron-session or @node-rs/argon2.
// All values are whole cents. Shares are taken as stored (F4.R5); they are not recalculated here.

export type BalancePerson = { id: string };

export type BalanceExpenseParticipant = { personId: string; shareCents: number };

export type BalanceExpense = {
  amountCents: number;
  payerId: string;
  participants: readonly BalanceExpenseParticipant[];
};

export type BalancePayment = {
  payerId: string;
  payeeId: string;
  amountCents: number;
};

export type BalanceInput = {
  people: readonly BalancePerson[];
  expenses: readonly BalanceExpense[];
  payments: readonly BalancePayment[];
};

export type PersonBalance = { id: string; balanceCents: number };

/**
 * Balance per person, in the order of `people` (F5.R1, F5.R7):
 * paid - shares + payments made - payments received.
 * Throws if an expense or payment names a person who is not in `people`,
 * so a bad reference is never shown as a wrong balance.
 */
export function computeBalances(input: BalanceInput): PersonBalance[] {
  const { people, expenses, payments } = input;

  const balances = new Map<string, number>();
  for (const person of people) {
    balances.set(person.id, 0);
  }

  function adjust(personId: string, deltaCents: number): void {
    const current = balances.get(personId);
    if (current === undefined) {
      throw new Error(`Balance calculation: person "${personId}" is not on the trip`);
    }
    balances.set(personId, current + deltaCents);
  }

  for (const expense of expenses) {
    adjust(expense.payerId, expense.amountCents);
    for (const participant of expense.participants) {
      adjust(participant.personId, -participant.shareCents);
    }
  }

  for (const payment of payments) {
    adjust(payment.payerId, payment.amountCents);
    adjust(payment.payeeId, -payment.amountCents);
  }

  return people.map((person) => ({
    id: person.id,
    balanceCents: balances.get(person.id) ?? 0,
  }));
}
