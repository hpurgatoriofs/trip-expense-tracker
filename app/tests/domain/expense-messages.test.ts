import { describe, expect, it } from "vitest";
import {
  ADD_EXPENSE_BUTTON,
  AMOUNT_COMMA_MESSAGE,
  AMOUNT_DECIMALS_MESSAGE,
  AMOUNT_TOO_LARGE_MESSAGE,
  AMOUNT_ZERO_OR_INVALID_MESSAGE,
  CANCEL_BUTTON,
  DELETE_DIALOG_BODY,
  DELETE_EXPENSE_BUTTON,
  DELETE_EXPENSE_FAILED_MESSAGE,
  DELETE_ROW_BUTTON,
  DELETING_BUTTON,
  DESCRIPTION_BLANK_MESSAGE,
  DESCRIPTION_LABEL,
  DESCRIPTION_TOO_LONG_MESSAGE,
  AMOUNT_LABEL,
  EXPENSES_EMPTY_MESSAGE,
  EXPENSES_EMPTY_NO_PEOPLE_MESSAGE,
  EXPENSES_FAILED_MESSAGE,
  EXPENSES_HEADING,
  EXPENSES_LOADING_MESSAGE,
  PAID_BY_LABEL,
  PARTICIPANTS_REQUIRED_MESSAGE,
  PAYER_REQUIRED_MESSAGE,
  RELOAD_PAGE_MESSAGE,
  SAVE_EXPENSE_BUTTON,
  SAVE_EXPENSE_FAILED_MESSAGE,
  SAVING_BUTTON,
  SHARED_BY_LABEL,
  TRY_AGAIN_BUTTON,
  deleteButtonLabel,
  deleteDialogText,
  messageForCode,
} from "../../src/domain/expense-messages";

describe("expense messages", () => {
  it("F4.AC2 blank-description copy matches the approved text", () => {
    expect(DESCRIPTION_BLANK_MESSAGE).toBe("Enter a description.");
    expect(messageForCode("blank_description")).toEqual({
      message: "Enter a description.",
      field: "description",
    });
  });

  it("F4.AC3 length copy matches the approved text", () => {
    expect(DESCRIPTION_TOO_LONG_MESSAGE).toBe("Descriptions can be up to 100 characters.");
    expect(messageForCode("description_too_long")).toEqual({
      message: "Descriptions can be up to 100 characters.",
      field: "description",
    });
  });

  it("F4.AC5 zero-amount copy matches the approved text", () => {
    expect(AMOUNT_ZERO_OR_INVALID_MESSAGE).toBe("Enter an amount greater than zero.");
    expect(messageForCode("invalid_amount")).toEqual({
      message: "Enter an amount greater than zero.",
      field: "amount",
    });
  });

  it("F4.AC26 partial amounts use the zero-amount copy", () => {
    // ".5" and "10." are refused with invalid_amount, which shows the zero-amount copy.
    expect(messageForCode("invalid_amount").message).toBe("Enter an amount greater than zero.");
  });

  it("F4.AC6 decimal-places copy matches the approved text", () => {
    expect(AMOUNT_DECIMALS_MESSAGE).toBe("Use at most two decimal places.");
    expect(messageForCode("too_many_decimals")).toEqual({
      message: "Use at most two decimal places.",
      field: "amount",
    });
  });

  it("F4.AC7 maximum-amount copy matches the approved text", () => {
    expect(AMOUNT_TOO_LARGE_MESSAGE).toBe("Amounts can be up to 1,000,000.00.");
    expect(messageForCode("amount_too_large")).toEqual({
      message: "Amounts can be up to 1,000,000.00.",
      field: "amount",
    });
  });

  it("F4.AC24 comma copy matches the approved text", () => {
    expect(AMOUNT_COMMA_MESSAGE).toBe("Use digits and a decimal point only. No commas.");
    expect(messageForCode("amount_comma")).toEqual({
      message: "Use digits and a decimal point only. No commas.",
      field: "amount",
    });
  });

  it("F4.AC8 payer copy matches the approved text", () => {
    expect(PAYER_REQUIRED_MESSAGE).toBe("Choose who paid.");
    expect(messageForCode("payer_required")).toEqual({
      message: "Choose who paid.",
      field: "payerId",
    });
  });

  it("F4.AC9 participant copy matches the approved text", () => {
    expect(PARTICIPANTS_REQUIRED_MESSAGE).toBe("Choose at least one person to share this.");
    expect(messageForCode("participants_required")).toEqual({
      message: "Choose at least one person to share this.",
      field: "participantIds",
    });
  });

  it("F4.AC18 reload copy matches the approved text", () => {
    expect(RELOAD_PAGE_MESSAGE).toBe(
      "Someone in this expense is no longer on the trip. Reload the page and try again.",
    );
    expect(messageForCode("person_not_on_trip")).toEqual({ message: RELOAD_PAGE_MESSAGE });
  });

  it("F4.AC1 save failure copy matches the approved text", () => {
    expect(SAVE_EXPENSE_FAILED_MESSAGE).toBe("We couldn't save this expense. Try again.");
    expect(messageForCode("internal")).toEqual({ message: SAVE_EXPENSE_FAILED_MESSAGE });
  });

  it("F4.AC17 delete dialog and failure copy match the approved text", () => {
    expect(deleteDialogText("Hotel")).toBe("Delete Hotel?");
    expect(deleteDialogText("Lunch with Sam")).toBe("Delete Lunch with Sam?");
    expect(DELETE_DIALOG_BODY).toBe("This removes the expense. This can't be undone.");
    expect(DELETE_EXPENSE_BUTTON).toBe("Delete expense");
    expect(CANCEL_BUTTON).toBe("Cancel");
    expect(DELETE_EXPENSE_FAILED_MESSAGE).toBe("We couldn't delete this expense. Try again.");
    expect(deleteButtonLabel("Hotel", "120.00")).toBe("Delete Hotel, 120.00");
    expect(DELETE_ROW_BUTTON).toBe("Delete");
  });

  it("F4.AC15 section headings and empty and loading copy match the approved text", () => {
    expect(EXPENSES_HEADING).toBe("Expenses");
    expect(EXPENSES_LOADING_MESSAGE).toBe("Loading expenses…");
    expect(EXPENSES_EMPTY_MESSAGE).toBe("No expenses yet. Add the first one.");
    expect(ADD_EXPENSE_BUTTON).toBe("Add expense");
    expect(DESCRIPTION_LABEL).toBe("Description");
    expect(AMOUNT_LABEL).toBe("Amount");
    expect(PAID_BY_LABEL).toBe("Paid by");
    expect(SHARED_BY_LABEL).toBe("Shared by");
    expect(SAVE_EXPENSE_BUTTON).toBe("Save expense");
    expect(SAVING_BUTTON).toBe("Saving…");
    expect(DELETING_BUTTON).toBe("Deleting…");
  });

  it("F4.AC27 failed-load copy and Try again label match the approved text", () => {
    expect(EXPENSES_FAILED_MESSAGE).toBe("We couldn't load the expenses. Try again.");
    expect(TRY_AGAIN_BUTTON).toBe("Try again");
  });

  it("F4.AC20 empty copy for a trip with no people matches the approved text", () => {
    expect(EXPENSES_EMPTY_NO_PEOPLE_MESSAGE).toBe(
      "Add people to this trip before you add an expense.",
    );
  });
});
