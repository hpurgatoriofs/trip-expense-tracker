import { describe, expect, it } from "vitest";
import {
  isCurrentSuggestion,
  suggestPayments,
  validatePaymentRequest,
} from "../../src/domain/settle-up";
import { computeBalances } from "../../src/domain/balances";

// Worked example 1 (product.md): Sam paid 90.00 for dinner, Alex paid 30.00 for a taxi,
// both shared by Sam, Alex and Jo. Balances: Sam +50.00, Alex -10.00, Jo -40.00.
const example1 = [
  { id: "sam", balanceCents: 5000 },
  { id: "alex", balanceCents: -1000 },
  { id: "jo", balanceCents: -4000 },
];

function applyPayments(
  balances: { id: string; balanceCents: number }[],
  payments: { payerId: string; payeeId: string; amountCents: number }[],
) {
  const result = balances.map((b) => ({ ...b }));
  for (const payment of payments) {
    const payer = result.find((b) => b.id === payment.payerId);
    const payee = result.find((b) => b.id === payment.payeeId);
    if (!payer || !payee) throw new Error("unknown person");
    payer.balanceCents += payment.amountCents;
    payee.balanceCents -= payment.amountCents;
  }
  return result;
}

describe("suggestPayments", () => {
  it("F6.AC1 worked example 1 suggests Jo pays Sam 40.00 then Alex pays Sam 10.00", () => {
    expect(suggestPayments(example1)).toEqual([
      { payerId: "jo", payeeId: "sam", amountCents: 4000 },
      { payerId: "alex", payeeId: "sam", amountCents: 1000 },
    ]);
  });

  it("F6.AC2 two equal debtors are matched in the order added", () => {
    // Sam paid 30.00 shared by Sam, Alex and Jo: Sam +20.00, Alex -10.00, Jo -10.00.
    const balances = [
      { id: "sam", balanceCents: 2000 },
      { id: "alex", balanceCents: -1000 },
      { id: "jo", balanceCents: -1000 },
    ];
    expect(suggestPayments(balances)).toEqual([
      { payerId: "alex", payeeId: "sam", amountCents: 1000 },
      { payerId: "jo", payeeId: "sam", amountCents: 1000 },
    ]);
  });

  it("F6.AC3 after Jo pays Sam 40.00 the only suggestion is Alex pays Sam 10.00", () => {
    const afterPayment = applyPayments(example1, [
      { payerId: "jo", payeeId: "sam", amountCents: 4000 },
    ]);
    expect(suggestPayments(afterPayment)).toEqual([
      { payerId: "alex", payeeId: "sam", amountCents: 1000 },
    ]);
  });

  it("F6.AC4 after the 40.00 payment Sam is owed 10.00, Alex owes 10.00 and Jo is settled", () => {
    const afterPayment = applyPayments(example1, [
      { payerId: "jo", payeeId: "sam", amountCents: 4000 },
    ]);
    expect(afterPayment).toEqual([
      { id: "sam", balanceCents: 1000 },
      { id: "alex", balanceCents: -1000 },
      { id: "jo", balanceCents: 0 },
    ]);
  });

  it("F6.AC5 applying every suggestion leaves every balance at zero", () => {
    const suggestions = suggestPayments(example1);
    const after = applyPayments(example1, suggestions);
    expect(after.every((b) => b.balanceCents === 0)).toBe(true);
    expect(suggestPayments(after)).toEqual([]);
  });

  it("F6.AC5 worked example 2 rounding case ends with zero balances", () => {
    // Product.md Example 2: Sam pays 10.00 shared by three; shares are 3.34, 3.33, 3.33.
    const balances = computeBalances({
      people: [{ id: "sam" }, { id: "alex" }, { id: "jo" }],
      expenses: [
        {
          amountCents: 1000,
          payerId: "sam",
          participants: [
            { personId: "sam", shareCents: 334 },
            { personId: "alex", shareCents: 333 },
            { personId: "jo", shareCents: 333 },
          ],
        },
      ],
      payments: [],
    });
    const suggestions = suggestPayments(balances);
    expect(suggestions).toEqual([
      { payerId: "alex", payeeId: "sam", amountCents: 333 },
      { payerId: "jo", payeeId: "sam", amountCents: 333 },
    ]);
    const after = applyPayments(balances, suggestions);
    expect(after.every((b) => b.balanceCents === 0)).toBe(true);
  });

  it("F6.AC11 no expenses gives no suggestions", () => {
    const balances = computeBalances({
      people: [{ id: "sam" }, { id: "alex" }, { id: "jo" }],
      expenses: [],
      payments: [],
    });
    expect(suggestPayments(balances)).toEqual([]);
  });

  it("F6.AC5 refuses balances that do not sum to zero (product.md R5)", () => {
    expect(() =>
      suggestPayments([
        { id: "sam", balanceCents: 100 },
        { id: "alex", balanceCents: -50 },
      ]),
    ).toThrow(Error);
  });
});

describe("isCurrentSuggestion", () => {
  const suggestions = [
    { payerId: "jo", payeeId: "sam", amountCents: 4000 },
    { payerId: "alex", payeeId: "sam", amountCents: 1000 },
  ];

  it("F6.AC6 an amount that differs from the suggestion is not current", () => {
    expect(
      isCurrentSuggestion(suggestions, {
        payerId: "jo",
        payeeId: "sam",
        amountCents: 3999,
      }),
    ).toBe(false);
    expect(
      isCurrentSuggestion(suggestions, {
        payerId: "jo",
        payeeId: "sam",
        amountCents: 4000,
      }),
    ).toBe(true);
  });

  it("F6.AC6 a different payer or payee is not current", () => {
    expect(
      isCurrentSuggestion(suggestions, {
        payerId: "sam",
        payeeId: "jo",
        amountCents: 4000,
      }),
    ).toBe(false);
  });
});

describe("validatePaymentRequest", () => {
  it("F6.AC7 payer equal to payee is refused", () => {
    expect(
      validatePaymentRequest({
        payerId: "sam",
        payeeId: "sam",
        amountCents: 1000,
      }),
    ).toEqual({ ok: false, error: "invalid_payment" });
  });

  it("F6.AC7 zero and negative amounts are refused", () => {
    expect(
      validatePaymentRequest({
        payerId: "jo",
        payeeId: "sam",
        amountCents: 0,
      }),
    ).toEqual({ ok: false, error: "invalid_payment" });
    expect(
      validatePaymentRequest({
        payerId: "jo",
        payeeId: "sam",
        amountCents: -100,
      }),
    ).toEqual({ ok: false, error: "invalid_payment" });
  });

  it("F6.AC7 a fractional or unsafe amount is refused and a valid request is accepted", () => {
    expect(
      validatePaymentRequest({
        payerId: "jo",
        payeeId: "sam",
        amountCents: 10.5,
      }),
    ).toEqual({ ok: false, error: "invalid_payment" });
    expect(
      validatePaymentRequest({
        payerId: "jo",
        payeeId: "sam",
        amountCents: Number.MAX_SAFE_INTEGER + 1,
      }),
    ).toEqual({ ok: false, error: "invalid_payment" });
    expect(
      validatePaymentRequest({
        payerId: "jo",
        payeeId: "sam",
        amountCents: 4000,
      }),
    ).toEqual({ ok: true });
  });

  it("F6.AC7 an empty payer or payee id is refused", () => {
    expect(
      validatePaymentRequest({ payerId: "", payeeId: "sam", amountCents: 100 }),
    ).toEqual({ ok: false, error: "invalid_payment" });
    expect(
      validatePaymentRequest({ payerId: "jo", payeeId: "", amountCents: 100 }),
    ).toEqual({ ok: false, error: "invalid_payment" });
  });
});
