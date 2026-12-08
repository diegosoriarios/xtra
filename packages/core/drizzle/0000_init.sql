CREATE TABLE IF NOT EXISTS `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`item_id` integer NOT NULL,
	`type` text NOT NULL,
	`value` real DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_events_item_id` ON `events` (`item_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_events_type` ON `events` (`type`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`url` text NOT NULL,
	`title` text NOT NULL,
	`source_id` integer,
	`author` text,
	`published_at` integer,
	`summary` text,
	`content` text,
	`embedding` blob,
	`fetched_at` integer NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `items_url_unique` ON `items` (`url`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_items_published_at` ON `items` (`published_at`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_items_source_id` ON `items` (`source_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `profile` (
	`id` integer PRIMARY KEY NOT NULL,
	`vector` blob,
	`weights` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `sources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`url` text NOT NULL,
	`name` text NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
