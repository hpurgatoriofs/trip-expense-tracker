// Pure view-model rules for the Balances section (F5.AC1, F5.AC5, F5.AC6, F5.AC10, F5.R4, F5.R5, F5.R7).
// No imports from db/, next/*, iron-session or @node-rs/argon2.

import { formatCents } from "./money";

export type BalanceForView = {
  name: string;
  /** Whole cents. Positive is "is owed", negative is "owes", zero is "is settled" (F5.R3, F5.R4). */
  balanceCents: number;
};

export type BalanceRowKind = "owed" | "owes" | "settled";

export type BalanceRow = {
  kind: BalanceRowKind;
  text: string;
};

export type BalanceSectionRequest<T extends BalanceForView = BalanceForView> =
  | "loading"
  | "failed"
  | { status: "loaded"; balances: readonly T[] };

export type BalanceSectionState = "loading" | "failed" | "empty" | "loaded";

/**
 * Builds the text of one row, name first (F5.R4, F5.R5). The name is used exactly as stored.
 * A negative balance shows its absolute amount, so the amount is always a positive number.
 */
export function balanceRow(balance: BalanceForView): BalanceRow {
  const { name, balanceCents } = balance;

  if (balanceCents > 0) {
    return { kind: "owed", text: `${name} is owed ${formatCents(balanceCents)}` };
  }
  if (balanceCents < 0) {
    return { kind: "owes", text: `${name} owes ${formatCents(-balanceCents)}` };
  }
  return { kind: "settled", text: `${name} is settled` };
}

/**
 * Which Balances section state to show. No people gives "empty", with no rows (F5.AC10).
 * People with balances give "loaded". A request in flight or failed gives "loading" or "failed".
 */
export function balanceSectionState(request: BalanceSectionRequest): BalanceSectionState {
  if (request === "loading") {
    return "loading";
  }
  if (request === "failed") {
    return "failed";
  }
  return request.balances.length === 0 ? "empty" : "loaded";
}
