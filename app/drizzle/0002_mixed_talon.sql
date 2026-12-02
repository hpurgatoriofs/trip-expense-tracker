CREATE TABLE `people` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`position` integer NOT NULL,
	`added_at` text NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "people_name_length" CHECK(length("people"."name") BETWEEN 1 AND 50)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `people_trip_name_key` ON `people` (`trip_id`,`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `people_trip_position` ON `people` (`trip_id`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `people_trip_id` ON `people` (`trip_id`,`id`);