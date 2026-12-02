// The "is this person in use?" check (F3.R9), Drizzle side. Until F4 and F6 add the expense and
// payment reads, no expense or payment exists, so no person is in use and removal is allowed.
// F4 adds the expense check and F6 adds the payment check to this file, each with its own tests.
// Once F4 and F6 create the expense and payment tables, their foreign keys to people (no cascade)
// refuse the delete of a referenced person, which closes the race with this check.

import type { PersonUsage } from "../ports/person-usage";

export function createPersonUsage(): PersonUsage {
  return {
    async isInUse(): Promise<boolean> {
      return false;
    },
  };
}
