import { describe, expect, it } from "vitest";
import {
  DELETE_PAYMENT_CANCEL_LABEL,
  DELETE_PAYMENT_CONFIRM_LABEL,
  DELETE_PAYMENT_DELETING_LABEL,
  DELETE_PAYMENT_DIALOG_BODY_TEMPLATE,
  DELETE_PAYMENT_DIALOG_TITLE,
  MARK_AS_PAID_LABEL,
  MARK_AS_PAID_SAVING_LABEL,
  SETTLE_UP_FAILED_MESSAGE,
  SETTLE_UP_HEADING,
  SETTLE_UP_LOADING_MESSAGE,
  SETTLE_UP_NO_PAYMENTS_MESSAGE,
  SETTLE_UP_NOTE,
  SETTLE_UP_REFUSED_MESSAGE,
  SETTLE_UP_SETTLED_MESSAGE,
} from "../../src/domain/settle-up-messages";

describe("settle-up messages", () => {
  it("F6.AC16 note text matches the approved copy", () => {
    expect(SETTLE_UP_NOTE).toBe("Money moves outside the app. Mark a payment as paid once it's done.");
    expect(SETTLE_UP_HEADING).toBe("Settle up");
  });

  it("F6.AC6 refusal message matches the approved copy", () => {
    expect(SETTLE_UP_REFUSED_MESSAGE).toBe("This payment has changed. Refresh to see the latest.");
  });

  it("F6.AC11 settled and empty-payments copy match the approved text", () => {
    expect(SETTLE_UP_SETTLED_MESSAGE).toBe("Everyone is settled up.");
    expect(SETTLE_UP_NO_PAYMENTS_MESSAGE).toBe("No payments yet.");
  });

  it("F6.AC16 loading, failed and button copy match the approved text", () => {
    expect(SETTLE_UP_LOADING_MESSAGE).toBe("Loading…");
    expect(SETTLE_UP_FAILED_MESSAGE).toBe("We couldn't load settle up. Try again.");
    expect(MARK_AS_PAID_LABEL).toBe("Mark as paid");
    expect(MARK_AS_PAID_SAVING_LABEL).toBe("Saving…");
  });

  it("F6.AC8 delete dialog copy matches the approved text", () => {
    expect(DELETE_PAYMENT_DIALOG_TITLE).toBe("Delete this payment?");
    expect(DELETE_PAYMENT_DIALOG_BODY_TEMPLATE).toBe(
      "[Payer] paid [Payee] [amount] will be removed and the balances will update.",
    );
    expect(DELETE_PAYMENT_CONFIRM_LABEL).toBe("Delete payment");
    expect(DELETE_PAYMENT_DELETING_LABEL).toBe("Deleting…");
    expect(DELETE_PAYMENT_CANCEL_LABEL).toBe("Cancel");
  });
});
