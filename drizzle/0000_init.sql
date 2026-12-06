CREATE TABLE `ai_events` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_id` text,
	`kind` text NOT NULL,
	`model` text,
	`source` text NOT NULL,
	`status` text NOT NULL,
	`latency_ms` integer,
	`queue_wait_ms` integer,
	`prompt_tokens` integer,
	`completion_tokens` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`attempt_id`) REFERENCES `attempts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `ai_events_attempt_idx` ON `ai_events` (`attempt_id`);--> statement-breakpoint
CREATE INDEX `ai_events_created_idx` ON `ai_events` (`created_at`);--> statement-breakpoint
CREATE TABLE `app_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `attempt_items` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`ordinal` integer NOT NULL,
	`domain` text NOT NULL,
	`generator` text NOT NULL,
	`generator_version` integer NOT NULL,
	`seed` text NOT NULL,
	`difficulty` real NOT NULL,
	`discrimination` real NOT NULL,
	`payload` text NOT NULL,
	`answer_key` text NOT NULL,
	`solution_trace` text,
	`response` text,
	`correct` integer,
	`latency_ms` integer,
	`server_latency_ms` integer,
	`served_at` integer NOT NULL,
	`answered_at` integer,
	`theta_before` real NOT NULL,
	`se_before` real NOT NULL,
	`theta_after` real,
	`se_after` real,
	FOREIGN KEY (`attempt_id`) REFERENCES `attempts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `attempt_items_attempt_idx` ON `attempt_items` (`attempt_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `attempt_items_attempt_ordinal_uq` ON `attempt_items` (`attempt_id`,`ordinal`);--> statement-breakpoint
CREATE TABLE `attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`mode` text NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`calm_mode` integer DEFAULT false NOT NULL,
	`started_at` integer NOT NULL,
	`completed_at` integer,
	`duration_ms` integer,
	`theta` real,
	`se` real,
	`iq` integer,
	`ci_low` integer,
	`ci_high` integer,
	`percentile` real,
	`age_percentile` real,
	`tier` text,
	`archetype` text,
	`validity` text,
	`validity_flags` text NOT NULL,
	`domain_scores` text,
	`norm_version` text,
	`engine_version` text,
	`item_params_version` text,
	`report_source` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `attempts_profile_started_idx` ON `attempts` (`profile_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `attempts_status_idx` ON `attempts` (`status`);--> statement-breakpoint
CREATE INDEX `attempts_completed_idx` ON `attempts` (`completed_at`);--> statement-breakpoint
CREATE TABLE `leaderboard_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text,
	`attempt_id` text,
	`nickname` text NOT NULL,
	`avatar` text NOT NULL,
	`age_group` text NOT NULL,
	`mode` text NOT NULL,
	`domain` text DEFAULT 'overall' NOT NULL,
	`iq` integer NOT NULL,
	`percentile` real NOT NULL,
	`tier` text NOT NULL,
	`domain_index` integer,
	`domain_percentile` real,
	`is_synthetic` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`attempt_id`) REFERENCES `attempts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `leaderboard_global_rank_idx` ON `leaderboard_entries` (`mode`,`domain`,`iq`);--> statement-breakpoint
CREATE INDEX `leaderboard_age_rank_idx` ON `leaderboard_entries` (`mode`,`age_group`,`domain`,`iq`);--> statement-breakpoint
CREATE INDEX `leaderboard_domain_rank_idx` ON `leaderboard_entries` (`domain`,`domain_index`);--> statement-breakpoint
CREATE INDEX `leaderboard_synthetic_idx` ON `leaderboard_entries` (`is_synthetic`);--> statement-breakpoint
CREATE UNIQUE INDEX `leaderboard_profile_mode_domain_uq` ON `leaderboard_entries` (`profile_id`,`mode`,`domain`);--> statement-breakpoint
CREATE TABLE `norm_sets` (
	`id` text PRIMARY KEY NOT NULL,
	`version` text NOT NULL,
	`domain` text NOT NULL,
	`age_group` text NOT NULL,
	`mean` real NOT NULL,
	`sd` real NOT NULL,
	`is_demo` integer DEFAULT true NOT NULL,
	`source` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `norm_sets_version_domain_age_uq` ON `norm_sets` (`version`,`domain`,`age_group`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`avatar` text NOT NULL,
	`age_group` text NOT NULL,
	`leaderboard_opt_in` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `profiles_age_group_idx` ON `profiles` (`age_group`);