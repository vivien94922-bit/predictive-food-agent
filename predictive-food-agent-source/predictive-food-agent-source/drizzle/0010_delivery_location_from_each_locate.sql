ALTER TABLE preferences ADD COLUMN current_address TEXT;
--> statement-breakpoint
ALTER TABLE preferences ADD COLUMN located_at INTEGER;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN delivery_address TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN delivery_detail TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN delivery_lat REAL;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN delivery_lon REAL;
