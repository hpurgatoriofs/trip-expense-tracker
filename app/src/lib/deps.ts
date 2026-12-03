// Real dependencies for the trip and people routes (F2.R5, F2.R11, F3.R11). Built once, on first use, so
// that importing this module does not open the database or read the environment. Only the route
// handlers import it.

import { createIronSessionStore } from "@/auth/iron-session-store";
import { createPersonUsage } from "@/db/person-usage";
import { getDb } from "@/db/client";
import { createPersonStore } from "@/db/person-store";
import { createTripStore } from "@/db/trip-store";
import { loadConfig } from "@/lib/config";
import { logger } from "@/lib/logger";
import type { Logger } from "@/ports/logger";
import type { PersonStore } from "@/ports/person-store";
import type { PersonUsage } from "@/ports/person-usage";
import type { SessionStore } from "@/ports/session-store";
import type { TripStore } from "@/ports/trip-store";

export type TripDeps = {
  session: SessionStore;
  trips: TripStore;
  /** Returns the current time. */
  now: () => Date;
  /** Returns a new unique trip id. */
  newId: () => string;
  logger: Logger;
};

export type PeopleDeps = TripDeps & {
  people: PersonStore;
  /** The "is this person in use?" check that blocks removal (F3.R9). */
  usage: PersonUsage;
};

let appDeps: PeopleDeps | undefined;

// One object serves both the trip and the people routes, so the session store and the database
// handle are created once.
function buildDeps(): PeopleDeps {
  if (!appDeps) {
    const db = getDb();
    appDeps = {
      session: createIronSessionStore(loadConfig()),
      trips: createTripStore(db),
      people: createPersonStore(db),
      usage: createPersonUsage(),
      now: () => new Date(),
      newId: () => crypto.randomUUID(),
      logger,
    };
  }
  return appDeps;
}

export function getTripDeps(): TripDeps {
  return buildDeps();
}

export function getPeopleDeps(): PeopleDeps {
  return buildDeps();
}
