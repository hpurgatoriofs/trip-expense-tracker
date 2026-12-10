// Real dependencies for the trip, people and expense routes (F2.R5, F2.R11, F3.R11, F4.R14).
// Built once, on first use, so that importing this module does not open the database or read the
// environment. Only the route handlers import it.

import { createIronSessionStore } from "@/auth/iron-session-store";
import { createExpenseStore } from "@/db/expense-store";
import { createExpenseUsage } from "@/db/expense-usage";
import { getDb } from "@/db/client";
import { createPaymentStore } from "@/db/payment-store";
import { createPaymentUsage } from "@/db/payment-usage";
import { createPersonStore } from "@/db/person-store";
import { createTripStore } from "@/db/trip-store";
import { loadConfig } from "@/lib/config";
import { logger } from "@/lib/logger";
import { makePersonUsage } from "@/services/person-usage";
import type { ExpenseStore } from "@/ports/expense-store";
import type { Logger } from "@/ports/logger";
import type { PaymentReader } from "@/ports/payment-reader";
import type { PaymentStore } from "@/ports/payment-store";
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
  /** The "is this person in use?" check that blocks removal (F3.R9, F4.AC19). */
  usage: PersonUsage;
};

export type ExpenseDeps = PeopleDeps & {
  expenses: ExpenseStore;
};

export type BalanceDeps = ExpenseDeps & {
  payments: PaymentReader;
};

export type PaymentDeps = BalanceDeps & { payments: PaymentStore };

let appDeps: PaymentDeps | undefined;

// One object serves the trip, people, expense, balance and payment routes, so the session store and
// the database handle are created once.
function buildDeps(): PaymentDeps {
  if (!appDeps) {
    const db = getDb();
    const trips = createTripStore(db);
    const people = createPersonStore(db);
    const expenses = createExpenseStore(db);
    const payments = createPaymentStore(db);
    appDeps = {
      session: createIronSessionStore(loadConfig()),
      trips,
      people,
      expenses,
      payments,
      // A person is in use when an expense names them (F4.AC19) or a payment names them (F6).
      usage: makePersonUsage({ expenses: createExpenseUsage(db), payments: createPaymentUsage(db) }),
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

export function getExpenseDeps(): ExpenseDeps {
  return buildDeps();
}

export function getBalanceDeps(): BalanceDeps {
  return buildDeps();
}

export function getPaymentDeps(): PaymentDeps {
  return buildDeps();
}
