import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

// Times are stored as ISO 8601 UTC text, for example 2026-11-19T10:00:00.000Z.
// The email is stored lower-cased; the CHECK enforces it at the database level.
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [check("users_email_lowercase", sql`${table.email} = lower(${table.email})`)],
);

// A trip belongs to one user. The owner reference has no cascade: users are not
// deleted in the MVP. Trip names are stored trimmed; the CHECK enforces 1 to 100 characters.
export const trips = sqliteTable(
  "trips",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    check("trips_name_length", sql`length(${table.name}) BETWEEN 1 AND 100`),
    index("trips_owner_created").on(table.ownerId, table.createdAt),
  ],
);

// A person belongs to one trip. Names are stored trimmed with capitals kept (1 to 50
// characters); name_key is the trimmed name in lower case, set by personNameKey in
// domain code, and is unique per trip (F3.R4). position orders people per trip (F3.R6).
// Deleting a trip deletes its people. F4 and F6 reference people(id) without cascade,
// so the database refuses to delete a person who is still in use.
export const people = sqliteTable(
  "people",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    position: integer("position").notNull(),
    addedAt: text("added_at").notNull(),
  },
  (table) => [
    check("people_name_length", sql`length(${table.name}) BETWEEN 1 AND 50`),
    unique("people_trip_name_key").on(table.tripId, table.nameKey),
    unique("people_trip_position").on(table.tripId, table.position),
    unique("people_trip_id").on(table.tripId, table.id),
  ],
);

// An expense belongs to one trip and is removed with it (trip_id cascades, F4.R11, F2.R9).
// payer_id references people(id) without cascade, so the database refuses to delete a
// person who is a payer (F3.R9, F4.R13). amount_cents is whole cents, 1 to 100000000
// (1,000,000.00, F4.AC5, F4.AC7). position orders expenses within a trip (F4.R7 tie-break).
// Trip membership of the payer and participants is checked in the store (F4.R12).
export const expenses = sqliteTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    payerId: text("payer_id")
      .notNull()
      .references(() => people.id, { onDelete: "no action" }),
    position: integer("position").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    check("expenses_description_length", sql`length(${table.description}) BETWEEN 1 AND 100`),
    check(
      "expenses_amount_range",
      sql`${table.amountCents} > 0 AND ${table.amountCents} <= 100000000`,
    ),
    unique("expenses_trip_position").on(table.tripId, table.position),
    index("expenses_payer_id").on(table.payerId),
  ],
);

// One row per person who shares an expense. expense_id cascades, so deleting an expense
// removes its rows. person_id references people(id) without cascade (F3.R9). share_cents
// is whole cents and never negative. The shares must add up to the expense amount; the
// store checks that in its transaction.
export const expenseParticipants = sqliteTable(
  "expense_participants",
  {
    expenseId: text("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    personId: text("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "no action" }),
    shareCents: integer("share_cents").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.expenseId, table.personId] }),
    check("expense_participants_share_nonnegative", sql`${table.shareCents} >= 0`),
    index("expense_participants_person_id").on(table.personId),
  ],
);

// A payment is a recorded settle-up transfer from payer to payee (F6.R6, F6.R9). It belongs
// to one trip and is removed with it (trip_id cascades, F2.R9). payer_id and payee_id are
// composite foreign keys to people(trip_id, id), so a payment can only name people of its
// own trip. They use NO ACTION, not CASCADE: the database refuses to delete a person who is
// in a payment (F3.R9, F3.AC11). amount_cents is whole cents above zero. position orders
// payments within a trip, newest first (F6.R9). created_at is ISO 8601 UTC.
export const payments = sqliteTable(
  "payments",
  {
    id: text("id").primaryKey(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    payerId: text("payer_id").notNull(),
    payeeId: text("payee_id").notNull(),
    position: integer("position").notNull(),
    amountCents: integer("amount_cents").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    check("payments_amount_positive", sql`${table.amountCents} > 0`),
    check("payments_payer_payee_differ", sql`${table.payerId} <> ${table.payeeId}`),
    unique("payments_trip_position").on(table.tripId, table.position),
    foreignKey({
      name: "payments_payer_fk",
      columns: [table.tripId, table.payerId],
      foreignColumns: [people.tripId, people.id],
    }).onDelete("no action"),
    foreignKey({
      name: "payments_payee_fk",
      columns: [table.tripId, table.payeeId],
      foreignColumns: [people.tripId, people.id],
    }).onDelete("no action"),
    index("payments_payer_id").on(table.payerId),
    index("payments_payee_id").on(table.payeeId),
  ],
);
