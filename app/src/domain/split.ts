// Equal split of an expense between participants (F4.R5, product.md R3).
// Pure function. Integer cents only; no floats are used for amounts (project-rules: Data and money).

export type Share = {
  personId: string;
  shareCents: number;
};

/**
 * Splits amountCents equally between the participants, in the order given.
 * Each share is floor(amountCents / n). The leftover cents go one each to the
 * first participants in the list. The caller passes participants in trip order,
 * so the earliest-added participants receive the leftover cents.
 * The shares always add up to amountCents.
 * Throws when the list is empty, because the service guarantees at least one participant.
 */
export function splitEqually(
  amountCents: number,
  participantIds: readonly string[],
): Share[] {
  const n = participantIds.length;
  if (n === 0) {
    throw new Error("splitEqually needs at least one participant");
  }

  const base = Math.floor(amountCents / n);
  const leftover = amountCents - base * n;

  return participantIds.map((personId, index) => ({
    personId,
    shareCents: index < leftover ? base + 1 : base,
  }));
}
