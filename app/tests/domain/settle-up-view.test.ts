import { describe, expect, it } from "vitest";
import {
  deleteDialogText,
  paymentRow,
  settleUpSectionState,
  suggestionRow,
} from "../../src/domain/settle-up-view";
import {
  SETTLE_UP_FAILED_MESSAGE,
  SETTLE_UP_LOADING_MESSAGE,
  SETTLE_UP_NOTE,
  SETTLE_UP_NO_PAYMENTS_MESSAGE,
  SETTLE_UP_SETTLED_MESSAGE,
} from "../../src/domain/settle-up-messages";

// 12:00 UTC on 18 Nov 2026 is still 18 Nov in New York and in UTC (F2.R7).
const RECORDED_AT = "2026-11-18T12:00:00.000Z";

const JO_PAYS_SAM = { payerName: "Jo", payeeName: "Sam", amountCents: 4000 };

describe("settle-up view", () => {
  it('F6.AC4 a payment row reads "Jo paid Sam 40.00"', () => {
    const row = paymentRow({
      payerName: "Jo",
      payeeName: "Sam",
      amountCents: 4000,
      createdAt: RECORDED_AT,
      timeZone: "UTC",
    });
    expect(row.text).toBe("Jo paid Sam 40.00");
  });

  it("F6.AC14 a payment recorded on 18 Nov 2026 shows that date", () => {
    const row = paymentRow({
      payerName: "Jo",
      payeeName: "Sam",
      amountCents: 4000,
      createdAt: RECORDED_AT,
      timeZone: "America/New_York",
    });
    expect(row).toEqual({ text: "Jo paid Sam 40.00", dateLabel: "18 Nov 2026" });
  });

  it('F6.AC15 a suggestion row reads "Jo pays Sam 40.00" with the Mark as paid label', () => {
    const row = suggestionRow(JO_PAYS_SAM);
    expect(row.text).toBe("Jo pays Sam 40.00");
    expect(row.buttonLabel).toBe("Mark as paid");
  });

  it('F6.AC4 the button name is "Mark Jo pays Sam 40.00 as paid"', () => {
    expect(suggestionRow(JO_PAYS_SAM).buttonName).toBe("Mark Jo pays Sam 40.00 as paid");
  });

  it("F6.AC5 no suggestions gives Everyone is settled up. with the payments still listed", () => {
    const state = settleUpSectionState({
      status: "loaded",
      suggestions: [],
      payments: [
        { payerName: "Jo", payeeName: "Sam", amountCents: 4000, createdAt: RECORDED_AT, timeZone: "UTC" },
      ],
    });
    expect(state).toMatchObject({
      status: "loaded",
      settledCopy: "Everyone is settled up.",
      emptyPaymentsCopy: null,
      suggestions: [],
    });
    expect(state).toMatchObject({
      payments: [{ text: "Jo paid Sam 40.00", dateLabel: "18 Nov 2026" }],
    });
  });

  it("F6.AC11 no suggestions and no payments give the settled copy and the empty payments copy", () => {
    const state = settleUpSectionState({ status: "loaded", suggestions: [], payments: [] });
    expect(state).toEqual({
      status: "loaded",
      note: SETTLE_UP_NOTE,
      suggestions: [],
      payments: [],
      settledCopy: "Everyone is settled up.",
      emptyPaymentsCopy: "No payments yet.",
    });
  });

  it("F6.AC16 a loaded section always carries the note", () => {
    const withSuggestion = settleUpSectionState({
      status: "loaded",
      suggestions: [JO_PAYS_SAM],
      payments: [],
    });
    const withPayment = settleUpSectionState({
      status: "loaded",
      suggestions: [],
      payments: [
        { payerName: "Jo", payeeName: "Sam", amountCents: 4000, createdAt: RECORDED_AT, timeZone: "UTC" },
      ],
    });
    expect(withSuggestion).toMatchObject({ note: "Money moves outside the app. Mark a payment as paid once it's done." });
    expect(withPayment).toMatchObject({ note: "Money moves outside the app. Mark a payment as paid once it's done." });
    expect(withSuggestion).toMatchObject({
      status: "loaded",
      settledCopy: null,
      emptyPaymentsCopy: "No payments yet.",
      suggestions: [{ text: "Jo pays Sam 40.00", buttonLabel: "Mark as paid", buttonName: "Mark Jo pays Sam 40.00 as paid" }],
    });
  });

  it("F6.AC8 the delete dialog body names the payment", () => {
    const dialog = deleteDialogText({ payerName: "Jo", payeeName: "Sam", amountCents: 4000 });
    expect(dialog).toEqual({
      title: "Delete this payment?",
      body: "Jo paid Sam 40.00 will be removed and the balances will update.",
      confirmLabel: "Delete payment",
      deletingLabel: "Deleting…",
      cancelLabel: "Cancel",
    });
  });

  it("F6.AC16 the loading and failed states give their approved copy", () => {
    expect(settleUpSectionState("loading")).toBe("loading");
    expect(settleUpSectionState("failed")).toBe("failed");
    expect(SETTLE_UP_LOADING_MESSAGE).toBe("Loading…");
    expect(SETTLE_UP_FAILED_MESSAGE).toBe("We couldn't load settle up. Try again.");
    expect(SETTLE_UP_SETTLED_MESSAGE).toBe("Everyone is settled up.");
    expect(SETTLE_UP_NO_PAYMENTS_MESSAGE).toBe("No payments yet.");
  });
});
