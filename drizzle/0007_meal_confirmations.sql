CREATE TABLE meal_confirmations (
  id integer PRIMARY KEY AUTOINCREMENT,
  date_key text NOT NULL,
  period text NOT NULL,
  status text NOT NULL,
  source text NOT NULL DEFAULT '',
  snooze_until integer,
  confirmed_at integer NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX meal_confirmations_date_period ON meal_confirmations (date_key, period);
