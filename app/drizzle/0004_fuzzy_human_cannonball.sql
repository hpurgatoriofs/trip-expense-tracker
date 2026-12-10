CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`payer_id` text NOT NULL,
	`payee_id` text NOT NULL,
	`position` integer NOT NULL,
	`amount_cents` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`trip_id`,`payer_id`) REFERENCES `people`(`trip_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`trip_id`,`payee_id`) REFERENCES `people`(`trip_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payments_amount_positive" CHECK("payments"."amount_cents" > 0),
	CONSTRAINT "payments_payer_payee_differ" CHECK("payments"."payer_id" <> "payments"."payee_id")
);
--> statement-breakpoint
CREATE INDEX `payments_payer_id` ON `payments` (`payer_id`);--> statement-breakpoint
CREATE INDEX `payments_payee_id` ON `payments` (`payee_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `payments_trip_position` ON `payments` (`trip_id`,`position`);