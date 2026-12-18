DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE preferences (
  id INTEGER PRIMARY KEY,
  cuisines TEXT NOT NULL DEFAULT '[]',
  dislikes TEXT NOT NULL DEFAULT '',
  allergens TEXT NOT NULL DEFAULT '[]',
  dietary TEXT NOT NULL DEFAULT '',
  budget INTEGER,
  meal_times TEXT NOT NULL DEFAULT '{}',
  frequent_locations TEXT NOT NULL DEFAULT '[]',
  use_weather INTEGER NOT NULL DEFAULT 1,
  use_location INTEGER NOT NULL DEFAULT 1,
  use_history INTEGER NOT NULL DEFAULT 1,
  region_name TEXT,
  region_lat REAL,
  region_lon REAL,
  region_tz TEXT,
  location_mode TEXT NOT NULL DEFAULT 'manual',
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE notify_settings (
  id INTEGER PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  meals TEXT NOT NULL DEFAULT '{}',
  dnd_start TEXT,
  dnd_end TEXT,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dish_id TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  total INTEGER NOT NULL,
  channel TEXT NOT NULL DEFAULT 'own',
  region_name TEXT,
  weather_desc TEXT,
  weather_temp REAL,
  meal_period TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  dish_id TEXT NOT NULL,
  name TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  dish_ids TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE weather_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  region_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);
