/**
 * Approved copy for the expenses section and the Add expense and Delete dialogs (spec F4, States & errors,
 * approved 2026-11-19). Wording is final: copy it word for word.
 * Pure: no imports from db/, next/, iron-session or @node-rs/argon2.
 */

// Section heading, loading, failed load and empty states
export const EXPENSES_HEADING = "Expenses";
export const EXPENSES_LOADING_MESSAGE = "Loading expenses…";
export const EXPENSES_FAILED_MESSAGE = "We couldn't load the expenses. Try again.";
export const TRY_AGAIN_BUTTON = "Try again";
export const EXPENSES_EMPTY_MESSAGE = "No expenses yet. Add the first one.";
export const EXPENSES_EMPTY_NO_PEOPLE_MESSAGE =
  "Add people to this trip before you add an expense.";
export const ADD_EXPENSE_BUTTON = "Add expense";

// Form labels and buttons
export const DESCRIPTION_LABEL = "Description";
export const AMOUNT_LABEL = "Amount";
export const PAID_BY_LABEL = "Paid by";
export const SHARED_BY_LABEL = "Shared by";
export const SAVE_EXPENSE_BUTTON = "Save expense";
export const SAVING_BUTTON = "Saving…";
export const CANCEL_BUTTON = "Cancel";

// Row button and delete dialog
export const DELETE_ROW_BUTTON = "Delete";
export const DELETE_EXPENSE_BUTTON = "Delete expense";
export const DELETING_BUTTON = "Deleting…";
export const DELETE_DIALOG_BODY = "This removes the expense. This can't be undone.";

/** Delete dialog title. Names the expense (F4.R9). */
export function deleteDialogText(description: string): string {
  return `Delete ${description}?`;
}

/** Accessible name of a row's Delete button: "Delete [description], [amount]". */
export function deleteButtonLabel(description: string, amountText: string): string {
  return `Delete ${description}, ${amountText}`;
}

// Save and delete outcomes
export const SAVE_EXPENSE_FAILED_MESSAGE = "We couldn't save this expense. Try again.";
export const DELETE_EXPENSE_FAILED_MESSAGE = "We couldn't delete this expense. Try again.";
export const RELOAD_PAGE_MESSAGE =
  "Someone in this expense is no longer on the trip. Reload the page and try again.";

// Field messages
export const DESCRIPTION_BLANK_MESSAGE = "Enter a description.";
export const DESCRIPTION_TOO_LONG_MESSAGE = "Descriptions can be up to 100 characters.";
export const AMOUNT_ZERO_OR_INVALID_MESSAGE = "Enter an amount greater than zero.";
export const AMOUNT_COMMA_MESSAGE = "Use digits and a decimal point only. No commas.";
export const AMOUNT_DECIMALS_MESSAGE = "Use at most two decimal places.";
export const AMOUNT_TOO_LARGE_MESSAGE = "Amounts can be up to 1,000,000.00.";
export const PAYER_REQUIRED_MESSAGE = "Choose who paid.";
export const PARTICIPANTS_REQUIRED_MESSAGE = "Choose at least one person to share this.";

export type ExpenseMessageField = "description" | "amount" | "payerId" | "participantIds";

export type ExpenseMessage = {
  message: string;
  /** Set when the message sits next to a field. Names the field as the API does. */
  field?: ExpenseMessageField;
};

/**
 * Maps an error code from the expense rules or the API to its approved copy.
 * Codes with a field sit next to that field. `person_not_on_trip` shows the reload copy and no field.
 * Any other code falls back to the save failure copy, so no error is shown without text.
 */
export function messageForCode(code: string): ExpenseMessage {
  switch (code) {
    case "blank_description":
      return { message: DESCRIPTION_BLANK_MESSAGE, field: "description" };
    case "description_too_long":
      return { message: DESCRIPTION_TOO_LONG_MESSAGE, field: "description" };
    case "invalid_amount":
      return { message: AMOUNT_ZERO_OR_INVALID_MESSAGE, field: "amount" };
    case "amount_comma":
      return { message: AMOUNT_COMMA_MESSAGE, field: "amount" };
    case "too_many_decimals":
      return { message: AMOUNT_DECIMALS_MESSAGE, field: "amount" };
    case "amount_too_large":
      return { message: AMOUNT_TOO_LARGE_MESSAGE, field: "amount" };
    case "payer_required":
      return { message: PAYER_REQUIRED_MESSAGE, field: "payerId" };
    case "participants_required":
      return { message: PARTICIPANTS_REQUIRED_MESSAGE, field: "participantIds" };
    case "person_not_on_trip":
      return { message: RELOAD_PAGE_MESSAGE };
    default:
      return { message: SAVE_EXPENSE_FAILED_MESSAGE };
  }
}
