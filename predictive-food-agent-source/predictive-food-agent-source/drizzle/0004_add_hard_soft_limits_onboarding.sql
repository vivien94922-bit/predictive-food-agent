ALTER TABLE preferences ADD COLUMN hard_limits TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE preferences ADD COLUMN flavor_preferences TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE preferences ADD COLUMN portion TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE preferences ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0;
