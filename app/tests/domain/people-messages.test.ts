import { describe, expect, it } from "vitest";
import {
  ADD_PERSON_BUTTON,
  ADD_PERSON_FAILED_MESSAGE,
  ADDING_BUTTON,
  CANCEL_BUTTON,
  PEOPLE_EMPTY_MESSAGE,
  PEOPLE_FAILED_MESSAGE,
  PEOPLE_HEADING,
  PEOPLE_LOADING_MESSAGE,
  PERSON_NAME_BLANK_MESSAGE,
  PERSON_NAME_LABEL,
  PERSON_NAME_TOO_LONG_MESSAGE,
  REMOVE_BUTTON,
  REMOVE_DIALOG_BODY,
  REMOVE_FAILED_MESSAGE,
  REMOVE_REFUSED_MESSAGE,
  REMOVING_BUTTON,
  TRY_AGAIN_BUTTON,
  nameTakenMessage,
  removeTitle,
} from "../../src/domain/people-messages";

describe("people messages", () => {
  it("F3.AC2 blank-name copy matches the approved text", () => {
    expect(PERSON_NAME_BLANK_MESSAGE).toBe("Enter a name.");
  });

  it("F3.AC3 length copy matches the approved text", () => {
    expect(PERSON_NAME_TOO_LONG_MESSAGE).toBe("Names can be up to 50 characters.");
  });

  it("F3.AC5 duplicate copy uses the stored name", () => {
    expect(nameTakenMessage("Sam")).toBe("Sam is already on this trip.");
    expect(nameTakenMessage("Anna-Lee")).toBe("Anna-Lee is already on this trip.");
  });

  it("F3.AC9 remove dialog copy matches the approved text", () => {
    expect(removeTitle("Sam")).toBe("Remove Sam?");
    expect(REMOVE_DIALOG_BODY).toBe("They will be removed from this trip. This can't be undone.");
    expect(REMOVE_BUTTON).toBe("Remove");
    expect(CANCEL_BUTTON).toBe("Cancel");
  });

  it("F3.AC9 remove failure and in-flight copy match the approved text", () => {
    expect(REMOVE_FAILED_MESSAGE).toBe("We couldn't remove this person. Try again.");
    expect(REMOVING_BUTTON).toBe("Removing…");
    expect(ADDING_BUTTON).toBe("Adding…");
  });

  it("F3.AC10 refused-removal copy matches the approved text", () => {
    expect(REMOVE_REFUSED_MESSAGE).toBe(
      "This person is in an expense or payment, so they can't be removed.",
    );
  });

  it("F3.AC7 loading and empty copy match the approved text", () => {
    expect(PEOPLE_LOADING_MESSAGE).toBe("Loading people…");
    expect(PEOPLE_EMPTY_MESSAGE).toBe("No people yet. Add the people on this trip.");
  });

  it("F3.AC15 failed-load copy matches the approved text", () => {
    expect(PEOPLE_FAILED_MESSAGE).toBe("We couldn't load the people. Try again.");
    expect(TRY_AGAIN_BUTTON).toBe("Try again");
    expect(ADD_PERSON_FAILED_MESSAGE).toBe("We couldn't add this person. Try again.");
  });

  it("F3.AC7 heading, field label and button copy match the approved text", () => {
    expect(PEOPLE_HEADING).toBe("People");
    expect(PERSON_NAME_LABEL).toBe("Person name");
    expect(ADD_PERSON_BUTTON).toBe("Add");
  });
});
