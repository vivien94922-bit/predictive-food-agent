ALTER TABLE orders ADD COLUMN status_updated_at integer;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN delivered_at integer;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN notified_status text;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN execution_note text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN platform_order_code text;
