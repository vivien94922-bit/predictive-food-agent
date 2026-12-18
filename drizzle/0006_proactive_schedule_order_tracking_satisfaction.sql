ALTER TABLE notify_settings ADD COLUMN check_interval_minutes integer NOT NULL DEFAULT 30;
--> statement-breakpoint
ALTER TABLE notify_settings ADD COLUMN daily_limit integer NOT NULL DEFAULT 3;
--> statement-breakpoint
ALTER TABLE notify_settings ADD COLUMN cooldown_minutes integer NOT NULL DEFAULT 120;
--> statement-breakpoint
ALTER TABLE notify_settings ADD COLUMN last_prompt_at integer;
--> statement-breakpoint
ALTER TABLE notify_settings ADD COLUMN last_prompt_key text;
--> statement-breakpoint
ALTER TABLE notify_settings ADD COLUMN prompt_date text;
--> statement-breakpoint
ALTER TABLE notify_settings ADD COLUMN prompt_count integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN shop_name text;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN shop_url text;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN customization text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN estimated_total_min integer;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN estimated_total_max integer;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN satisfaction_rating integer;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN satisfaction_label text;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN portion_feedback text;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN price_feedback text;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN reorder_intent text;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN satisfaction_reason text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN satisfaction_at integer;
