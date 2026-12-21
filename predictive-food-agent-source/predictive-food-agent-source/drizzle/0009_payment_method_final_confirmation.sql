ALTER TABLE preferences ADD COLUMN payment_method TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN payment_method TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN pickup_confirmed_at INTEGER;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN pickup_reminded_at INTEGER;
