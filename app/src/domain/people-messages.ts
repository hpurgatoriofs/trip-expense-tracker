/**
 * Approved copy for the People section (spec F3, States & errors, approved 2026-11-19).
 * Wording is final: copy it word for word. Pure: no imports from db/, next/, iron-session or @node-rs/argon2.
 */

// Section heading and add form
export const PEOPLE_HEADING = "People";
export const PERSON_NAME_LABEL = "Person name";
export const ADD_PERSON_BUTTON = "Add";
export const ADDING_BUTTON = "Adding…";

// Add form errors
export const PERSON_NAME_BLANK_MESSAGE = "Enter a name.";
export const PERSON_NAME_TOO_LONG_MESSAGE = "Names can be up to 50 characters.";
export const ADD_PERSON_FAILED_MESSAGE = "We couldn't add this person. Try again.";

/** Duplicate name message. `storedName` is the existing person's name as stored (F3.R4, F3.AC5). */
export function nameTakenMessage(storedName: string): string {
  return `${storedName} is already on this trip.`;
}

// Loading, failed load and empty states
export const PEOPLE_LOADING_MESSAGE = "Loading people…";
export const PEOPLE_FAILED_MESSAGE = "We couldn't load the people. Try again.";
export const TRY_AGAIN_BUTTON = "Try again";
export const PEOPLE_EMPTY_MESSAGE = "No people yet. Add the people on this trip.";

// Remove dialog
export function removeTitle(name: string): string {
  return `Remove ${name}?`;
}
export const REMOVE_DIALOG_BODY = "They will be removed from this trip. This can't be undone.";
export const REMOVE_BUTTON = "Remove";
export const CANCEL_BUTTON = "Cancel";
export const REMOVING_BUTTON = "Removing…";

// Remove outcomes
export const REMOVE_REFUSED_MESSAGE =
  "This person is in an expense or payment, so they can't be removed.";
export const REMOVE_FAILED_MESSAGE = "We couldn't remove this person. Try again.";
