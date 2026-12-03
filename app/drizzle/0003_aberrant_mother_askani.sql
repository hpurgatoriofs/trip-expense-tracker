CREATE TABLE `expense_participants` (
	`expense_id` text NOT NULL,
	`person_id` text NOT NULL,
	`share_cents` integer NOT NULL,
	PRIMARY KEY(`expense_id`, `person_id`),
	FOREIGN KEY (`expense_id`) REFERENCES `expenses`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expense_participants_share_nonnegative" CHECK("expense_participants"."share_cents" >= 0)
);
--> statement-breakpoint
CREATE INDEX `expense_participants_person_id` ON `expense_participants` (`person_id`);--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`description` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`payer_id` text NOT NULL,
	`position` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`payer_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expenses_description_length" CHECK(length("expenses"."description") BETWEEN 1 AND 100),
	CONSTRAINT "expenses_amount_range" CHECK("expenses"."amount_cents" > 0 AND "expenses"."amount_cents" <= 100000000)
);
--> statement-breakpoint
CREATE INDEX `expenses_payer_id` ON `expenses` (`payer_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `expenses_trip_position` ON `expenses` (`trip_id`,`position`);