import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Single-row user preferences (id = 1). JSON columns hold string arrays /
// small objects; they are validated by the action schemas on write.
export const preferences = sqliteTable("preferences", {
  id: integer("id").primaryKey(),
  cuisines: text("cuisines").notNull().default("[]"),
  dislikes: text("dislikes").notNull().default(""),
  allergens: text("allergens").notNull().default("[]"),
  dietary: text("dietary").notNull().default(""),
  budget: integer("budget"),
  mealTimes: text("meal_times").notNull().default("{}"),
  frequentLocations: text("frequent_locations").notNull().default("[]"),
  useWeather: integer("use_weather").notNull().default(1),
  useLocation: integer("use_location").notNull().default(1),
  useHistory: integer("use_history").notNull().default(1),
  regionName: text("region_name"),
  regionLat: real("region_lat"),
  regionLon: real("region_lon"),
  regionTz: text("region_tz"),
  locationMode: text("location_mode", { enum: ["manual", "granted", "off"] })
    .notNull()
    .default("manual"),
  // Address reverse-geocoded from the most recent device locate (on open
  // and again at order time). Overwritten by every fresh locate — it is
  // never a fixed/pre-set delivery address. Cleared on manual region
  // choice or when location use is turned off.
  currentAddress: text("current_address"),
  locatedAt: integer("located_at", { mode: "timestamp_ms" }),
  // Where the user currently is, in their own words (e.g. 在家 / 在公司 /
  // 外出中). Used only to judge proactive-recommendation timing and fit.
  contextLabel: text("context_label"),
  // Hard limits: foods/ingredients the user absolutely will not eat.
  // Matching dishes are excluded everywhere and can never enter the cart;
  // unknown-ingredient dishes are not recommended by default and need
  // explicit confirmation. Set first in onboarding, before soft limits.
  hardLimits: text("hard_limits").notNull().default("[]"),
  // Soft limits (flavor preferences, portion) only affect ranking, along
  // with cuisines / dislikes / budget above. They never override hard limits.
  flavorPreferences: text("flavor_preferences").notNull().default("[]"),
  portion: text("portion").notNull().default(""),
  // Default payment-method label for the final-confirmation step (never
  // card numbers). Null = unset: the final confirmation must ask and
  // guide the choice before any order request is created.
  paymentMethod: text("payment_method"),
  // Onboarding (hard limits first, then soft limits) must be completed
  // before any recommendation, prediction or proactive prompt.
  onboardingCompleted: integer("onboarding_completed").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Single-row proactive-recommendation settings (id = 1).
export const notifySettings = sqliteTable("notify_settings", {
  id: integer("id").primaryKey(),
  enabled: integer("enabled").notNull().default(0),
  meals: text("meals").notNull().default("{}"),
  dndStart: text("dnd_start"),
  dndEnd: text("dnd_end"),
  // Periodic-check schedule: how often conditions are re-evaluated, the
  // daily prompt cap and the cooldown between distinct prompts.
  checkIntervalMinutes: integer("check_interval_minutes").notNull().default(30),
  dailyLimit: integer("daily_limit").notNull().default(3),
  cooldownMinutes: integer("cooldown_minutes").notNull().default(120),
  // Prompt bookkeeping for the cap/cooldown (one count per date+meal+trigger).
  lastPromptAt: integer("last_prompt_at", { mode: "timestamp_ms" }),
  lastPromptKey: text("last_prompt_key"),
  promptDate: text("prompt_date"),
  promptCount: integer("prompt_count").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const cartItems = sqliteTable("cart_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dishId: text("dish_id").notNull(),
  qty: integer("qty").notNull().default(1),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Orders are records kept inside this system only. They are never sent to a
// restaurant or delivery platform; status is managed by the user.
export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull(),
  status: text("status", {
    enum: [
      "confirmed",
      "to_platform",
      "submitted",
      "preparing",
      "delivering",
      "delivered",
      "completed",
      "cancelled",
    ],
  })
    .notNull()
    .default("confirmed"),
  total: integer("total").notNull(),
  channel: text("channel").notNull().default("own"),
  regionName: text("region_name"),
  weatherDesc: text("weather_desc"),
  weatherTemp: real("weather_temp"),
  mealPeriod: text("meal_period").notNull(),
  note: text("note").notNull().default(""),
  // Concrete shop chosen for this order (direct-order flow), so tracking
  // and the post-meal satisfaction prompt can name it.
  shopName: text("shop_name"),
  shopUrl: text("shop_url"),
  // Delivery location for THIS order, taken from the device locate at
  // order time (never a fixed address): the located address the user
  // confirmed at final confirmation, plus the 門牌/樓層/房號 detail
  // locating cannot know. Manual entry only when locating failed.
  deliveryAddress: text("delivery_address"),
  deliveryDetail: text("delivery_detail").notNull().default(""),
  deliveryLat: real("delivery_lat"),
  deliveryLon: real("delivery_lon"),
  customization: text("customization").notNull().default(""),
  // Payment method the user confirmed at the final-confirmation step.
  // Label only; this system never charges directly.
  paymentMethod: text("payment_method"),
  estimatedTotalMin: integer("estimated_total_min"),
  estimatedTotalMax: integer("estimated_total_max"),
  // Post-meal satisfaction: asked once the order is delivered/completed.
  // Feedback adjusts soft preferences transparently; it never relaxes a
  // hard limit, and a suggested new hard limit needs user confirmation.
  satisfactionRating: integer("satisfaction_rating"),
  satisfactionLabel: text("satisfaction_label"),
  portionFeedback: text("portion_feedback"),
  priceFeedback: text("price_feedback"),
  reorderIntent: text("reorder_intent"),
  satisfactionReason: text("satisfaction_reason").notNull().default(""),
  satisfactionAt: integer("satisfaction_at", { mode: "timestamp_ms" }),
  // Execution chain: when the status last changed, when delivery was
  // recorded, which status the user was last notified about (so each
  // change is relayed exactly once), where execution is blocked
  // (executionNote, e.g. 等待付款授權）, and the platform's own order
  // code once really submitted. The order `code` is the execution id:
  // one request executes once, duplicate confirms return the same code.
  statusUpdatedAt: integer("status_updated_at", { mode: "timestamp_ms" }),
  deliveredAt: integer("delivered_at", { mode: "timestamp_ms" }),
  // Pickup confirmation: delivered is not enough — until the user
  // confirms they actually took the meal (or rates satisfaction),
  // pickup reminders keep firing so the food is not forgotten.
  pickupConfirmedAt: integer("pickup_confirmed_at", { mode: "timestamp_ms" }),
  pickupRemindedAt: integer("pickup_reminded_at", { mode: "timestamp_ms" }),
  notifiedStatus: text("notified_status"),
  executionNote: text("execution_note").notNull().default(""),
  platformOrderCode: text("platform_order_code"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull(),
  dishId: text("dish_id").notNull(),
  name: text("name").notNull(),
  cuisine: text("cuisine").notNull(),
  price: integer("price").notNull(),
  qty: integer("qty").notNull(),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  dishIds: text("dish_ids").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Preferences learned from explicit chat statements, accept/reject
// feedback and order records. This is record-based adjustment, not model
// training. One-off ("today only") needs are never stored here; a single
// rejection only counts as weak evidence. Rows are shown in the
// preferences page where the user can edit or delete them. Learning only
// ever touches soft limits; hard limits always win.
export const learnedPreferences = sqliteTable("learned_preferences", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  value: text("value").notNull(),
  label: text("label").notNull(),
  evidenceCount: integer("evidence_count").notNull().default(1),
  source: text("source").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const weatherCache = sqliteTable("weather_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  regionKey: text("region_key").notNull(),
  payload: text("payload").notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Per-meal "have you eaten?" confirmation. The proactive ask for a meal
// only stops once the user explicitly confirms they ate, completed an
// order, or declined that meal; until then periodic checks re-remind at
// a reasonable interval (respecting DND). "我吃過了" also teaches the
// usual meal time.
export const mealConfirmations = sqliteTable("meal_confirmations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dateKey: text("date_key").notNull(),
  period: text("period", {
    enum: ["breakfast", "lunch", "dinner", "lateNight"],
  }).notNull(),
  status: text("status", {
    enum: ["eaten", "ordered", "declined", "snoozed"],
  }).notNull(),
  source: text("source").notNull().default(""),
  snoozeUntil: integer("snooze_until", { mode: "timestamp_ms" }),
  confirmedAt: integer("confirmed_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
