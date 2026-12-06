ALTER TABLE `attempt_items` ADD `analysis` text;--> statement-breakpoint
ALTER TABLE `attempt_items` ADD `expected_seconds` integer DEFAULT 20 NOT NULL;