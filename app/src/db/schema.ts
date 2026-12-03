import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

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
