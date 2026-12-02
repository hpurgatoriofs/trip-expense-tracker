// In-memory fake for the PersonUsage port (F3). Tests set `inUse` to the person ids that
// count as in an expense or payment. `checkCalls` proves whether the usage check ran at all,
// for example that a person not found makes no usage check.

import type { PersonUsage } from "../../src/ports/person-usage";

export class InMemoryPersonUsage implements PersonUsage {
  /** Person ids that are in an expense or payment. Settable by tests. */
  inUse = new Set<string>();
  /** Number of isInUse calls. */
  checkCalls = 0;

  async isInUse(personId: string): Promise<boolean> {
    this.checkCalls += 1;
    return this.inUse.has(personId);
  }
}
