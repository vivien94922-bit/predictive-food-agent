// Predictive Food Agent actions.
//
// Data honesty rules baked into this layer (user decisions, 2026-12-16):
// - Shop-first (user decision, 2026-12-16 latest): recommendations start
//   from real nearby foodpanda Taiwan shops around the user's located
//   coordinates (name, distance, delivery availability, rating, delivery
//   fee/time when returned — see foodpanda.ts for the verified source),
//   ranked with distance as the strongest factor, then hard/soft limits,
//   learned preferences, time and weather. Never guess a generic dish
//   first and send the user searching for whether any shop is open.
//   If live shop data cannot be fetched, say so honestly and link to the
//   official nearby-shops page; never fill with virtual shops/distances.
//   Per-shop menus stay on the shop's official page (menu API is
//   bot-protected); Uber Eats search links remain a secondary option.
//   The wishlist + order-intent records never pretend an in-app order
//   was placed. Account login is future work.
// - Onboarding asks ONLY hard limits (user decision, 2026-12-18:「軟限制
//   不要一開始設定」). Soft preferences are never forced up front; they are
//   learned from each order, accept/reject feedback and post-meal
//   satisfaction, shown transparently and editable/deletable. While the
//   record is still thin, recommendations come from AI network analysis
//   over the live nearby-shop data (rating/review count/distance/CP value/
//   weather/meal period) and say so out loud. Hard limits always win.
// - Final confirmation before any order request (user decision,
//   2026-12-18:「最後要確認付款方式以及要點的品項有要修改嗎」): the last
//   step always shows items/customization/qty/shop/estimated total and
//   the payment method, lets the user edit qty/customization, delete or
//   add items, and only creates the request after explicit 確認無誤 with
//   a chosen payment method. No payment method set = say so and guide
//   the choice; this system never charges directly.
// - Hard limits and allergens are three-state (contains / unknown /
//   confirmed-free). Confirmed matches are excluded everywhere and blocked
//   from the wishlist; unknown hard-limit dishes are not recommended by default
//   and unknown matches require explicit confirmation before wishlist writes.
// - Weather is real, fetched from Open-Meteo for the region the user picked.
// - Customer intent first (user correction, 2026-12-17): what the user
//   wants to eat outranks distance/rating/CP value, which only rank
//   equivalent options. A specified brand or item （麥當勞） is searched
//   wide on foodpanda first (480 shops, not just the nearest 96), then
//   via the Uber Eats official search entrance and the brand's official
//   delivery page when verified. If it cannot be found, say so and let
//   the user choose the next step （擴大範圍/換平台/官方外送/自取/等一下
//   再查）; never silently substitute an unrelated shop (wanting
//   McDonald's must never yield a scallion-noodle shop's chicken set).
//   A substitute is offered only after the user agrees, must be truly
//   the same category （速食/漢堡/炸雞專門店）, and is labelled as a
//   substitute, not the original brand. Hard limits still win.
// - Speak, confirm, done (user correction, 2026-12-17): the user states
//   what they want, the system recommends the single best-matching
//   option, and pressing「確定」completes the ordering flow into order
//   tracking. Platform links are secondary source-viewing only, never
//   the main order button and never a way to dump the user into
//   foodpanda to tap through themselves. Until official API/payment
//   approval, confirming creates an order request Muse executes, with
//   honest status （待執行→執行中→已送出…), never a fake platform success.
// - Meal budget default NT$200 (user decision, 2026-12-17): the
//   estimated total including delivery fee is filtered/ranked against
//   a NT$200-per-meal cap by default (stored preference, editable, a
//   one-time request can override). Over-budget options never lead;
//   if the best intent match exceeds the cap, say so and offer
//   within-budget adjustments for the user to decide — never overspend
//   silently.
// - Category intent first (user correction, 2026-12-16): when the user
//   asks for a drink (e.g. 紅茶), only drink/tea/coffee shops are
//   considered, then ranked by distance + rating + CP value (delivery
//   fee / minimum order as really returned; item prices are never
//   invented). A hotpot shop never answers a drink request. Every dish
//   intent passes the same category gate before distance/rating/CP.
// - Meal-period gate (user correction, 2026-12-16): breakfast time means
//   breakfast shops/items only （早餐店/蛋餅/吐司/飯糰/粥/豆漿）, never
//   hotpot/late-night/dinner shops; lunch/dinner/late-night likewise
//   filter by meal period, judged from the predicted meal time and the
//   user's usual meal times. Drink intent prefers real drink/tea/coffee
//   shops; a shop that merely also sells drinks (hotpot, pizza, 宵夜）
//   is only a labelled fallback when no drink shop nearby is open, and
//   the reply must say so and let the user decide.
// - One-tap ordering: the shop card's 直接幫我訂 flow preselects shop,
//   item and customization (sweetness/ice/size from learned preferences
//   or a common recommendation), shows a full confirmation, then creates
//   the order intent and deep-links to that shop's foodpanda page for
//   the final submit. Until the official API/payment approval, it never
//   claims the order was placed or paid inside this system.
// - Order intents are records inside this system only; ordering happens
//   on the platform's official page. No price/distance/ETA is invented.
// - Analytics and prediction history come only from intents the user
//   created here. With no history, confidence stays low and says so.
// - Feedback learning must concretely change the next recommendation
//   (user correction, 2026-12-18):「太甜超難喝」lowers the learned drink
//   sweetness (strong negative feedback goes straight to 無糖）, demotes
//   that shop/item so another same-category shop leads, updates the
//   preselected customization, and the next reply says so out loud
//   （上次你說太甜，所以這次幫你改無糖、換一間）. Learned rows stay
//   transparent and editable/deletable; hard limits are never relaxed.
// - Feedback-learned sweetness has the HIGHEST priority (user bug report
//   2026-12-18「沒有啊還是半糖」): after「太甜超難喝」learned 無糖， a later
//   確定訂購 with the preselected 半糖 overwrote it back to 半糖. Order
//   confirmation is weak evidence (the sweetness may just be the default
//   preselection) and must never overwrite — or even re-source — a
//   feedback-learned sweetness. Only new taste feedback, an explicit
//   long-term statement （以後都…), or a manual edit in preferences may
//   change it. The order button must also say honestly that pressing it
//   only creates a request: not yet ordered, not charged, waiting for
//   Muse's browser execution (platform login / delivery address /
//   total + payment authorization), never implying the order is placed.
// - Chat 防呆 (user request 2026-12-18「如果使用者亂打，他要能機制的
//   回答防呆」): typos/homophones/注音文 are corrected before intent
//   detection （紅荼→紅茶， ㄏㄨㄥˊㄔㄚˊ→紅茶， 麥當佬→麥當勞） and the
//   guess is stated out loud. Gibberish, emoji-only, insults, off-topic
//   questions and repeated spam get a witty, polite deterministic reply
//   that guides back to ordering with quick options — never a crash,
//   never a random recommendation, never 答非所問. Anything not
//   understood is admitted honestly with examples to copy.

import {
defineAction,
z,
type ActionsModule,
type Ctx,
} from "@hatch/space-sdk";
import { and, asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import {
ALLERGENS,
CHANNEL_LABELS,
CUISINES,
FLAVOR_OPTIONS,
HARD_LIMIT_OPTIONS,
PORTION_OPTIONS,
DISHES,
PERIOD_LABELS,
dishById,
periodForHour,
platformLinks,
type Channel,
type Dish,
type MealPeriod,
} from "./catalog";
import {
fetchNearbyShops,
officialNearbyUrl, type NearbyShopsResult
} from "./foodpanda";

// ---------------------------------------------------------------- schemas

const channelSchema = z.enum(["foodpanda", "ubereats"]);
const periodSchema = z.enum(["breakfast", "lunch", "dinner", "lateNight"]);

const dishSchema = z.object({
  id: z.string(),
  name: z.string(),
  cuisine: z.string(),
  category: z.enum(["meal", "drink"]).default("meal"),
  tags: z.array(z.string()),
  searchKeyword: z.string(),
  // Official live platform search pages; real restaurants/menus/prices/
  // ETAs exist only there, never invented in this system.
  platformLinks: z.object({
    foodpanda: z.string(),
    ubereats: z.string(),
  }),
  portionSize: z.enum(["small", "regular", "large"]),
  allergens: z.array(z.string()),
  allergenUnknown: z.array(z.string()),
  // Unknown allergens that match this user's allergens: warn + confirm.
  allergenWarning: z.array(z.string()),
  // User has allergens set and this dish neither contains nor is unknown
  // for any of them (confirmed-free per current data).
  allergenSafeForUser: z.boolean(),
  ingredients: z.array(z.string()),
  ingredientsUnknown: z.array(z.string()),
  // Hard limits (absolutely-will-not-eat) this dish definitely contains:
  // excluded everywhere, can never enter the cart.
  hardLimitHits: z.array(z.string()),
  // Hard limits whose presence cannot be confirmed: not recommended by
  // default; explicit confirmation required before cart/order writes.
  hardLimitUnknown: z.array(z.string()),
  mealPeriods: z.array(periodSchema),
  spicy: z.number(),
  description: z.string(),
  score: z.number().nullable(),
  reasons: z.array(z.string()),
});

// A concrete nearby foodpanda shop (real live data, see foodpanda.ts),
// ranked shop-first. matchedDish is the predicted dish type that fits
// this shop's cuisine — a direction, not a claim about its menu, which
// lives on the shop's official page.
const shopSchema = z.object({
  code: z.string(),
  name: z.string(),
  cuisines: z.array(z.string()),
  distanceKm: z.number().nullable(),
  rating: z.number().nullable(),
  reviewNumber: z.number().nullable(),
  deliveryFee: z.number().nullable(),
  minDeliveryTime: z.number().nullable(),
  minOrderAmount: z.number().nullable(),
  // Platform-returned fee facts for the total-price estimate:
  // serviceFeePercent 0 = platform says none, null = unknown;
  // packagingFee only when the shop states it on the platform.
  serviceFeePercent: z.number().nullable().default(null),
  packagingFee: z.number().nullable().default(null),
  priceTier: z.number().nullable().default(null),
  hasDiscount: z.boolean().default(false),
  // Item price estimate: the shop's menu prices cannot be fetched
  // (bot-protected, verified), so this is a labelled typical-price
  // range for the item, never a single invented price. The client adds
  // the platform delivery fee etc. and can recalculate from a real
  // price the user reads on the platform.
  priceEstimate: z
    .object({
      itemName: z.string(),
      unitMin: z.number(),
      unitMax: z.number(),
      basis: z.string(),
    })
    .nullable()
    .default(null),
  isDeliveryAvailable: z.boolean(),
  url: z.string(),
  address: z.string().nullable(),
  matchedDish: dishSchema.nullable(),
  // dish = shop name/cuisines point at that dish type; cuisine = only the
  // broader cuisine direction matches; none = no clear direction.
  matchLevel: z.enum(["dish", "cuisine", "none"]),
  score: z.number(),
  reasons: z.array(z.string()),
  fetchedAt: z.string(),
  // Category intent that produced this card (e.g. 飲料/紅茶), if any.
  intent: z
    .object({ label: z.string(), item: z.string() })
    .nullable()
    .default(null),
  // Set only when this shop is a labelled fallback: e.g. a drink request
  // where no drink/tea/coffee shop nearby is open, so a shop that merely
  // also sells drinks is shown with this explicit note for the user to
  // decide. Never set when a proper category shop exists.
  fallbackNote: z.string().nullable().default(null),
  // Preselected customization for the one-tap order flow, from learned
  // preferences or a common recommendation the user can change.
  orderDefaults: z
    .object({
      sweetness: z.string(),
      ice: z.string(),
      size: z.string(),
      portion: z.string(),
      spicy: z.string(),
      source: z.string(),
      // Default payment method for the final-confirmation sheet; null =
      // not set yet, the sheet must ask (never charge directly).
      paymentMethod: z.string().nullable().default(null),
    })
    .default({
      sweetness: "半糖",
      ice: "少冰",
      size: "大杯",
      portion: "一般",
      spicy: "不辣",
      source: "常用推薦，可修改",
      paymentMethod: null,
    }),
  deliveryArea: z.string().nullable().default(null),
  // Meal-budget cap applied to this card (default NT$200 incl. delivery
  // fee) and whether the estimated total midpoint exceeds it. Over-
  // budget shops never lead the ranking.
  budgetCap: z.number().nullable().default(200),
  overBudget: z.boolean().default(false),
  // foodpanda vs Uber Eats comparison for the same item. foodpanda
  // figures are platform-returned + labelled estimate; Uber Eats live
  // price/fee cannot be fetched (no approved API, address required),
  // so no Uber price is ever invented — instead uberCheaperBelow is
  // the threshold an Uber checkout total must beat to be cheaper.
  platformComparison: z
    .object({
      foodpandaTotalMin: z.number(),
      foodpandaTotalMax: z.number(),
      deliveryFee: z.number().nullable(),
      minOrderAmount: z.number().nullable(),
      serviceFeePercent: z.number().nullable(),
      distanceKm: z.number().nullable(),
      minDeliveryTime: z.number().nullable(),
      budgetCap: z.number(),
      withinBudget: z.boolean(),
      uberCheaperBelow: z.number(),
      conclusion: z.string(),
    })
    .nullable()
    .default(null),
  // Uber Eats alternative for the same suggested item: official live
  // search entry only (no approved Uber Eats API yet), so no Uber shop,
  // price or ETA is ever claimed here.
  uberEatsUrl: z.string().default(""),
  // Learned from post-meal / chat feedback: the user was unhappy with
  // this shop, so it is demoted and never leads while another
  // same-category shop exists. learningNote explains it on the card.
  learnedAvoid: z.boolean().default(false),
  learningNote: z.string().nullable().default(null),
});

const shopDataSchema = z.object({
  status: z.enum(["ok", "unavailable", "no_location"]),
  fetchedAt: z.string().nullable(),
  stale: z.boolean(),
  error: z.string().nullable(),
  source: z.string(),
  nearbyCount: z.number().nullable(),
  officialNearbyUrl: z.string(),
});

type ShopOut = z.infer<typeof shopSchema>;
type ShopData = z.infer<typeof shopDataSchema>;

// Secondary source links attached to a chat reply (e.g. the specified
// brand's official delivery page or platform search entrance when the
// brand is not in the live list). Never the main order button: the
// main flow is speak -> best option -> 確定 -> order tracking.
const chatLinkSchema = z.object({
  label: z.string(),
  url: z.string(),
  note: z.string().default(""),
});
type ChatLink = z.infer<typeof chatLinkSchema>;

const mealTimesSchema = z.object({
  breakfast: z.string().nullable(),
  lunch: z.string().nullable(),
  dinner: z.string().nullable(),
  lateNight: z.string().nullable(),
});

const preferencesSchema = z.object({
  cuisines: z.array(z.string()),
  dislikes: z.string(),
  allergens: z.array(z.string()),
  dietary: z.string(),
  budget: z.number().nullable(),
  mealTimes: mealTimesSchema,
  frequentLocations: z.array(z.string()),
  useWeather: z.boolean(),
  useLocation: z.boolean(),
  useHistory: z.boolean(),
  regionName: z.string().nullable(),
  regionLat: z.number().nullable(),
  regionLon: z.number().nullable(),
  regionTz: z.string().nullable(),
  locationMode: z.enum(["manual", "granted", "off"]),
  // Address from the most recent device locate; overwritten every time
  // the system opens or an order is placed. Never a fixed address.
  currentAddress: z.string().nullable().default(null),
  locatedAt: z.string().nullable().default(null),
  contextLabel: z.string().nullable(),
  hardLimits: z.array(z.string()),
  flavorPreferences: z.array(z.string()),
  portion: z.string(),
  onboardingCompleted: z.boolean(),
  configured: z.boolean(),
  // Default payment method label (never card numbers); null = unset,
  // final confirmation must ask before any order request is created.
  paymentMethod: z.string().nullable().default(null),
});

const learnedPreferenceSchema = z.object({
  id: z.number(),
  kind: z.string(),
  value: z.string(),
  label: z.string(),
  evidenceCount: z.number(),
  source: z.string(),
  // Honest record-based confidence, not a trained model.
  confidence: z.number(),
  active: z.boolean(),
  updatedAt: z.string(),
});

const learningStatusSchema = z.object({
  level: z.enum(["insufficient", "learning", "enough"]),
  orderCount: z.number(),
  feedbackCount: z.number(),
  learnedCount: z.number(),
  evidenceCount: z.number(),
  basis: z.string(),
  note: z.string(),
});
type LearningStatus = z.infer<typeof learningStatusSchema>;

const aiAnalysisSchema = z
  .object({
    summary: z.string(),
    trendNote: z.string(),
    basis: z.string(),
  })
  .nullable();

const notifyMealSchema = z.object({
  enabled: z.boolean(),
  time: z.string(),
});
const notifySettingsSchema = z.object({
  enabled: z.boolean(),
  meals: z.object({
    breakfast: notifyMealSchema,
    lunch: notifyMealSchema,
    dinner: notifyMealSchema,
    lateNight: notifyMealSchema,
  }),
  dndStart: z.string().nullable(),
  dndEnd: z.string().nullable(),
  // Periodic-check schedule for the proactive ask.
  checkIntervalMinutes: z.number(),
  dailyLimit: z.number(),
  cooldownMinutes: z.number(),
});

const cartItemSchema = z.object({
  id: z.number(),
  dish: dishSchema,
  qty: z.number(),
  note: z.string(),
});

const orderSchema = z.object({
  id: z.number(),
  code: z.string(),
  status: z.enum([
    "confirmed",
    "to_platform",
    "submitted",
    "preparing",
    "delivering",
    "delivered",
    "completed",
    "cancelled",
  ]),
  channel: z.string(),
  channelLabel: z.string(),
  regionName: z.string().nullable(),
  weatherDesc: z.string().nullable(),
  weatherTemp: z.number().nullable(),
  mealPeriod: z.string(),
  mealPeriodLabel: z.string(),
  note: z.string(),
  shopName: z.string().nullable(),
  shopUrl: z.string().nullable(),
  // This order's delivery location, from the locate at order time.
  deliveryAddress: z.string().nullable().default(null),
  deliveryDetail: z.string().default(""),
  deliveryLat: z.number().nullable().default(null),
  deliveryLon: z.number().nullable().default(null),
  customization: z.string(),
  paymentMethod: z.string().nullable().default(null),
  estimatedTotalMin: z.number().nullable(),
  estimatedTotalMax: z.number().nullable(),
  // Reserved auto-order interface: false until official platform
  // API/payment approval; final submit + payment stay on the platform.
  autoOrderAvailable: z.boolean(),
  autoOrderNote: z.string(),
  satisfaction: z
    .object({
      rating: z.number(),
      label: z.string().nullable(),
      portion: z.string().nullable(),
      price: z.string().nullable(),
      reorder: z.string().nullable(),
      reason: z.string(),
      at: z.string(),
    })
    .nullable(),
  satisfactionPending: z.boolean(),
  // Execution chain: execution id is `code` (one request executes once).
  statusUpdatedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  pickupConfirmedAt: z.string().nullable().default(null),
  // Delivered but pickup not confirmed for a while: remind again so the
  // meal is not forgotten. Stops once pickup/satisfaction is confirmed.
  pickupReminderDue: z.boolean().default(false),
  deliveredMinutesAgo: z.number().nullable().default(null),
  executionNote: z.string(),
  platformOrderCode: z.string().nullable(),
  notificationPending: z.boolean(),
  statusMessage: z.string(),
  nextStep: z.string(),
  createdAt: z.string(),
  items: z.array(
    z.object({
      dishId: z.string(),
      name: z.string(),
      cuisine: z.string(),
      qty: z.number(),
      allergenWarning: z.array(z.string()),
      containsUserAllergen: z.array(z.string()),
      platformLinks: z.object({
        foodpanda: z.string(),
        ubereats: z.string(),
      }),
      hardLimitWarning: z.array(z.string()),
      containsHardLimit: z.array(z.string()),
    }),
  ),
});

const weatherSchema = z.object({
  temp: z.number(),
  feelsLike: z.number().nullable(),
  humidity: z.number().nullable(),
  precipitation: z.number().nullable(),
  windKmh: z.number().nullable(),
  code: z.number(),
  description: z.string(),
  category: z.enum(["clear", "cloudy", "rain", "snow", "thunder", "fog", "other"]),
  observedAt: z.string(),
  fetchedAt: z.string(),
  stale: z.boolean(),
  source: z.string(),
});

type Preferences = z.infer<typeof preferencesSchema>;
type Weather = z.infer<typeof weatherSchema>;

// ---------------------------------------------------------------- helpers


// Real item prices live only on the platform pages. Strip bare price
// figures an older reply (or the model) may have invented, but keep
// labelled estimates and platform-returned figures （預估總價區間、
// 外送費、低消、預算）, which are legitimate and user-requested.
function scrubAssistantText(text: string): string {
  const keepContext =
    /預估|外送費|低消|預算|行情|還差|至少約|總價|超過|上限|低於|便宜|比價|優惠|折|滿|券|星級點|買一送一|來源/;
  const strip = (re: RegExp) =>
    text.replace(re, (match: string, offset: number) => {
      const before = text.slice(Math.max(0, offset - 16), offset);
      const after = text.slice(offset + match.length, offset + match.length + 4);
      return keepContext.test(before) || /^[–\-~]/.test(after) || /^\s*(起|以內|內)/.test(after)
        ? match
        : "";
    });
  text = strip(/NT\$\s?[\d,]+\s*元?/g);
  text = text.replace(/\$\s?[\d,]+\s*元/g, "");
  return text
    .replace(/購物車/g, "想吃清單")
    .replace(/\s{2,}/g, " ")
    .replace(/ ([，。；、])/g, "$1");
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** One meal's default budget cap, estimated total incl. delivery fee.
 *  Stored as the user's preference once saved; editable in settings and
 *  overridable per request （預算300 / 可以超過200）. */
const DEFAULT_MEAL_BUDGET = 200;

const DEFAULT_MEAL_TIMES: Record<MealPeriod, string> = {
  breakfast: "07:30",
  lunch: "12:00",
  dinner: "18:30",
  lateNight: "22:30",
};

async function loadPreferences(ctx: Ctx): Promise<Preferences> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.preferences)
    .where(eq(schema.preferences.id, 1));
  const row = rows[0];
  if (!row) {
    return {
      cuisines: [],
      dislikes: "",
      allergens: [],
      dietary: "",
      budget: DEFAULT_MEAL_BUDGET,
      mealTimes: { breakfast: null, lunch: null, dinner: null, lateNight: null },
      frequentLocations: [],
      useWeather: true,
      useLocation: true,
      useHistory: true,
      regionName: null,
      regionLat: null,
      regionLon: null,
      regionTz: null,
      locationMode: "manual",
      currentAddress: null,
      locatedAt: null,
      contextLabel: null,
      hardLimits: [],
      flavorPreferences: [],
      portion: "",
      onboardingCompleted: false,
      configured: false,
      paymentMethod: null,
    };
  }
  const mealTimes = parseJson<Partial<Record<MealPeriod, string | null>>>(
    row.mealTimes,
    {},
  );
  return {
    cuisines: parseJson<string[]>(row.cuisines, []),
    dislikes: row.dislikes,
    allergens: parseJson<string[]>(row.allergens, []),
    dietary: row.dietary,
    // Unset budget means the NT$200-per-meal default, not unlimited.
    budget: row.budget ?? DEFAULT_MEAL_BUDGET,
    mealTimes: {
      breakfast: mealTimes.breakfast ?? null,
      lunch: mealTimes.lunch ?? null,
      dinner: mealTimes.dinner ?? null,
      lateNight: mealTimes.lateNight ?? null,
    },
    frequentLocations: parseJson<string[]>(row.frequentLocations, []),
    useWeather: row.useWeather === 1,
    useLocation: row.useLocation === 1,
    useHistory: row.useHistory === 1,
    regionName: row.regionName,
    regionLat: row.regionLat,
    regionLon: row.regionLon,
    regionTz: row.regionTz,
    locationMode: row.locationMode,
    currentAddress: row.currentAddress ?? null,
    locatedAt: row.locatedAt?.toISOString() ?? null,
    contextLabel: row.contextLabel,
    hardLimits: parseJson<string[]>(row.hardLimits, []),
    flavorPreferences: parseJson<string[]>(row.flavorPreferences, []),
    portion: row.portion,
    paymentMethod: row.paymentMethod ?? null,
    onboardingCompleted: row.onboardingCompleted === 1,
    configured:
      parseJson<string[]>(row.cuisines, []).length > 0 ||
      parseJson<string[]>(row.allergens, []).length > 0 ||
      row.budget != null ||
      row.dislikes.trim() !== "" ||
      row.dietary.trim() !== "",
  };
}


// ------------------------------------------------- hard/soft limit logic
//
// Onboarding order is fixed: hard limits first (absolutely will not eat),
// then soft limits (dislikes-but-acceptable, liked cuisines/flavors,
// budget, portion). Hard limits always win: a confirmed match excludes the
// dish everywhere and blocks cart/order writes; an unknown-ingredient match
// is not recommended by default and needs explicit confirmation. Soft
// limits only move the ranking score.

interface PreferenceRowValues {
  id: number;
  cuisines: string;
  dislikes: string;
  allergens: string;
  dietary: string;
  budget: number | null;
  mealTimes: string;
  frequentLocations: string;
  useWeather: number;
  useLocation: number;
  useHistory: number;
  regionName: string | null;
  regionLat: number | null;
  regionLon: number | null;
  regionTz: string | null;
  locationMode: "manual" | "granted" | "off";
  currentAddress: string | null;
  locatedAt: Date | null;
  contextLabel: string | null;
  hardLimits: string;
  flavorPreferences: string;
  portion: string;
  paymentMethod: string | null;
  onboardingCompleted: number;
  updatedAt: Date;
}

function preferenceValues(
  prefs: Preferences,
  overrides: Partial<PreferenceRowValues> = {},
): PreferenceRowValues {
  return {
    id: 1,
    cuisines: JSON.stringify(prefs.cuisines),
    dislikes: prefs.dislikes,
    allergens: JSON.stringify(prefs.allergens),
    dietary: prefs.dietary,
    budget: prefs.budget,
    mealTimes: JSON.stringify(prefs.mealTimes),
    frequentLocations: JSON.stringify(prefs.frequentLocations),
    useWeather: prefs.useWeather ? 1 : 0,
    useLocation: prefs.useLocation ? 1 : 0,
    useHistory: prefs.useHistory ? 1 : 0,
    regionName: prefs.regionName,
    regionLat: prefs.regionLat,
    regionLon: prefs.regionLon,
    regionTz: prefs.regionTz,
    locationMode: prefs.locationMode,
    currentAddress: prefs.currentAddress ?? null,
    locatedAt: prefs.locatedAt ? new Date(prefs.locatedAt) : null,
    contextLabel: prefs.contextLabel,
    hardLimits: JSON.stringify(prefs.hardLimits),
    flavorPreferences: JSON.stringify(prefs.flavorPreferences),
    portion: prefs.portion,
    paymentMethod: prefs.paymentMethod ?? null,
    onboardingCompleted: prefs.onboardingCompleted ? 1 : 0,
    updatedAt: new Date(),
    ...overrides,
  };
}

async function savePreferenceValues(ctx: Ctx, values: PreferenceRowValues) {
  const db = ctx.db<typeof schema>();
  await db
    .insert(schema.preferences)
    .values(values)
    .onConflictDoUpdate({ target: schema.preferences.id, set: values });
  ctx.invalidateQueries();
  return loadPreferences(ctx);
}

// Does an ingredient/allergen label match a hard-limit term? Handles the
// common families: 牛 (beef and beef parts, not 牛奶/牛蒡/牛油果), 鴨 (duck
// meat and parts), 芋 (taro and taro products), 菇類 (any mushroom).
function hardTermMatches(term: string, label: string): boolean {
  const t = term.trim();
  if (!t || !label) return false;
  if (label === t) return true;
  const isBeefTerm = ["牛", "牛肉", "牛相關"].includes(t);
  if (isBeefTerm) {
    return (
      label.startsWith("牛") &&
      !["牛奶", "牛蒡", "牛油果"].includes(label)
    );
  }
  if (["鴨", "鴨肉"].includes(t)) return label.startsWith("鴨");
  if (["芋頭", "芋"].includes(t)) return label.startsWith("芋");
  if (["菇類", "菇", "菌菇類"].includes(t)) {
    return label.includes("菇") || ["松露", "木耳", "銀耳"].includes(label);
  }
  return label.includes(t) || t.includes(label);
}

// Free-text scan of name/description/tags for a hard-limit term, so a dish
// is caught even if its ingredient list is incomplete.
function hardTermInText(term: string, text: string): boolean {
  const t = term.trim();
  if (!t) return false;
  const cleaned = text
    .replaceAll("牛奶", "")
    .replaceAll("牛蒡", "")
    .replaceAll("牛油果", "");
  if (["牛", "牛肉", "牛相關"].includes(t)) return /牛(肉|腱|肚|筋|骨|油|排|舌|雜|腩|五花|肋|湯|絞肉|小排)/.test(cleaned) || cleaned.includes("牛肉");
  if (["鴨", "鴨肉"].includes(t)) return cleaned.includes("鴨");
  if (["芋頭", "芋"].includes(t)) return cleaned.includes("芋");
  if (["菇類", "菇", "菌菇類"].includes(t)) return cleaned.includes("菇") || cleaned.includes("松露");
  return cleaned.includes(t);
}

interface DishRestriction {
  hardHits: string[];
  hardUnknown: string[];
  allergenContains: string[];
  allergenUnknown: string[];
}

function dishRestriction(dish: Dish, prefs: Preferences): DishRestriction {
  const hardHits: string[] = [];
  const hardUnknown: string[] = [];
  const text = `${dish.name} ${dish.description} ${dish.tags.join(" ")}`;
  for (const term of prefs.hardLimits) {
    const confirmed =
      dish.ingredients.some((i) => hardTermMatches(term, i)) ||
      dish.allergens.some((a) => hardTermMatches(term, a)) ||
      hardTermInText(term, text);
    if (confirmed) {
      hardHits.push(term);
      continue;
    }
    const unknown =
      dish.ingredientsUnknown.some((i) => hardTermMatches(term, i)) ||
      dish.allergenUnknown.some((a) => hardTermMatches(term, a)) ||
      // No ingredient data at all: absence cannot be confirmed.
      dish.ingredients.length === 0;
    if (unknown) hardUnknown.push(term);
  }
  return {
    hardHits,
    hardUnknown,
    allergenContains: dish.allergens.filter((a) => prefs.allergens.includes(a)),
    allergenUnknown: dish.allergenUnknown.filter((a) =>
      prefs.allergens.includes(a),
    ),
  };
}

// A dish may be recommended only when it has no confirmed hard-limit or
// allergen match and no unknown hard-limit ingredient.
function isRecommendable(dish: Dish, prefs: Preferences): boolean {
  const r = dishRestriction(dish, prefs);
  return (
    r.hardHits.length === 0 &&
    r.hardUnknown.length === 0 &&
    r.allergenContains.length === 0
  );
}

function assertOnboarded(prefs: Preferences) {
  if (!prefs.onboardingCompleted) {
    throw new Error(
      "請先完成起始設定（只設定硬限制，軟限制不用先填、之後從訂購紀錄自動學習），完成後才會推薦餐點。",
    );
  }
}


// ------------------------------------------------------- preference learning
//
// Record-based learning (not model training): explicit chat statements,
// accept/reject feedback with reasons, and order records gradually adjust
// SOFT limits only. "今天/這次" needs apply to the current reply and are
// never stored; long-term markers （通常/以後都/我不喜歡…) or bare preference
// statements are stored as evidence the user can see, edit and delete in
// the preferences page. One rejection is weak evidence, never a permanent
// dislike. Hard limits always win and are never learned away; a new
// "絕對不要吃 X" only prompts to add a hard limit, never adds silently.

type LearnedKind =
  | "portion"
  | "flavor"
  | "cuisine_like"
  | "cuisine_avoid"
  | "budget"
  | "meal_time"
  | "context_cuisine"
  | "soft_dislike"
  | "drink_sweetness"
  | "drink_ice"
  | "drink_size"
  | "dish_like"
  | "dish_avoid"
  | "shop_like"
  | "shop_avoid";

interface LearnedRow {
  id: number;
  kind: string;
  value: string;
  label: string;
  evidenceCount: number;
  source: string;
  updatedAt: Date;
}

function learnedLabel(kind: string, value: string): string {
  switch (kind) {
    case "portion":
      return value === "小份"
        ? "你通常吃比較少，份量偏小"
        : "你通常吃比較多，份量偏大";
    case "flavor":
      return `你偏好${value}的口味`;
    case "cuisine_like":
      return `你喜歡${value}料理`;
    case "cuisine_avoid":
      return `你比較少選${value}料理`;
    case "budget":
      return /^\d+$/.test(value)
        ? `你的預算通常在 NT$${value} 左右`
        : `你的預算偏好：${value}`;
    case "meal_time": {
      const [period = "", time = ""] = value.split("|");
      const label =
        PERIOD_LABELS[period as MealPeriod] ?? period;
      return `你${label}通常約 ${time} 吃`;
    }
    case "context_cuisine": {
      const [context = "", cuisine = ""] = value.split("|");
      return `${context}時你常點${cuisine}料理`;
    }
    case "soft_dislike":
      return `你不喜歡${value}（軟限制，只降低推薦）`;
    case "drink_sweetness":
      return `你喝飲料通常選${value}`;
    case "drink_ice":
      return `你喝飲料通常選${value}`;
    case "drink_size":
      return `你喝飲料通常選${value}`;
    case "dish_like":
      return `你吃完給了好評：${value}，之後會多考慮`;
    case "dish_avoid":
      return `你吃完不太滿意：${value}，之後會少推`;
    case "shop_like":
      return `你吃完給了好評：${value}，之後會多考慮這家`;
    case "shop_avoid":
      return `你上次不滿意「${value}」，之後降低這家排名、優先推其他間`;
    default:
      return value;
  }
}

// A learned row only steers ranking once evidence is meaningful; cuisine
// avoidance needs repeated rejections so one "不要" is never permanent.
function learnedActive(row: LearnedRow): boolean {
  if (row.kind === "cuisine_avoid") return row.evidenceCount >= 3;
  if (row.kind === "meal_time" || row.kind === "context_cuisine")
    return row.evidenceCount >= 2;
  return row.evidenceCount >= 1;
}

async function loadLearned(ctx: Ctx): Promise<LearnedRow[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.learnedPreferences)
    .orderBy(desc(schema.learnedPreferences.updatedAt));
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    value: r.value,
    label: r.label,
    evidenceCount: r.evidenceCount,
    source: r.source,
    updatedAt: r.updatedAt,
  }));
}

function learnedOut(row: LearnedRow): z.infer<typeof learnedPreferenceSchema> {
  return {
    id: row.id,
    kind: row.kind,
    value: row.value,
    label:
      row.kind === "cuisine_avoid" && !learnedActive(row)
        ? `學習中：你拒絕過${row.value}料理 ${row.evidenceCount} 次，還不會當成永久討厭`
        : row.label,
    evidenceCount: row.evidenceCount,
    source: row.source,
    confidence: Math.min(90, 35 + row.evidenceCount * 15),
    active: learnedActive(row),
    updatedAt: row.updatedAt.toISOString(),
  };
}


// ------------------------------------------------- payment + learning data
//
// Final confirmation (user decision, 2026-12-18): every order ends with
// 「確認付款方式以及要點的品項有要修改嗎」. Only a label is ever stored —
// never card numbers — and this system never charges directly; actual
// payment happens on the platform with the user's authorization.
const PAYMENT_METHOD_OPTIONS = [
  "平台已綁定的付款方式",
  "信用卡（平台結帳時確認）",
  "行動支付（平台結帳時確認）",
  "貨到付款（平台有提供才可用）",
] as const;
const PAYMENT_ASK_EACH_TIME = "每次訂購時再確認";

/** Concrete payment method or null when unset / ask-each-time. */
function concretePaymentMethod(value: string | null | undefined): string | null {
  if (!value) return null;
  return (PAYMENT_METHOD_OPTIONS as readonly string[]).includes(value)
    ? value
    : null;
}

function parsePaymentFromText(msg: string): string | null {
  if (/貨到付款|付現|現金/.test(msg))
    return "貨到付款（平台有提供才可用）";
  if (/行動支付|line\s*pay|街口|悠遊付/i.test(msg))
    return "行動支付（平台結帳時確認）";
  if (/信用卡|刷卡/.test(msg)) return "信用卡（平台結帳時確認）";
  if (/平台已綁定|已綁定|綁定的|平台付款/.test(msg))
    return "平台已綁定的付款方式";
  return null;
}

/**
 * How much record the soft-preference learning has to work with. Soft
 * limits are NOT set at onboarding (user decision, 2026-12-18); they are
 * learned from orders, accept/reject feedback and satisfaction. While
 * the record is thin ("insufficient"), recommendations switch to AI
 * network analysis over live nearby-shop data and say so out loud.
 */
async function loadLearningStatus(ctx: Ctx): Promise<LearningStatus> {
  const db = ctx.db<typeof schema>();
  const [orderRows, learnedRows] = await Promise.all([
    db.select().from(schema.orders),
    loadLearned(ctx),
  ]);
  const orderCount = orderRows.filter((o) => o.status !== "cancelled").length;
  const feedbackCount = orderRows.filter(
    (o) => o.satisfactionAt != null,
  ).length;
  const active = learnedRows.filter(learnedActive);
  const evidenceCount = learnedRows.reduce(
    (sum, r) => sum + r.evidenceCount,
    0,
  );
  const points =
    orderCount + feedbackCount * 2 + Math.min(evidenceCount, 12) * 0.5;
  const level: LearningStatus["level"] =
    points < 10 ? "insufficient" : points < 18 ? "learning" : "enough";
  const basis = `訂購紀錄 ${orderCount} 筆、滿意度回饋 ${feedbackCount} 次、已學到 ${active.length} 項軟偏好（證據共 ${evidenceCount} 次）`;
  const note =
    level === "insufficient"
      ? "你的紀錄還少，先依網路與附近資料分析推薦，訂幾次後會越來越懂你（軟限制不用先設定，會從每次訂購、接受/拒絕與滿意度自動學習）。"
      : level === "learning"
        ? "正在從你的訂購與回饋學習軟偏好，紀錄越多推薦越貼近你；學到的內容可在偏好頁查看、修改或刪除。"
        : "已依你的訂購紀錄與回饋學到軟偏好，推薦會優先參考你的喜好；學到的內容可在偏好頁查看、修改或刪除。";
  return {
    level,
    orderCount,
    feedbackCount,
    learnedCount: active.length,
    evidenceCount,
    basis,
    note,
  };
}

/**
 * AI network analysis for thin-record users: the model only interprets
 * the live nearby-shop signals already fetched from foodpanda (rating,
 * review count as the popularity signal, distance, delivery fee /
 * minimum order, discount flag, labelled estimated total) plus weather
 * and meal period. It must not invent shops, prices or trends; hard
 * limits were already applied before ranking. Cached 30 minutes per
 * shop set so opening the app does not re-run inference every time.
 */
async function aiNetworkAnalysis(
  ctx: Ctx,
  args: {
    shops: ShopOut[];
    periodLabel: string;
    weather: Weather | null;
    prefs: Preferences;
    status: LearningStatus;
  },
): Promise<z.infer<typeof aiAnalysisSchema>> {
  if (args.status.level !== "insufficient" || args.shops.length === 0)
    return null;
  const top = args.shops.slice(0, 6);
  const cacheKey = `ai-analysis:${args.periodLabel}:${top.map((s) => s.code).join(",")}`;
  const db = ctx.db<typeof schema>();
  try {
    const cached = await db
      .select()
      .from(schema.weatherCache)
      .where(eq(schema.weatherCache.regionKey, cacheKey))
      .orderBy(desc(schema.weatherCache.id));
    const row = cached[0];
    if (row && Date.now() - row.fetchedAt.getTime() < 30 * 60 * 1000) {
      const parsed = parseJson<z.infer<typeof aiAnalysisSchema>>(
        row.payload,
        null,
      );
      if (parsed) return parsed;
    }
  } catch {
    // Cache is best-effort only.
  }
  const shopLines = top
    .map((shop, i) => {
      const range = shop.platformComparison
        ? `NT$${shop.platformComparison.foodpandaTotalMin}–${shop.platformComparison.foodpandaTotalMax}`
        : "未知";
      return `第${i + 1}名 ${shop.name}｜分類:${shop.cuisines.join("/") || "未標示"}｜距離:${shop.distanceKm != null ? `${shop.distanceKm.toFixed(2)}公里` : "未知"}｜評分:${shop.rating ?? "未知"}（評價數 ${shop.reviewNumber ?? "未知"}）｜外送費:${shop.deliveryFee != null ? `NT$${Math.round(shop.deliveryFee)}起` : "未知"}｜低消:${shop.minOrderAmount != null ? `NT$${Math.round(shop.minOrderAmount)}` : "未知"}｜含外送費預估總價:${range}（估算）${shop.hasDiscount ? "｜平台標示有優惠（金額未知）" : ""}｜建議品項:${shop.priceEstimate?.itemName ?? shop.matchedDish?.name ?? "未定"}`;
    })
    .join("\n");
  const basis = `foodpanda 附近即時店家（評分/評價數/距離/外送費/低消）＋含外送費預估總價＋${args.periodLabel}餐別${args.weather ? `＋天氣（${args.weather.description} ${Math.round(args.weather.temp)}°C）` : ""}；${args.status.basis}`;
  try {
    const result = await ctx.inference.complete(
      [
        "你是 Predictive Food Agent 的 AI 分析助理，用繁體中文、列點精簡、語氣客氣。",
        "使用者的訂購紀錄還少，軟偏好尚未學成。這次推薦改以 AI 網路分析：只能解讀下面即時附近店家資料（評分與評價數代表熱門程度、距離、外送費與低消代表 CP 值、預估總價為標示估算），加上餐別與天氣，說明為什麼這樣排、附近現在什麼類型比較熱門又划算。",
        "絕不編造店家、價格、優惠、趨勢或時間；資料沒寫的就不要講。硬限制已先排除，不要推薦含硬限制的東西。",
        `餐別：${args.periodLabel}。${args.weather ? `天氣：${args.weather.description} ${Math.round(args.weather.temp)}°C。` : ""}${args.prefs.hardLimits.length ? `硬限制（已排除）：${args.prefs.hardLimits.join("、")}。` : ""}一餐預算上限 NT$${args.prefs.budget ?? DEFAULT_MEAL_BUDGET}（含外送費）。`,
        `即時附近店家（已依距離/評分/CP值/預算排序）：\n${shopLines}`,
        "summary：一到兩句，說明這次依哪些即時訊號推薦第1名。trendNote：一句，附近這餐別的熱門/CP值觀察（只能用上面的評分、評價數、距離、外送費、低消、優惠標示）。",
      ].join("\n\n"),
      {
        schema: z.object({
          summary: z.string().max(300),
          trendNote: z.string().max(300),
        }),
        timeout_secs: 45,
      },
    );
    const analysis = {
      summary: scrubAssistantText(result.summary),
      trendNote: scrubAssistantText(result.trendNote),
      basis,
    };
    try {
      await db.insert(schema.weatherCache).values({
        regionKey: cacheKey,
        payload: JSON.stringify(analysis),
        fetchedAt: new Date(),
      });
    } catch {
      // Cache write is best-effort.
    }
    return analysis;
  } catch {
    // Inference unavailable: still explain the live-data ranking honestly
    // instead of pretending an AI analysis ran.
    const first = top[0];
    if (!first) return null;
    return {
      summary: `AI 分析暫時無法執行，先依即時附近資料排序：第1名「${first.name}」${first.rating != null ? `評分 ${first.rating.toFixed(1)}（${first.reviewNumber ?? "?"} 則評價）` : ""}、距離 ${first.distanceKm != null ? `${first.distanceKm.toFixed(1)} 公里` : "未知"}，綜合評分、距離與 CP 值最靠前。`,
      trendNote:
        "熱門程度以平台評分與評價數判斷、CP 值以外送費與低消判斷，皆為即時回傳資料，未編造價格或趨勢。",
      basis,
    };
  }
}

/**
 * A drink sweetness learned from taste feedback （太甜/不夠甜 in the
 * satisfaction or chat feedback) is locked at the highest priority.
 * Weak signals — above all 確定訂購， where the sweetness is often just
 * the preselected default the user never chose — must not overwrite it
 * back （無糖→半糖 bug, 2026-12-18) nor replace its source (the source
 * carries the「太甜」marker the next recommendation cites out loud).
 * Only new taste feedback, an explicit long-term statement, or a manual
 * edit in the preferences page (which bypasses learnPreference and
 * re-sources the row to 你手動修改） may change it.
 */
function isFeedbackLockedSweetness(source: string): boolean {
  return /(太甜|不夠甜)/.test(source) && /(回饋|滿意度)/.test(source);
}

function mayOverrideFeedbackSweetness(source: string): boolean {
  return /(回饋|滿意度)/.test(source) || source === "對話中的明確表達";
}

async function learnPreference(
  ctx: Ctx,
  kind: LearnedKind,
  value: string,
  source: string,
  prefs: Preferences,
): Promise<LearnedRow | null> {
  // Learning never touches hard limits: skip anything already hard-limited.
  if (
    (kind === "soft_dislike" || kind === "cuisine_like") &&
    prefs.hardLimits.some((t) => hardTermMatches(t, value))
  ) {
    return null;
  }
  const db = ctx.db<typeof schema>();
  // Opposite evidence cancels the old row for the same shop/dish:
  // a later good review removes shop_avoid, a bad one removes shop_like.
  const opposite: Partial<Record<LearnedKind, LearnedKind>> = {
    shop_avoid: "shop_like",
    shop_like: "shop_avoid",
    dish_avoid: "dish_like",
    dish_like: "dish_avoid",
  };
  const oppKind = opposite[kind];
  if (oppKind) {
    const oppRows = await db
      .select()
      .from(schema.learnedPreferences)
      .where(eq(schema.learnedPreferences.kind, oppKind));
    for (const r of oppRows) {
      if (r.value === value) {
        await db
          .delete(schema.learnedPreferences)
          .where(eq(schema.learnedPreferences.id, r.id));
      }
    }
  }
  const existing = await db
    .select()
    .from(schema.learnedPreferences)
    .where(eq(schema.learnedPreferences.kind, kind));
  // Feedback-locked sweetness wins over weak signals （確定訂購 etc.):
  // keep the learned value AND its 太甜 source untouched.
  if (kind === "drink_sweetness" && !mayOverrideFeedbackSweetness(source)) {
    const locked = existing.find((r) => isFeedbackLockedSweetness(r.source));
    if (locked) {
      return {
        id: locked.id,
        kind: locked.kind,
        value: locked.value,
        label: locked.label,
        evidenceCount: locked.evidenceCount,
        source: locked.source,
        updatedAt: locked.updatedAt,
      };
    }
  }
  const row = existing.find((r) => r.value === value);
  const label = learnedLabel(kind, value);
  // Single-value preferences （甜度/冰塊/杯型/份量） replace the old value:
  // learning 無糖 after 半糖 must leave exactly one current sweetness,
  // otherwise the preselected customization can flip back to 半糖.
  const singleValue =
    kind === "drink_sweetness" ||
    kind === "drink_ice" ||
    kind === "drink_size" ||
    kind === "portion";
  if (singleValue) {
    for (const r of existing) {
      if (r.value !== value) {
        await db
          .delete(schema.learnedPreferences)
          .where(eq(schema.learnedPreferences.id, r.id));
      }
    }
  }
  if (row) {
    await db
      .update(schema.learnedPreferences)
      .set({
        label,
        evidenceCount: row.evidenceCount + 1,
        source,
        updatedAt: new Date(),
      })
      .where(eq(schema.learnedPreferences.id, row.id));
  } else {
    await db.insert(schema.learnedPreferences).values({
      kind,
      value,
      label,
      evidenceCount: 1,
      source,
    });
  }
  const all = await loadLearned(ctx);
  return all.find((r) => r.kind === kind && r.value === value) ?? null;
}

// ------------------------------------------------------- taste feedback
//
// Post-meal satisfaction and chat complaints are the strongest learning
// signal and must change the NEXT recommendation concretely:
// -「太甜」lowers the learned drink sweetness one step （半糖→微糖）;
//   strong negative feedback （超難喝/難喝/1–2 星/不喜歡/不會再點）
//   goes straight to 無糖.「不夠甜」raises it one step.
// - A negative review demotes that shop (shop_avoid: never leads while
//   another same-category shop exists) and the item (dish_avoid),
//   except when the complaint is specifically sweetness: then the
//   problem is the sweetness + that shop, not 紅茶 itself, so the next
//   紅茶 still comes — 無糖， from another shop.
// - The next recommendation states the adjustment out loud and the
//   preselected customization follows the learned value.
// Hard limits are never touched by any of this.

const SWEETNESS_SCALE = ["無糖", "一分糖", "微糖", "半糖", "少糖", "全糖"];

function parseSweetness(text: string | null | undefined): string | null {
  if (!text) return null;
  if (/正常甜/.test(text)) return "全糖";
  return SWEETNESS_SCALE.find((s) => text.includes(s)) ?? null;
}

function adjustSweetness(
  current: string,
  direction: "down" | "up",
  strong: boolean,
): string {
  if (direction === "down" && strong) return "無糖";
  const idx = SWEETNESS_SCALE.indexOf(current);
  const base = idx >= 0 ? idx : SWEETNESS_SCALE.indexOf("半糖");
  const next =
    direction === "down"
      ? Math.max(0, base - 1)
      : Math.min(SWEETNESS_SCALE.length - 1, base + 1);
  return SWEETNESS_SCALE[next] ?? current;
}

interface TasteFeedback {
  tooSweet: boolean;
  notSweetEnough: boolean;
  strongNegative: boolean;
  negative: boolean;
  positive: boolean;
}

function analyzeTasteFeedback(args: {
  text: string;
  rating?: number | null;
  label?: string | null;
  reorder?: string | null;
}): TasteFeedback {
  const text = args.text;
  const tooSweet = /太甜|甜到|超甜|甜膩|死甜/.test(text);
  const notSweetEnough = /不夠甜|太不甜|沒甜味|不甜/.test(text) && !tooSweet;
  const strongWords =
    /超難喝|難喝|超難吃|難吃|噁心|受不了|喝不下去|吃不下去|倒掉|丟掉/.test(
      text,
    );
  const positiveSignal =
    (args.rating != null && args.rating >= 4) ||
    args.label === "好吃" ||
    args.reorder === "會";
  // Mild「有點太甜」with a good rating only lowers sweetness one step;
  // it does not demote the shop. Strong words / low rating always do.
  const negative =
    strongWords ||
    (tooSweet && !positiveSignal) ||
    /不好喝|不好吃|不喜歡|失望|踩雷/.test(text) ||
    (args.rating != null && args.rating <= 2) ||
    args.label === "不喜歡" ||
    args.reorder === "不會";
  const strongNegative =
    strongWords ||
    (args.rating != null && args.rating <= 2) ||
    (tooSweet && (args.label === "不喜歡" || args.reorder === "不會"));
  const positive =
    !negative &&
    (positiveSignal || /很好喝|好喝|很好吃|好吃|滿意|推薦這家/.test(text));
  return { tooSweet, notSweetEnough, strongNegative, negative, positive };
}

/** Base shop name without branch suffix, for learned shop matching. */
function shopBaseName(name: string): string {
  return name.replace(/[（(].*$/, "").trim();
}

function shopMatchesLearned(shopName: string, learnedValue: string): boolean {
  return (
    shopName === learnedValue ||
    shopBaseName(shopName) === shopBaseName(learnedValue)
  );
}

interface FeedbackLearningResult {
  learnedChanges: string[];
  /** One plain sentence for the user, e.g. 下次飲料改無糖、換一間. */
  nextTimeNote: string | null;
  sweetnessFrom: string | null;
  sweetnessTo: string | null;
}

async function applyFeedbackLearning(
  ctx: Ctx,
  prefs: Preferences,
  args: {
    text: string;
    rating?: number | null;
    label?: string | null;
    reorder?: string | null;
    portion?: string | null;
    price?: string | null;
    shopName: string | null;
    items: Array<{ name: string; cuisine: string }>;
    /** Customization of what was actually consumed, e.g. 大杯、半糖、少冰. */
    customization?: string | null;
    source: string;
  },
): Promise<FeedbackLearningResult> {
  const fb = analyzeTasteFeedback(args);
  const learnedChanges: string[] = [];
  const learn = async (kind: LearnedKind, value: string, source: string) => {
    const row = await learnPreference(ctx, kind, value, source, prefs);
    if (row && !learnedChanges.includes(row.label))
      learnedChanges.push(row.label);
    return row;
  };
  let sweetnessFrom: string | null = null;
  let sweetnessTo: string | null = null;
  const isDrinkFeedback =
    args.items.some((i) => i.cuisine === "飲料") ||
    parseSweetness(args.customization) != null ||
    fb.tooSweet ||
    fb.notSweetEnough;

  if (fb.positive) {
    for (const item of args.items) {
      await learn("dish_like", item.name, args.source);
      if (item.cuisine && item.cuisine !== "飲料")
        await learn("cuisine_like", item.cuisine, args.source);
    }
    if (args.shopName) await learn("shop_like", args.shopName, args.source);
  } else if (fb.negative) {
    for (const item of args.items) {
      // Sweetness-specific drink complaint: don't teach「少推紅茶」 —
      // the fix is 無糖 from another shop, not avoiding the item.
      if (fb.tooSweet && item.cuisine === "飲料") continue;
      await learn("dish_avoid", item.name, args.source);
      if (item.cuisine && item.cuisine !== "飲料")
        await learn("cuisine_avoid", item.cuisine, args.source);
    }
    if (args.shopName) {
      await learn(
        "shop_avoid",
        args.shopName,
        `${args.source}：${args.text.trim().slice(0, 40) || "不滿意"}`,
      );
    }
  }

  if ((fb.tooSweet || fb.notSweetEnough) && isDrinkFeedback) {
    const learned = await loadLearned(ctx);
    const current =
      parseSweetness(args.customization) ??
      learned.find((r) => r.kind === "drink_sweetness")?.value ??
      "半糖";
    const target = adjustSweetness(
      current,
      fb.tooSweet ? "down" : "up",
      fb.strongNegative,
    );
    sweetnessFrom = current;
    sweetnessTo = target;
    await learn(
      "drink_sweetness",
      target,
      fb.tooSweet
        ? `${args.source}：${args.text.trim().slice(0, 40) || "太甜"}（${current}→${target}）`
        : `${args.source}：不夠甜（${current}→${target}）`,
    );
    if (fb.tooSweet) {
      // Repair any earlier「少推紅茶」row for this drink: the complaint
      // was sweetness, so the item itself stays recommendable.
      const db = ctx.db<typeof schema>();
      const avoidRows = await db
        .select()
        .from(schema.learnedPreferences)
        .where(eq(schema.learnedPreferences.kind, "dish_avoid"));
      for (const r of avoidRows) {
        const base = r.value.replace(/[（(].*$/, "").trim();
        if (
          args.items.some(
            (i) => i.cuisine === "飲料" && base === i.name.replace(/[（(].*$/, "").trim(),
          )
        ) {
          await db
            .delete(schema.learnedPreferences)
            .where(eq(schema.learnedPreferences.id, r.id));
        }
      }
    }
  }

  if (args.portion === "太多") await learn("portion", "小份", "滿意度：份量太多");
  if (args.portion === "太少") await learn("portion", "大份", "滿意度：份量太少");
  if (args.price === "太貴") await learn("budget", "平價優先", "滿意度：價格太貴");
  if (/太辣/.test(args.text))
    await learn("flavor", "清淡", `${args.source}：太辣`);
  if (/太鹹|太油|太膩/.test(args.text))
    await learn("flavor", "清淡", `${args.source}：口味太重`);
  if (/太淡|沒味道/.test(args.text) && !fb.notSweetEnough)
    await learn("flavor", "重口味", `${args.source}：太淡`);

  const nextParts: string[] = [];
  if (sweetnessTo && sweetnessFrom && sweetnessTo !== sweetnessFrom)
    nextParts.push(`飲料甜度改${sweetnessTo}`);
  else if (sweetnessTo)
    nextParts.push(`飲料甜度維持${sweetnessTo}`);
  if (fb.negative && args.shopName)
    nextParts.push(`降低「${args.shopName}」排名、優先推其他間`);
  if (fb.positive && args.shopName)
    nextParts.push(`之後多考慮「${args.shopName}」`);
  return {
    learnedChanges,
    nextTimeNote:
      nextParts.length > 0 ? `下次我會${nextParts.join("、")}。` : null,
    sweetnessFrom,
    sweetnessTo,
  };
}

interface OneTimeNeed {
  portionSmall: boolean;
  portionLarge: boolean;
  notSpicy: boolean;
  light: boolean;
  budget: number | null;
  avoidIngredient: string | null;
}

interface ChatLearning {
  oneTime: OneTimeNeed;
  longTerm: Array<{ kind: LearnedKind; value: string }>;
  hardLimitCandidate: string | null;
  isOneTimeOnly: boolean;
}

function cleanFoodWord(raw: string): string {
  return raw
    .replace(/[了的謝謝，。！？、\s]+$/g, "")
    .replace(/^(吃|要吃|想吃)/, "")
    .trim()
    .slice(0, 8);
}

function extractChatLearning(message: string): ChatLearning {
  const msg = message.trim();
  const oneTimeMarker = /今天|這次|這餐|現在|此刻|今晚|中午這餐/.test(msg);
  const longTermMarker =
    /通常|以後都|以後|一直|習慣|每次|長期|記住|我不喜歡|我喜歡|我都|平常|一般來說/.test(
      msg,
    );
  const oneTime: OneTimeNeed = {
    portionSmall: false,
    portionLarge: false,
    notSpicy: false,
    light: false,
    budget: null,
    avoidIngredient: null,
  };
  const longTerm: ChatLearning["longTerm"] = [];
  let hardLimitCandidate: string | null = null;

  const hardMatch = msg.match(
    /(?:絕對|一定|完全|千萬)不要(?:吃)?(.{1,8})|我(?:完全|絕對)不吃(.{1,8})/,
  );
  if (hardMatch) {
    const word = cleanFoodWord(hardMatch[1] ?? hardMatch[2] ?? "");
    if (word && !/太多|太辣/.test(word)) hardLimitCandidate = word;
  }

  const portionSmall = /不想吃太多|不要吃太多|吃少一點|份量小|少一點|不要太多/.test(msg);
  const portionLarge = /想吃多一點|吃多一點|份量大|很餓|吃飽一點/.test(msg);
  const tooSpicy = /太辣|不要太辣|不吃辣|不要辣/.test(msg);
  const light = /清淡|清爽一點|健康一點/.test(msg);
  const spicyLike = /想吃辣|喜歡辣|辣一點/.test(msg) && !tooSpicy;
  const budgetMatch = msg.match(/預算\s*(\d{2,4})|(\d{2,4})\s*(?:元|塊)?以內/);
  const budget = budgetMatch
    ? Number(budgetMatch[1] ?? budgetMatch[2])
    : null;

  const cuisineLike = CUISINES.find(
    (c) => msg.includes(`喜歡${c}`) || msg.includes(`愛吃${c}`),
  );
  const cuisineDislike = CUISINES.find(
    (c) => msg.includes(`不喜歡${c}`) || msg.includes(`不要${c}`),
  );
  const dislikeMatch = msg.match(/我不喜歡(?:吃)?(.{1,8})/);
  const avoidMatch = msg.match(/不要(?:吃)?(.{1,6})/);

  if (oneTimeMarker && !longTermMarker) {
    oneTime.portionSmall = portionSmall;
    oneTime.portionLarge = portionLarge;
    oneTime.notSpicy = tooSpicy;
    oneTime.light = light;
    oneTime.budget = budget;
    if (avoidMatch && !hardLimitCandidate) {
      const word = cleanFoodWord(avoidMatch[1] ?? "");
      if (word && !/太多|太辣|辣/.test(word)) oneTime.avoidIngredient = word;
    }
    return { oneTime, longTerm, hardLimitCandidate, isOneTimeOnly: true };
  }

  // Whatever the learning scope, a stated need applies to THIS reply:
  // 「不想吃太多」must shrink this recommendation, not only be recorded.
  oneTime.portionSmall = portionSmall;
  oneTime.portionLarge = portionLarge;
  oneTime.notSpicy = tooSpicy;
  oneTime.light = light;
  oneTime.budget = budget;

  // Long-term markers, or a bare preference statement: learn tentatively
  // with evidence, transparently, and deletable in the preferences page.
  if (portionSmall) longTerm.push({ kind: "portion", value: "小份" });
  if (portionLarge) longTerm.push({ kind: "portion", value: "大份" });
  if (tooSpicy || light) longTerm.push({ kind: "flavor", value: "清淡" });
  if (spicyLike) longTerm.push({ kind: "flavor", value: "辣" });
  // A bare「預算150」is this meal's cap, not a permanent budget.
  if (budget != null && longTermMarker)
    longTerm.push({ kind: "budget", value: String(budget) });
  if (cuisineLike) longTerm.push({ kind: "cuisine_like", value: cuisineLike });
  if (cuisineDislike)
    longTerm.push({ kind: "cuisine_avoid", value: cuisineDislike });
  if (dislikeMatch && !cuisineDislike) {
    const word = cleanFoodWord(dislikeMatch[1] ?? "");
    if (word && !/太多|太辣/.test(word))
      longTerm.push({ kind: "soft_dislike", value: word });
  }
  return { oneTime, longTerm, hardLimitCandidate, isOneTimeOnly: false };
}

// ------------------------------------------------------- chat 防呆
//
// 亂打防呆 (user request 2026-12-18): the chat must stay witty and
// polite when the user types gibberish, typos, 注音文， emoji, insults,
// off-topic questions or spam — guide back to ordering with quick
// options, never crash, never randomly recommend, never 答非所問.
// Two layers:
// 1. correctChatTypos fixes common typos/homophones/simplified forms/
//    注音文/English food words BEFORE intent detection, and the reply
//    states the guess out loud （猜你想說「紅茶」).
// 2. classifyChatNoise runs after every deterministic ordering branch
//    and before the model fallback, so a legit order can never be
//    blocked by it; only messages with no ordering signal reach it.

const BOPOMOFO_MAP: Array<[string, string]> = [
  ["ㄓㄣㄓㄨㄋㄞㄔㄚ", "珍珠奶茶"],
  ["ㄨㄛㄒㄧㄤㄏㄜ", "我想喝"],
  ["ㄨㄛㄒㄧㄤㄔ", "我想吃"],
  ["ㄇㄞㄉㄤㄌㄠ", "麥當勞"],
  ["ㄎㄣㄉㄜㄐㄧ", "肯德基"],
  ["ㄏㄨㄥㄔㄚ", "紅茶"],
  ["ㄌㄩㄔㄚ", "綠茶"],
  ["ㄋㄞㄔㄚ", "奶茶"],
  ["ㄏㄢㄅㄠ", "漢堡"],
  ["ㄕㄨㄊㄧㄠ", "薯條"],
  ["ㄐㄧㄎㄨㄞ", "雞塊"],
  ["ㄐㄧㄆㄞ", "雞排"],
  ["ㄓㄚㄐㄧ", "炸雞"],
  ["ㄎㄚㄈㄟ", "咖啡"],
  ["ㄉㄡㄐㄧㄤ", "豆漿"],
  ["ㄌㄚㄇㄧㄢ", "拉麵"],
  ["ㄕㄡㄙ", "壽司"],
  ["ㄅㄧㄢㄉㄤ", "便當"],
  ["ㄆㄧㄙㄚ", "披薩"],
  ["ㄉㄢㄅㄧㄥ", "蛋餅"],
  ["ㄧㄣㄌㄧㄠ", "飲料"],
  ["ㄏㄨㄛㄍㄨㄛ", "火鍋"],
  ["ㄈㄢㄊㄨㄢ", "飯糰"],
  ["ㄊㄨㄙ", "吐司"],
  ["ㄕㄚㄌㄚ", "沙拉"],
];

const TYPO_MAP: Array<[RegExp, string]> = [
  [/珍珠奶荼|珍珠奶茶茶/g, "珍珠奶茶"],
  [/紅荼|红茶/g, "紅茶"],
  [/綠荼|绿茶/g, "綠茶"],
  [/奶荼/g, "奶茶"],
  [/烏龍荼/g, "烏龍茶"],
  [/冬瓜荼/g, "冬瓜茶"],
  [/檸檬荼/g, "檸檬茶"],
  [/青荼/g, "青茶"],
  [/麥當佬|麥當撈|麥當老|賣當勞/g, "麥當勞"],
  [/肯得基|肯德雞/g, "肯德基"],
  [/必勝課/g, "必勝客"],
  [/漢飽|漢包/g, "漢堡"],
  [/署條|薯調/g, "薯條"],
  [/雞快/g, "雞塊"],
  [/拉面/g, "拉麵"],
  [/寿司/g, "壽司"],
  [/便当/g, "便當"],
  [/披萨/g, "披薩"],
  [/炸鸡/g, "炸雞"],
  [/鸡排/g, "雞排"],
  [/盐酥鸡/g, "鹹酥雞"],
  [/饮料/g, "飲料"],
  [/豆浆/g, "豆漿"],
  [/蛋饼/g, "蛋餅"],
  [/火锅/g, "火鍋"],
  [/拿铁/g, "拿鐵"],
  [/意大利面/g, "義大利麵"],
  [/三明只/g, "三明治"],
  [/饭团/g, "飯糰"],
  [/葱抓饼/g, "蔥抓餅"],
  [/土司/g, "吐司"],
  [/色拉/g, "沙拉"],
  [/优惠/g, "優惠"],
  [/卤肉饭/g, "滷肉飯"],
  [/\bhongcha\b/gi, "紅茶"],
  [/\bnaicha\b/gi, "奶茶"],
  [/\bmcdonalds?\b/gi, "麥當勞"],
  [/\bkfc\b/gi, "肯德基"],
  [/\bburger\b/gi, "漢堡"],
  [/\bfries\b/gi, "薯條"],
  [/\bnuggets?\b/gi, "雞塊"],
  [/\bramen\b/gi, "拉麵"],
  [/\bsushi\b/gi, "壽司"],
  [/\bcoffee\b/gi, "咖啡"],
];

/**
 * Fix typos/homophones/注音文 before intent detection. Returns the
 * corrected message and the first guessed canonical word (stated out
 * loud in the reply so a wrong guess is easy to correct).
 */
function correctChatTypos(message: string): {
  corrected: string;
  guessed: string | null;
} {
  let corrected = message;
  let guessed: string | null = null;
  // 注音文： tone marks and spaces vary, so match on a stripped copy.
  if (/[ㄅ-ㄩ]/.test(corrected)) {
    let stripped = corrected.replace(/[ˊˇˋ˙\s]/g, "");
    for (const [bopomofo, word] of BOPOMOFO_MAP) {
      if (stripped.includes(bopomofo)) {
        stripped = stripped.split(bopomofo).join(word);
        // Prefer naming the food guess over「我想喝/我想吃」.
        if (!guessed || guessed === "我想喝" || guessed === "我想吃")
          guessed = word;
      }
    }
    if (guessed) corrected = stripped;
  }
  for (const [pattern, word] of TYPO_MAP) {
    if (pattern.test(corrected)) {
      corrected = corrected.replace(pattern, word);
      guessed ??= word;
    }
    pattern.lastIndex = 0;
  }
  return { corrected, guessed: corrected === message ? null : guessed };
}

const GUIDE_QUICK_REPLIES = ["我想喝紅茶", "我想吃麥當勞", "幫我推薦附近的店"];
const GUIDE_EXAMPLES =
  "• 你可以直接這樣說：「我想喝紅茶」「我想吃麥當勞，有薯條和雞塊的套餐怎麼點便宜」「預算150，清淡一點」";

interface ChatNoiseReply {
  reply: string;
  quickReplies: string[];
}

/**
 * Classify a message that reached the model fallback with no ordering
 * branch claiming it. Returns a witty, polite guide-back reply for
 * gibberish/emoji/insult/off-topic/spam/greeting, or null when the
 * message carries a real food/order signal (the model handles it).
 */
function classifyChatNoise(args: {
  message: string;
  priorUserMessages: string[];
  lastTopName: string | null;
  periodLabel: string;
  weatherText: string | null;
}): ChatNoiseReply | null {
  const msg = args.message.trim();
  const guide = (head: string, extra?: string): ChatNoiseReply => ({
    reply: [head, ...(extra ? [extra] : []), GUIDE_EXAMPLES, "請問你想吃什麼呢？謝謝。"].join("\n"),
    quickReplies: GUIDE_QUICK_REPLIES,
  });

  // 重複刷屏： the same message a third time in a row-ish.
  const normalize = (t: string) => t.trim().replace(/\s+/g, "");
  const repeats = args.priorUserMessages.filter(
    (m) => normalize(m) === normalize(msg),
  ).length;
  if (repeats >= 2) {
    return {
      reply: [
        "收到收到，我有聽到，不用連按啦，謝謝你。",
        args.lastTopName
          ? `• 剛才第1名是「${args.lastTopName}」，要訂它、換一家，還是改吃別的呢？`
          : "• 我們直接開始點餐吧，你想吃什麼呢？",
        GUIDE_EXAMPLES,
      ].join("\n"),
      quickReplies: args.lastTopName
        ? ["確定，就訂第1名", "換一家", "我想喝紅茶"]
        : GUIDE_QUICK_REPLIES,
    };
  }

  // Emoji only: guess the craving from food emoji, else guide back.
  const withoutEmoji = msg
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]/gu, "")
    .replace(/[\s！!？?。．.、，,~～…·:：;；'"「」『』()（）]/g, "");
  if (withoutEmoji === "" && msg.length > 0) {
    const emojiGuess: Array<[string, string, string]> = [
      ["🍔", "漢堡", "我想吃漢堡"],
      ["🍟", "薯條", "我想吃麥當勞薯條"],
      ["🍗", "炸雞", "我想吃炸雞"],
      ["🍕", "披薩", "我想吃披薩"],
      ["🍜", "拉麵", "我想吃拉麵"],
      ["🍣", "壽司", "我想吃壽司"],
      ["🧋", "珍珠奶茶", "我想喝珍珠奶茶"],
      ["☕", "咖啡", "我想喝咖啡"],
      ["🍵", "綠茶", "我想喝綠茶"],
      ["🍰", "甜點", "我想吃甜點"],
      ["🥗", "沙拉", "我想吃沙拉"],
      ["🍚", "便當", "我想吃便當"],
      ["🥟", "餃子", "我想吃餃子"],
    ];
    const hit = emojiGuess.find(([emoji]) => msg.includes(emoji));
    if (hit) {
      return {
        reply: [
          `我猜你想吃${hit[1]}，對嗎？`,
          "• 猜對就按下面，我立刻幫你找附近的店比價。",
          "• 猜錯也沒關係，直接打字告訴我想吃什麼就好，謝謝。",
        ].join("\n"),
        quickReplies: [hit[2], "換一個", "幫我推薦附近的店"],
      };
    }
    return guide("收到你的表情了，我先收下這份心情。");
  }

  // A real food/order signal: not noise, let the normal flow answer.
  const foodSignal =
    /吃|喝|餓|渴|餐|飯|麵|茶|咖啡|甜|辣|鹹|酸|預算|便宜|優惠|外送|訂|店|推薦|口味|份量|清淡|健康|隨便|都可以|肚子|嘴饞|宵夜|點心|飲料|食物|料理|湯|粥|餅|堡|雞|豬|魚|蝦|蛋|奶|冰|飽|省|券|折|元|塊錢|平台|foodpanda|uber/i;
  if (foodSignal.test(msg)) return null;

  // 罵人： de-escalate, never insult back, ask what went wrong.
  if (
    /靠北|靠腰|北七|白痴|白癡|智障|廢物|垃圾|去死|媽的|他媽|操你|幹你|機掰|雞掰|王八蛋|混蛋|笨蛋|閉嘴|滾開|你很爛|爛透|有夠爛|爛系統|爛AI|八七/.test(
      msg,
    )
  ) {
    return {
      reply: [
        "不好意思讓你不開心了，我先跟你道歉，謝謝你還願意告訴我。",
        "• 是剛才推薦的店不合、太貴、太遠，還是我誤會你的意思了呢？",
        "• 你告訴我哪裡不對，我立刻改，不會亂推。",
        GUIDE_EXAMPLES,
      ].join("\n"),
      quickReplies: ["換一家", "太貴了，找便宜的", "我想喝紅茶"],
    };
  }

  // 笑聲
  if (/^[哈呵嘿嘻]+[！!。~～\s]*$/.test(msg) || /^(lol|haha+)[！!。~～\s]*$/i.test(msg)) {
    return guide("哈哈，謝謝你，我也被你逗笑了。");
  }

  // 招呼 / 道謝 / 道別
  if (/^(你好|您好|哈囉|哈嘍|hello|hi|hey|早安|午安|早啊|嗨|安安)[！!。~～\s]*$/i.test(msg)) {
    return guide(
      `你好，謝謝你來。現在是${args.periodLabel}時段，我可以依你的位置、預算和限制幫你找附近的店。`,
    );
  }
  if (/^(謝謝|感謝|thanks|thank you|3q|thx)[！!。~～\s]*$/i.test(msg)) {
    return guide("不客氣，謝謝你。肚子餓或口渴的時候，隨時跟我說一聲就好。");
  }
  if (/^(掰掰|拜拜|再見|bye|晚安)[！!。~～\s]*$/i.test(msg)) {
    return {
      reply: "好，謝謝你，先休息吧。想吃東西的時候再叫我，我立刻幫你找。",
      quickReplies: GUIDE_QUICK_REPLIES,
    };
  }

  // 短回覆： acknowledge and ask the next step instead of guessing.
  if (/^(嗯|喔|哦|好|好的|可以|ok|yes|對|是|知道了|了解|不要|不用|沒事)[！!。~～\s]*$/i.test(msg)) {
    return {
      reply: [
        "好，收到，謝謝你。",
        args.lastTopName
          ? `• 剛才第1名是「${args.lastTopName}」，請問要訂它、換一家，還是改吃別的呢？`
          : "• 請問你想吃什麼呢？告訴我品項或品牌，我立刻幫你找。",
        GUIDE_EXAMPLES,
      ].join("\n"),
      quickReplies: args.lastTopName
        ? ["確定，就訂第1名", "換一家", "我想喝紅茶"]
        : GUIDE_QUICK_REPLIES,
    };
  }

  // 天氣： answer with the real weather we already fetched, then guide.
  if (/天氣|下雨|會冷|會熱|幾度|溫度/.test(msg)) {
    return guide(
      args.weatherText
        ? `好，我剛查的：${args.weatherText}。`
        : "不好意思，我現在查不到即時天氣，不敢亂猜。",
      "• 天氣也會影響我推薦什麼（下雨我會優先找近一點、熱一點的），謝謝你問。",
    );
  }

  // 身分
  if (/你是誰|你叫什麼|你的名字|你是機器人|你是AI|你是 ai/i.test(msg)) {
    return guide(
      "我是 Predictive Food Agent，你的飲食助理，專門依時間、天氣、位置和你的限制幫你決定吃什麼、比價和建立訂餐請求。",
    );
  }

  // 跟食物無關的問題： honest scope, no made-up answers.
  if (
    /股票|比特幣|虛擬貨幣|功課|作業|考試|翻譯|寫程式|程式碼|政治|選舉|新聞|電影|影集|遊戲|打電動|唱歌|笑話|算命|星座|運勢|塔羅|結婚|男朋友|女朋友|幾歲|身高|體重|數學|英文怎麼說|歷史|地理|物理|化學|生物|法律|看病|買車|買房|機票|飯店|旅遊|景點|星期|幾號|幾點|日期/.test(
      msg,
    )
  ) {
    return guide(
      "不好意思，這題超出我的點餐範圍，我不敢亂答，怕給你錯誤資訊。",
      "• 我最擅長的是：依你的位置和預算找附近的店、比較 foodpanda 和 Uber Eats、記住你不要吃的東西。",
    );
  }

  // 注音文沒被糾正到： likely the input method was not switched.
  if (/[ㄅ-ㄩ]/.test(msg)) {
    return guide(
      "不好意思，你這句好像是注音文，我猜不出完整意思，不敢亂推薦。",
      "• 可以切換回中文輸入法再打一次，或直接按下面的選項，謝謝。",
    );
  }

  // 亂打： keyboard mash, repeated characters, digits/symbols only,
  // vowel-less latin strings.
  const compact = msg.replace(/\s+/g, "");
  const repeatedChar = /^(.)\1{3,}$/.test(compact);
  const symbolsOrDigitsOnly = /^[\d\p{P}\p{S}]+$/u.test(compact);
  const keyboardMash =
    /asdf|qwer|zxcv|1234|abcd|hjkl|uiop|fghj|erty|dfgh/i.test(compact) &&
    !/[一-鿿]/.test(compact);
  const latinNoVowel =
    /^[a-zA-Z]{4,}$/.test(compact) && !/[aeiouAEIOU]/.test(compact);
  if (repeatedChar || symbolsOrDigitsOnly || keyboardMash || latinNoVowel) {
    return guide(
      "不好意思，這句我看不懂，可能是打錯字或鍵盤沒切換，我不敢亂猜亂推薦。",
    );
  }

  // 短而無訊號的中文： honest 聽不懂 with examples, unless it reads like
  // ordinary conversation （心情/累/下班…), which the model may answer.
  const cjk = msg.replace(/[^一-鿿]/g, "");
  const conversational =
    /心情|累|忙|下班|上班|睡|痛|病|開心|難過|無聊|煩|壓力|放假|回家|出門|塞車|遲到|加班|考試|工作|朋友|家人|媽媽|爸爸|小孩|貓|狗/.test(
      msg,
    );
  if (cjk.length > 0 && cjk.length <= 6 && !conversational) {
    return guide(
      "不好意思，我聽不懂這句的意思，不敢亂推薦，怕答非所問。",
    );
  }
  if (cjk.length === 0 && compact.length >= 2) {
    return guide(
      "不好意思，這句我看不懂，不敢亂猜亂推薦。",
      "• 用中文打想吃的品項或品牌，我就懂了，謝謝。",
    );
  }
  return null;
}

async function loadNotifySettings(
  ctx: Ctx,
): Promise<z.infer<typeof notifySettingsSchema>> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.notifySettings)
    .where(eq(schema.notifySettings.id, 1));
  const row = rows[0];
  // Proactive asking is the core promise of this system, so it defaults ON
  // until the user explicitly turns it off in settings (which saves a row).
  // Defaulting it off meant it silently never asked — e.g. raining at home
  // in the afternoon and no prompt at all (user report 2026-12-17).
  const fallback = {
    enabled: true,
    meals: {
      breakfast: { enabled: true, time: "07:00" },
      lunch: { enabled: true, time: "11:30" },
      dinner: { enabled: true, time: "17:30" },
      lateNight: { enabled: true, time: "21:30" },
    },
    dndStart: null,
    dndEnd: null,
    checkIntervalMinutes: 30,
    dailyLimit: 3,
    cooldownMinutes: 120,
  };
  if (!row) return fallback;
  const meals = parseJson<Partial<typeof fallback.meals>>(row.meals, {});
  return {
    enabled: row.enabled === 1,
    meals: {
      breakfast: meals.breakfast ?? fallback.meals.breakfast,
      lunch: meals.lunch ?? fallback.meals.lunch,
      dinner: meals.dinner ?? fallback.meals.dinner,
      lateNight: meals.lateNight ?? fallback.meals.lateNight,
    },
    dndStart: row.dndStart,
    dndEnd: row.dndEnd,
    checkIntervalMinutes: row.checkIntervalMinutes ?? 30,
    dailyLimit: row.dailyLimit ?? 3,
    cooldownMinutes: row.cooldownMinutes ?? 120,
  };
}

// Prompt bookkeeping (daily cap / cooldown) lives beside the settings.
async function loadPromptState(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.notifySettings)
    .where(eq(schema.notifySettings.id, 1));
  const row = rows[0];
  return {
    lastPromptAt: row?.lastPromptAt ?? null,
    lastPromptKey: row?.lastPromptKey ?? null,
    promptDate: row?.promptDate ?? null,
    promptCount: row?.promptCount ?? 0,
  };
}

// Meal-period judgement uses the saved region timezone, not only the
// device clock: a travelling / mis-set device must not flip breakfast
// into late-night. Falls back to the client-sent hour/minute only when
// no region timezone is stored.
function zonedNow(
  prefs: Preferences,
  fallbackHour: number,
  fallbackMinute: number,
): { hour: number; minute: number; dateKey: string; timezoneUsed: string } {
  const tz = prefs.regionTz;
  if (tz) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date());
      const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
      return {
        hour: Number(get("hour")) % 24,
        minute: Number(get("minute")),
        dateKey: `${get("year")}-${get("month")}-${get("day")}`,
        timezoneUsed: tz,
      };
    } catch {
      // Invalid stored timezone: fall through to the device clock.
    }
  }
  const now = new Date();
  return {
    hour: fallbackHour,
    minute: fallbackMinute,
    dateKey: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    timezoneUsed: "裝置時區（尚未儲存地區時區）",
  };
}

type MealConfirmationStatus = "eaten" | "ordered" | "declined" | "snoozed";

async function loadMealConfirmation(
  ctx: Ctx,
  dateKey: string,
  period: MealPeriod,
) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.mealConfirmations)
    .where(
      and(
        eq(schema.mealConfirmations.dateKey, dateKey),
        eq(schema.mealConfirmations.period, period),
      ),
    );
  return rows[0] ?? null;
}

async function saveMealConfirmation(
  ctx: Ctx,
  args: {
    dateKey: string;
    period: MealPeriod;
    status: MealConfirmationStatus;
    source: string;
    snoozeMinutes?: number;
  },
) {
  const db = ctx.db<typeof schema>();
  const now = new Date();
  const values = {
    dateKey: args.dateKey,
    period: args.period,
    status: args.status,
    source: args.source,
    snoozeUntil:
      args.status === "snoozed"
        ? new Date(now.getTime() + (args.snoozeMinutes ?? 30) * 60_000)
        : null,
    confirmedAt: now,
    updatedAt: now,
  };
  const existing = await loadMealConfirmation(ctx, args.dateKey, args.period);
  if (existing) {
    await db
      .update(schema.mealConfirmations)
      .set(values)
      .where(eq(schema.mealConfirmations.id, existing.id));
  } else {
    await db
      .insert(schema.mealConfirmations)
      .values({ ...values, createdAt: now });
  }
  return loadMealConfirmation(ctx, args.dateKey, args.period);
}

function mealConfirmationOut(
  row: Awaited<ReturnType<typeof loadMealConfirmation>>,
) {
  if (!row) return null;
  return {
    status: row.status as MealConfirmationStatus,
    source: row.source,
    confirmedAt: row.confirmedAt.toISOString(),
    snoozeUntil: row.snoozeUntil?.toISOString() ?? null,
  };
}

function toDishOut(
  dish: Dish,
  prefs: Preferences | null = null,
  score: number | null = null,
  reasons: string[] = [],
): z.infer<typeof dishSchema> {
  const userAllergens = prefs?.allergens ?? [];
  const restriction = prefs
    ? dishRestriction(dish, prefs)
    : { hardHits: [], hardUnknown: [], allergenContains: [], allergenUnknown: [] };
  const allergenWarning = restriction.allergenUnknown;
  return {
    id: dish.id,
    name: dish.name,
    cuisine: dish.cuisine,
    category: dish.category,
    tags: dish.tags,
    searchKeyword: dish.searchKeyword,
    platformLinks: platformLinks(
      dish.searchKeyword,
      prefs?.regionLat ?? null,
      prefs?.regionLon ?? null,
    ),
    portionSize: dish.portionSize,
    allergens: dish.allergens,
    allergenUnknown: dish.allergenUnknown,
    allergenWarning,
    allergenSafeForUser:
      userAllergens.length > 0 &&
      allergenWarning.length === 0 &&
      restriction.allergenContains.length === 0,
    ingredients: dish.ingredients,
    ingredientsUnknown: dish.ingredientsUnknown,
    hardLimitHits: restriction.hardHits,
    hardLimitUnknown: restriction.hardUnknown,
    mealPeriods: dish.mealPeriods,
    spicy: dish.spicy,
    description: dish.description,
    score,
    reasons,
  };
}

async function loadCart(ctx: Ctx) {
  const prefs = await loadPreferences(ctx);
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.cartItems)
    .orderBy(asc(schema.cartItems.id));
  const items: z.infer<typeof cartItemSchema>[] = [];
  for (const row of rows) {
    const dish = dishById(row.dishId);
    if (!dish) continue;
    items.push({
      id: row.id,
      dish: toDishOut(dish, prefs),
      qty: row.qty,
      note: row.note,
    });
  }
  return {
    items,
    count: items.reduce((sum, i) => sum + i.qty, 0),
  };
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  confirmed: "待執行",
  to_platform: "執行中",
  submitted: "已在平台送出",
  preparing: "製作中",
  delivering: "外送中",
  delivered: "已送達",
  completed: "已完成",
  cancelled: "已取消",
};

/** Polite bullet notification for one order status change. */
function orderStatusMessage(o: {
  code: string;
  status: string;
  shopName: string | null;
  executionNote: string;
  platformOrderCode: string | null;
  itemsLabel: string;
  deliveryLabel?: string | null;
}): string {
  const what = `${o.shopName ? `${o.shopName}｜` : ""}${o.itemsLabel}`;
  const head: Record<string, string> = {
    confirmed: "不好意思，訂餐請求已建立，還沒真的下單、未扣款。",
    to_platform: "訂餐執行中，我正在平台處理，謝謝你稍等。",
    submitted: "已在平台送出訂單，謝謝你。",
    preparing: "店家製作中。",
    delivering: "外送中，餐點在路上了。",
    delivered: "餐點到了，請趁熱吃，謝謝你。",
    completed: "這餐已完成，謝謝你。",
    cancelled: "這筆訂餐請求已取消，沒有送出、未扣款。",
  };
  const lines = [
    head[o.status] ?? `訂單狀態：${ORDER_STATUS_LABELS[o.status] ?? o.status}`,
    `- 執行編號：${o.code}`,
    `- 餐點：${what}`,
    `- 目前狀態：${ORDER_STATUS_LABELS[o.status] ?? o.status}`,
  ];
  if (o.deliveryLabel) lines.push(`- 外送位置（依當次定位）：${o.deliveryLabel}`);
  if (o.platformOrderCode) lines.push(`- 平台訂單編號：${o.platformOrderCode}`);
  if (o.executionNote) lines.push(`- 目前卡在：${o.executionNote}`);
  if (o.status === "delivered")
    lines.push("- 吃完請告訴我好吃嗎？我會依你的回饋修正偏好。");
  return lines.join("\n");
}

/**
 * The one honest sentence every order surface repeats: pressing 確定
 * only creates a request — it is NOT ordered yet and NOT charged.
 * Execution waits for Muse's browser on the platform and needs the
 * platform login, the delivery location confirmed from that order's
 * locate （門牌/樓層）, and total + payment authorization; wherever it
 * is blocked, that blocker is stated. There is no fixed delivery
 * address to pre-set: every open and every order re-locates.
 */
const ORDER_NOT_PLACED_NOTE =
  "還沒真的下單、未扣款；待 Muse 用瀏覽器在平台執行，需平台登入、依當次定位確認外送位置（門牌/樓層）、確認總價與付款授權，卡住會明說卡在哪一步。";

/**
 * Delivery location for one order, resolved from the final-confirmation
 * locate (client re-locates when the sheet opens) or, for chat-confirmed
 * orders, the locate from when the system was opened. Manual address
 * entry is only the fallback when locating failed. Never a fixed,
 * pre-set address.
 */
function resolveDelivery(
  prefs: Preferences,
  args: {
    deliveryAddress?: string | null;
    deliveryDetail?: string;
    deliveryLat?: number | null;
    deliveryLon?: number | null;
  },
): {
  address: string | null;
  detail: string;
  lat: number | null;
  lon: number | null;
  label: string;
} {
  const manual = args.deliveryAddress?.trim() || null;
  const address = manual ?? prefs.currentAddress ?? null;
  const detail = args.deliveryDetail?.trim() ?? "";
  const lat = args.deliveryLat ?? (manual ? null : prefs.regionLat);
  const lon = args.deliveryLon ?? (manual ? null : prefs.regionLon);
  const label = address
    ? `${address}${detail ? `（${detail}）` : ""}`
    : "尚未定位（定位失敗時才需手動輸入）";
  return { address, detail, lat, lon, label };
}

const DELIVERY_REQUIRED_ERROR =
  "不好意思，外送位置還沒確認：外送是依你每次的定位，不用先設定固定地址。請在最後確認畫面重新定位，確認定位到的地址與門牌/樓層；定位失敗才手動輸入外送位置，謝謝。";

/**
 * Older order notes (written before the 2026-12-18 clarification) say
 * 「外送地址未設定／需設定地址」. Delivery follows each locate, so
 * translate that wording at display time instead of asking the user to
 * pre-set a fixed address.
 */
function modernizeDeliveryWording(text: string): string {
  return text
    .replaceAll("外送地址未設定", "外送位置待依當次定位確認")
    .replaceAll("設定地址後", "依當次定位確認外送位置（門牌/樓層）後")
    .replaceAll("需平台登入、外送地址、", "需平台登入、依當次定位確認外送位置（門牌/樓層）、")
    .replaceAll("需平台登入/外送地址/", "需平台登入/依當次定位確認外送位置（門牌/樓層）/");
}

function orderNextStep(o: { status: string; executionNote: string }): string {
  if (o.executionNote) return `卡在：${o.executionNote}（還沒送出、未扣款）`;
  const next: Record<string, string> = {
    confirmed: `下一步：${ORDER_NOT_PLACED_NOTE}`,
    to_platform:
      "下一步：Muse 正在平台執行（需平台登入、依當次定位的外送位置、確認總價與付款授權），送出後立刻通知你；送出前還沒下單成功、未扣款",
    submitted: "下一步：等店家接單製作",
    preparing: "下一步：製作完成後外送",
    delivering: "下一步：送達後通知你「餐點到了」",
    delivered: "下一步：吃完告訴我好吃嗎，我會修正偏好",
    completed: "已完成",
    cancelled: "已取消，不會再執行",
  };
  return next[o.status] ?? "";
}


/**
 * Merge duplicate active requests (same shop + item + customization +
 * qty, e.g. from double-pressing 確定 before the guard existed): keep
 * the earliest execution id, cancel the rest with a clear note so only
 * one ever executes. Returns the cancelled order ids.
 */
async function mergeDuplicateOrders(ctx: Ctx): Promise<number[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.orders)
    .orderBy(asc(schema.orders.id));
  const itemRows = await db.select().from(schema.orderItems);
  const labelOf = (orderId: number) =>
    itemRows
      .filter((i) => i.orderId === orderId)
      .map((i) => `${i.name}×${i.qty}`)
      .sort()
      .join("|");
  const seen = new Map<string, (typeof rows)[number]>();
  const merged: number[] = [];
  for (const o of rows) {
    if (o.status !== "confirmed" && o.status !== "to_platform") continue;
    const key = `${o.shopName ?? ""}|${o.customization}|${labelOf(o.id)}`;
    const keep = seen.get(key);
    if (!keep) {
      seen.set(key, o);
      continue;
    }
    await db
      .update(schema.orders)
      .set({
        status: "cancelled",
        statusUpdatedAt: new Date(),
        executionNote: `重複請求，已合併至執行編號 ${keep.code}，只執行一筆，不會重複訂`,
      })
      .where(eq(schema.orders.id, o.id));
    merged.push(o.id);
  }
  if (merged.length > 0) ctx.invalidateQueries();
  return merged;
}

async function loadOrders(ctx: Ctx) {
  const prefs = await loadPreferences(ctx);
  const db = ctx.db<typeof schema>();
  const orderRows = await db
    .select()
    .from(schema.orders)
    .orderBy(desc(schema.orders.id));
  const itemRows = await db.select().from(schema.orderItems);
  const byOrder = new Map<number, typeof itemRows>();
  for (const item of itemRows) {
    const list = byOrder.get(item.orderId) ?? [];
    list.push(item);
    byOrder.set(item.orderId, list);
  }
  return orderRows.map((o): z.infer<typeof orderSchema> => {
    const itemsLabel = (byOrder.get(o.id) ?? [])
      .map((i) => `${i.name} ×${i.qty}`)
      .join("、");
    return {
    id: o.id,
    code: o.code,
    status: o.status,
    channel: o.channel,
    channelLabel:
      CHANNEL_LABELS[o.channel as Channel] ?? o.channel,
    regionName: o.regionName,
    weatherDesc: o.weatherDesc,
    weatherTemp: o.weatherTemp,
    mealPeriod: o.mealPeriod,
    mealPeriodLabel:
      PERIOD_LABELS[o.mealPeriod as MealPeriod] ?? o.mealPeriod,
    note: modernizeDeliveryWording(o.note),
    shopName: o.shopName,
    shopUrl: o.shopUrl,
    deliveryAddress: o.deliveryAddress ?? null,
    deliveryDetail: o.deliveryDetail ?? "",
    deliveryLat: o.deliveryLat ?? null,
    deliveryLon: o.deliveryLon ?? null,
    customization: o.customization,
    paymentMethod: o.paymentMethod ?? null,
    estimatedTotalMin: o.estimatedTotalMin,
    estimatedTotalMax: o.estimatedTotalMax,
    autoOrderAvailable: false,
    autoOrderNote: `訂餐請求由 Muse 執行：正式 API 與付款核准前，狀態依序為待執行→執行中→已送出。${ORDER_NOT_PLACED_NOTE}`,
    satisfaction:
      o.satisfactionRating != null && o.satisfactionAt != null
        ? {
            rating: o.satisfactionRating,
            label: o.satisfactionLabel,
            portion: o.portionFeedback,
            price: o.priceFeedback,
            reorder: o.reorderIntent,
            reason: o.satisfactionReason,
            at: o.satisfactionAt.toISOString(),
          }
        : null,
    satisfactionPending:
      (o.status === "delivered" || o.status === "completed") &&
      o.satisfactionRating == null,
    statusUpdatedAt: o.statusUpdatedAt?.toISOString() ?? null,
    deliveredAt: o.deliveredAt?.toISOString() ?? null,
    pickupConfirmedAt: o.pickupConfirmedAt?.toISOString() ?? null,
    pickupReminderDue:
      o.status === "delivered" &&
      o.pickupConfirmedAt == null &&
      o.satisfactionAt == null &&
      o.deliveredAt != null &&
      Date.now() - o.deliveredAt.getTime() >= 10 * 60 * 1000 &&
      (o.pickupRemindedAt == null ||
        Date.now() - o.pickupRemindedAt.getTime() >= 15 * 60 * 1000),
    deliveredMinutesAgo:
      o.deliveredAt != null
        ? Math.max(0, Math.floor((Date.now() - o.deliveredAt.getTime()) / 60000))
        : null,
    executionNote: modernizeDeliveryWording(o.executionNote),
    platformOrderCode: o.platformOrderCode,
    notificationPending:
      o.status !== "confirmed" && o.notifiedStatus !== o.status,
    statusMessage: orderStatusMessage({
      code: o.code,
      status: o.status,
      shopName: o.shopName,
      executionNote: modernizeDeliveryWording(o.executionNote),
      platformOrderCode: o.platformOrderCode,
      itemsLabel,
      deliveryLabel: o.deliveryAddress
        ? `${o.deliveryAddress}${o.deliveryDetail ? `（${o.deliveryDetail}）` : ""}`
        : null,
    }),
    nextStep: orderNextStep({ ...o, executionNote: modernizeDeliveryWording(o.executionNote) }),
    createdAt: o.createdAt.toISOString(),
    items: (byOrder.get(o.id) ?? []).map((i) => {
      const dish = dishById(i.dishId);
      return {
        dishId: i.dishId,
        name: i.name,
        cuisine: i.cuisine,
        qty: i.qty,
        allergenWarning: dish
          ? dishRestriction(dish, prefs).allergenUnknown
          : [],
        containsUserAllergen: dish
          ? dishRestriction(dish, prefs).allergenContains
          : [],
        platformLinks: platformLinks(
          dish?.searchKeyword ?? i.name,
          prefs.regionLat,
          prefs.regionLon,
        ),
        hardLimitWarning: dish
          ? dishRestriction(dish, prefs).hardUnknown
          : [],
        containsHardLimit: dish ? dishRestriction(dish, prefs).hardHits : [],
      };
    }),
    };
  });
}

// ------------------------------------------------------------- weather

const WMO: Record<number, { desc: string; category: Weather["category"] }> = {
  0: { desc: "晴朗", category: "clear" },
  1: { desc: "大致晴朗", category: "clear" },
  2: { desc: "局部多雲", category: "cloudy" },
  3: { desc: "陰天", category: "cloudy" },
  45: { desc: "有霧", category: "fog" },
  48: { desc: "霧淞", category: "fog" },
  51: { desc: "毛毛雨", category: "rain" },
  53: { desc: "毛毛雨", category: "rain" },
  55: { desc: "毛毛雨", category: "rain" },
  56: { desc: "凍毛毛雨", category: "rain" },
  57: { desc: "凍毛毛雨", category: "rain" },
  61: { desc: "小雨", category: "rain" },
  63: { desc: "降雨", category: "rain" },
  65: { desc: "大雨", category: "rain" },
  66: { desc: "凍雨", category: "rain" },
  67: { desc: "凍雨", category: "rain" },
  71: { desc: "小雪", category: "snow" },
  73: { desc: "降雪", category: "snow" },
  75: { desc: "大雪", category: "snow" },
  77: { desc: "雪粒", category: "snow" },
  80: { desc: "陣雨", category: "rain" },
  81: { desc: "陣雨", category: "rain" },
  82: { desc: "強陣雨", category: "rain" },
  95: { desc: "雷雨", category: "thunder" },
  96: { desc: "雷雨夾冰雹", category: "thunder" },
  99: { desc: "雷雨夾冰雹", category: "thunder" },
};

async function fetchWeather(
  ctx: Ctx,
  prefs: Preferences,
  force: boolean,
): Promise<{ weather: Weather | null; error: string | null }> {
  if (prefs.regionLat == null || prefs.regionLon == null) {
    return { weather: null, error: "尚未選擇所在區域，選擇後即可顯示當地天氣。" };
  }
  const db = ctx.db<typeof schema>();
  const key = `${prefs.regionLat.toFixed(3)},${prefs.regionLon.toFixed(3)}`;
  const cached = await db
    .select()
    .from(schema.weatherCache)
    .where(eq(schema.weatherCache.regionKey, key))
    .orderBy(desc(schema.weatherCache.id));
  const latest = cached[0];
  // 10-minute freshness: rain starting must be noticed promptly (the old
  // 30-minute cache could hide it). Opening the system forces a refresh.
  const freshMs = 10 * 60 * 1000;
  if (!force && latest && Date.now() - latest.fetchedAt.getTime() < freshMs) {
    const w = parseJson<Weather | null>(latest.payload, null);
    if (w) return { weather: { ...w, stale: false }, error: null };
  }
  try {
    const tz = prefs.regionTz ?? "auto";
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${prefs.regionLat}` +
      `&longitude=${prefs.regionLon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&timezone=${encodeURIComponent(tz)}`;
    let res = await fetch(url);
    if (!res.ok) {
      await new Promise((r) => setTimeout(r, 700));
      res = await fetch(url);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      current?: {
        time?: string;
        temperature_2m?: number;
        relative_humidity_2m?: number;
        apparent_temperature?: number;
        precipitation?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
    };
    const cur = data.current;
    if (!cur || typeof cur.temperature_2m !== "number") {
      throw new Error("天氣服務未回傳目前氣溫");
    }
    const code = cur.weather_code ?? -1;
    const mapped = WMO[code] ?? { desc: "天氣狀況未知", category: "other" as const };
    const weather: Weather = {
      temp: cur.temperature_2m,
      feelsLike: cur.apparent_temperature ?? null,
      humidity: cur.relative_humidity_2m ?? null,
      precipitation: cur.precipitation ?? null,
      windKmh: cur.wind_speed_10m ?? null,
      code,
      description: mapped.desc,
      category: mapped.category,
      observedAt: cur.time ?? new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      stale: false,
      source: "Open-Meteo",
    };
    await db.insert(schema.weatherCache).values({
      regionKey: key,
      payload: JSON.stringify(weather),
    });
    return { weather, error: null };
  } catch (e) {
    // A concurrent call may have filled the cache while this one failed.
    const retryRows = await db
      .select()
      .from(schema.weatherCache)
      .where(eq(schema.weatherCache.regionKey, key))
      .orderBy(desc(schema.weatherCache.id));
    const freshest = retryRows[0] ?? latest;
    if (freshest) {
      const w = parseJson<Weather | null>(freshest.payload, null);
      if (w) {
        const stale = Date.now() - freshest.fetchedAt.getTime() >= freshMs;
        return {
          weather: { ...w, stale },
          error: stale ? "天氣更新失敗，顯示上次取得的資料。" : null,
        };
      }
    }
    if (latest) {
      const w = parseJson<Weather | null>(latest.payload, null);
      if (w) {
        return {
          weather: { ...w, stale: true },
          error: "天氣更新失敗，顯示上次取得的資料。",
        };
      }
    }
    return {
      weather: null,
      error: `天氣取得失敗：${e instanceof Error ? e.message : "未知錯誤"}`,
    };
  }
}

// ------------------------------------------------------------- scoring

interface ScoredDish {
  dish: Dish;
  score: number;
  reasons: string[];
}

async function scoreDishes(
  ctx: Ctx,
  prefs: Preferences,
  period: MealPeriod,
  weather: Weather | null,
  // Meal-period gate for dish types: breakfast time only ever predicts
  // breakfast items, lunch/dinner/late-night likewise. Disabled only
  // when the user explicitly browses a cuisine themselves.
  periodFilter = true,
): Promise<{
  scored: ScoredDish[];
  unknownDishes: Dish[];
  excluded: number;
  orderCount: number;
}> {
  const orders = await loadOrders(ctx);
  const active = orders.filter((o) => o.status !== "cancelled");
  const dishCounts = new Map<string, number>();
  const cuisineCounts = new Map<string, number>();
  if (prefs.useHistory) {
    for (const o of active) {
      for (const i of o.items) {
        dishCounts.set(i.dishId, (dishCounts.get(i.dishId) ?? 0) + i.qty);
        cuisineCounts.set(i.cuisine, (cuisineCounts.get(i.cuisine) ?? 0) + i.qty);
      }
    }
  }
  const learned = (await loadLearned(ctx)).filter(learnedActive);
  const dislikeWords = prefs.dislikes
    .split(/[,，、\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const vegetarian = /素/.test(prefs.dietary);
  const scored: ScoredDish[] = [];
  const unknownDishes: Dish[] = [];
  let excluded = 0;
  for (const dish of DISHES) {
    // Drinks are category-intent only: meal prediction never guesses a
    // drink as the meal, and a drink request never gets a meal shop.
    if (dish.category === "drink") continue;
    // Meal-period gate: a breakfast prediction only contains breakfast
    // items （蛋餅/吐司/飯糰/粥…), never hotpot or dinner dishes.
    if (periodFilter && !dish.mealPeriods.includes(period)) continue;
    const restriction = dishRestriction(dish, prefs);
    const meatHit =
      vegetarian &&
      dish.ingredients.some((i) =>
        ["牛肉", "豬肉", "鴨肉", "羊肉", "雞肉", "海鮮", "蝦", "鮭魚"].includes(i),
      );
    // Hard limits and allergens first: confirmed matches are excluded
    // outright; soft limits below can never bring them back.
    if (
      restriction.hardHits.length > 0 ||
      restriction.allergenContains.length > 0 ||
      meatHit
    ) {
      excluded += 1;
      continue;
    }
    // Unknown hard-limit ingredient: not recommended by default. It is
    // surfaced separately with a warning, never in the ranked list.
    if (restriction.hardUnknown.length > 0) {
      unknownDishes.push(dish);
      continue;
    }
    const dislikeHit = dislikeWords.some(
      (w) =>
        dish.name.includes(w) ||
        dish.cuisine.includes(w) ||
        dish.tags.some((t) => t.includes(w)) ||
        dish.ingredients.some((i) => i.includes(w)),
    );
    let score = 40;
    const reasons: string[] = [];
    if (dish.mealPeriods.includes(period)) {
      score += 20;
      reasons.push(`適合${PERIOD_LABELS[period]}時段`);
    } else {
      score -= 15;
    }
    if (prefs.cuisines.includes(dish.cuisine)) {
      score += 18;
      reasons.push(`你喜歡的${dish.cuisine}料理`);
    }
    // Soft limits only adjust the score; they never exclude a dish and
    // never override a hard limit.
    if (dislikeHit) score -= 25;
    for (const flavor of prefs.flavorPreferences) {
      if (flavor === "辣" && dish.spicy >= 2) {
        score += 12;
        reasons.push("符合你喜歡的辣味");
      } else if (flavor === "清淡" && dish.spicy === 0) {
        score += 10;
        reasons.push("清淡不辣，符合你的口味");
      } else if (flavor === "重口味" && dish.spicy >= 1) {
        score += 8;
        reasons.push("口味較重，符合你的偏好");
      } else if (
        flavor === "酸" &&
        /酸|檸檬|番茄/.test(`${dish.name}${dish.description}`)
      ) {
        score += 8;
        reasons.push("帶酸味，符合你的口味");
      } else if (flavor === "湯湯水水" && dish.tags.includes("湯麵")) {
        score += 10;
        reasons.push("湯湯水水，符合你的偏好");
      } else if (flavor === "清爽" && dish.tags.includes("清爽")) {
        score += 10;
        reasons.push("清爽，符合你的偏好");
      }
    }
    if (prefs.portion === "小份" && dish.portionSize === "small") {
      score += 10;
      reasons.push("份量較小，符合你的偏好");
    } else if (
      prefs.portion === "大份" &&
      (dish.portionSize === "large" || dish.tags.includes("飽足"))
    ) {
      score += 10;
      reasons.push("份量飽足，符合你的偏好");
    }
    // Learned soft preferences (record-based, evidence-weighted). They sit
    // below hard limits, which already excluded dishes above.
    for (const row of learned) {
      const w = Math.min(4, row.evidenceCount);
      if (row.kind === "portion" && row.value === "小份" && dish.portionSize === "small") {
        score += 4 * w;
        reasons.push("依學到的偏好：你通常吃比較少");
      } else if (
        row.kind === "portion" &&
        row.value === "大份" &&
        (dish.portionSize === "large" || dish.tags.includes("飽足"))
      ) {
        score += 4 * w;
        reasons.push("依學到的偏好：你通常吃比較多");
      } else if (row.kind === "flavor" && row.value === "清淡" && dish.spicy === 0) {
        score += 4 * w;
        reasons.push("依學到的偏好：清淡口味");
      } else if (row.kind === "flavor" && row.value === "辣" && dish.spicy >= 2) {
        score += 4 * w;
        reasons.push("依學到的偏好：喜歡辣味");
      } else if (row.kind === "cuisine_like" && dish.cuisine === row.value) {
        score += 5 * w;
        reasons.push(`依學到的偏好：你喜歡${row.value}料理`);
      } else if (row.kind === "cuisine_avoid" && dish.cuisine === row.value) {
        score -= 6 * w;
      } else if (
        row.kind === "dish_like" &&
        row.value.replace(/[（(].*$/, "").trim() === dish.name
      ) {
        score += 6 * w;
        reasons.push(`依學到的偏好：你吃完給了好評（${dish.name}）`);
      } else if (
        row.kind === "dish_avoid" &&
        row.value.replace(/[（(].*$/, "").trim() === dish.name
      ) {
        score -= 10 * w;
      } else if (row.kind === "budget") {
        // Budget is kept as a learned preference note for the platform
        // search; dish types have no price here to score against.
        continue;
      } else if (
        row.kind === "soft_dislike" &&
        (dish.name.includes(row.value) ||
          dish.ingredients.some((i) => i.includes(row.value)))
      ) {
        score -= 8 * w;
      } else if (row.kind === "context_cuisine") {
        const [context = "", cuisine = ""] = row.value.split("|");
        const rainyNow2 =
          weather != null &&
          (weather.category === "rain" ||
            weather.category === "thunder" ||
            (weather.precipitation ?? 0) > 0);
        const contextMatches =
          (context === "下雨天在家" && rainyNow2 && prefs.contextLabel === "在家") ||
          context === prefs.contextLabel;
        if (contextMatches && dish.cuisine === cuisine) {
          score += 5 * w;
          reasons.push(`依學到的偏好：${context}常點${cuisine}`);
        }
      }
    }
    if (weather && prefs.useWeather) {
      const rainy =
        weather.category === "rain" ||
        weather.category === "thunder" ||
        (weather.precipitation ?? 0) > 0;
      if (dish.weatherAffinity === "hot" && weather.temp >= 28) {
        score += 14;
        reasons.push(`天氣炎熱（${Math.round(weather.temp)}°C），清爽餐點更適合`);
      } else if (dish.weatherAffinity === "cold" && weather.temp <= 18) {
        score += 14;
        reasons.push(`天氣偏冷（${Math.round(weather.temp)}°C），熱食更暖胃`);
      } else if (dish.weatherAffinity === "rainy" && rainy) {
        score += 14;
        reasons.push(`外面${weather.description}，熱湯餐點很對味`);
      }
    }
    const dc = dishCounts.get(dish.id) ?? 0;
    if (dc > 0) {
      score += Math.min(15, dc * 5);
      reasons.push(`你之前點過 ${dc} 次`);
    }
    const cc = cuisineCounts.get(dish.cuisine) ?? 0;
    if (cc > 0 && dc === 0) {
      score += Math.min(10, cc * 2);
      reasons.push(`你常點${dish.cuisine}料理`);
    }
    const atHome = prefs.contextLabel === "在家";
    const rainyNow =
      weather != null &&
      (weather.category === "rain" ||
        weather.category === "thunder" ||
        (weather.precipitation ?? 0) > 0);
    if (atHome && dish.homeFriendly) {
      score += rainyNow ? 12 : 6;
      reasons.push(
        rainyNow
          ? "下雨天在家，這道適合在家慢慢吃"
          : "你在家，這道適合在家吃",
      );
    }
    if (dish.allergenUnknown.some((a) => prefs.allergens.includes(a))) {
      score -= 5; // unknown allergen: still shown, but ranked lower + warned
    }
    scored.push({ dish, score: Math.round(score), reasons: reasons.slice(0, 4) });
  }
  scored.sort((a, b) => b.score - a.score);
  return { scored, unknownDishes, excluded, orderCount: active.length };
}

function minutesOf(t: string): number {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
}

// ------------------------------------------------- nearby foodpanda shops
//
// Shop-first ranking (user decision): start from the real shops around
// the user's coordinates that foodpanda says can deliver now, distance
// first, then fit them against hard limits (absolute), soft limits,
// learned preferences, meal period and weather via the predicted dish
// types. A generic dish is never recommended without a concrete nearby
// shop behind it; when live shop data is unavailable the caller shows
// that honestly with the official nearby-shops entrance.

const SHOP_CACHE_MS = 5 * 60 * 1000;
const SHOP_STALE_MAX_MS = 60 * 60 * 1000;

async function loadNearbyShops(
  ctx: Ctx,
  prefs: Preferences,
  force: boolean,
): Promise<{ result: NearbyShopsResult | null; shopData: ShopData }> {
  const base: ShopData = {
    status: "no_location",
    fetchedAt: null,
    stale: false,
    error: null,
    source: "foodpanda 台灣即時店家資料",
    nearbyCount: null,
    officialNearbyUrl: officialNearbyUrl(prefs.regionLat, prefs.regionLon),
  };
  if (
    prefs.locationMode === "off" ||
    !prefs.useLocation ||
    prefs.regionLat == null ||
    prefs.regionLon == null
  ) {
    return {
      result: null,
      shopData: {
        ...base,
        error:
          "尚未取得你的位置，無法查詢附近的 foodpanda 店家。定位或手動選擇區域後，我會先看附近真的有開、距離近的店再推薦。",
      },
    };
  }
  const db = ctx.db<typeof schema>();
  const key = `fp-shops:${prefs.regionLat.toFixed(3)},${prefs.regionLon.toFixed(3)}`;
  const cachedRows = await db
    .select()
    .from(schema.weatherCache)
    .where(eq(schema.weatherCache.regionKey, key))
    .orderBy(desc(schema.weatherCache.id));
  const cachedRow = cachedRows[0];
  const cached = cachedRow
    ? parseJson<NearbyShopsResult | null>(cachedRow.payload, null)
    : null;
  const cacheAge = cachedRow
    ? Date.now() - cachedRow.fetchedAt.getTime()
    : Number.POSITIVE_INFINITY;
  if (!force && cached && cacheAge < SHOP_CACHE_MS) {
    return {
      result: cached,
      shopData: {
        ...base,
        status: "ok",
        fetchedAt: cached.fetchedAt,
        nearbyCount: cached.availableCount,
      },
    };
  }
  try {
    const result = await fetchNearbyShops(prefs.regionLat, prefs.regionLon);
    await db.insert(schema.weatherCache).values({
      regionKey: key,
      payload: JSON.stringify(result),
    });
    return {
      result,
      shopData: {
        ...base,
        status: "ok",
        fetchedAt: result.fetchedAt,
        nearbyCount: result.availableCount,
      },
    };
  } catch (e) {
    if (cached && cacheAge < SHOP_STALE_MAX_MS) {
      return {
        result: cached,
        shopData: {
          ...base,
          status: "ok",
          fetchedAt: cached.fetchedAt,
          stale: true,
          error: "即時店家更新失敗，顯示上次查詢的店家（查詢時間見卡片）。",
          nearbyCount: cached.availableCount,
        },
      };
    }
    return {
      result: null,
      shopData: {
        ...base,
        status: "unavailable",
        error: `目前無法取得 foodpanda 即時店家資料（${e instanceof Error ? e.message : "未知錯誤"}）。我不會用虛擬店家或估算距離填充；可以點官方附近店家入口查看，或稍後重新查詢。`,
      },
    };
  }
}

// Which shop cuisine/name keywords fit each predicted dish type. This is
// a cuisine-direction match only; the shop's real menu is on its page.
const DISH_SHOP_KEYWORDS: Record<string, string[]> = {
  "beef-noodle": ["牛肉麵"],
  "salmon-sushi": ["壽司", "生魚片", "刺身"],
  mala: ["麻辣燙", "麻辣"],
  "chicken-salad": ["沙拉", "健康餐"],
  burger: ["漢堡"],
  pasta: ["義大利麵", "義大利", "披薩"],
  "braised-pork-rice": ["滷肉飯", "便當"],
  bibimbap: ["拌飯", "韓式"],
  pho: ["河粉", "越南"],
  "egg-pancake": ["蔥抓餅", "豆漿", "早餐", "早午餐"],
  danbing: ["蛋餅", "豆漿", "早餐", "早午餐"],
  "toast-sandwich": ["吐司", "三明治", "早餐", "早午餐"],
  "rice-ball": ["飯糰", "早餐"],
  congee: ["粥", "早餐"],
  ramen: ["拉麵"],
  "pad-krapao": ["打拋", "泰式"],
  "black-tea": ["飲料", "茶飲"],
  "green-tea": ["飲料", "茶飲"],
  "milk-tea": ["飲料", "茶飲"],
  coffee: ["咖啡"],
  "soy-milk": ["豆漿", "早餐"],
};

const CUISINE_SHOP_KEYWORDS: Record<string, string[]> = {
  台式: ["台式", "小吃", "便當", "中式", "粥", "餃子", "滷味"],
  日式: ["日式", "拉麵", "壽司", "丼"],
  韓式: ["韓式", "韓國"],
  泰式: ["泰式", "泰國"],
  越式: ["越式", "越南"],
  川菜: ["川菜", "麻辣", "四川"],
  美式: ["美式", "漢堡", "炸雞", "披薩"],
  義式: ["義式", "義大利", "披薩"],
  健康輕食: ["健康", "輕食", "沙拉", "蔬食"],
  早餐: ["早餐", "早午餐", "蛋餅", "三明治", "吐司", "粥", "豆漿", "飯糰"],
  飲料: ["飲料", "咖啡", "茶飲", "果汁"],
};


// ------------------------------------------------------- category intent
//
// Category gate before everything else (user correction): "紅茶" means
// drink shops only — a hotpot shop is never an answer. The same gate
// applies to every explicit dish intent: first keep only shops whose
// platform cuisines (or, secondarily, shop name) match the requested
// category, then rank by distance + rating + CP value. Hard limits are
// still applied first inside rankShops and always win.

export interface CategoryIntent {
  id: string;
  /** Category label shown to the user, e.g. 飲料. For a specified
   *  brand this is the brand name; for an agreed substitute it is the
   *  same-category label. */
  label: string;
  /** The concrete item the user asked for, e.g. 紅茶. */
  item: string;
  dishId: string | null;
  cuisineKeywords: string[];
  nameKeywords: string[];
  /** Specified-brand intent: shop name must match one of these. */
  brandAliases?: string[];
  /** Agreed-substitute intent: the original brand this replaces. */
  substituteFor?: string;
  /** Substitute category id (fastfood/pizza/drink/…). */
  categoryId?: string;
}

interface IntentRule {
  id: string;
  label: string;
  cuisineKeywords: string[];
  nameKeywords: string[];
  items: Array<{ pattern: RegExp; item: string; dishId?: string }>;
}

const INTENT_RULES: IntentRule[] = [
  {
    id: "drink",
    label: "飲料",
    cuisineKeywords: ["飲料", "飲品", "冷飲", "咖啡", "茶飲", "果汁", "手搖"],
    nameKeywords: [
      "茶飲",
      "茶屋",
      "茶坊",
      "茶行",
      "茶舖",
      "紅茶",
      "奶茶",
      "冷飲",
      "飲料",
      "手搖",
      "果汁",
      "咖啡",
      "coffee",
      "tea",
    ],
    items: [
      // Composite drink names are ONE drink, longest first (user
      // correction 2026-12-18:「波霸紅茶拿鐵」was split into 紅茶＋
      // 咖啡套餐 — 問A答B). In a tea-shop name 拿鐵 means fresh-milk
      // tea （鮮奶茶）, not coffee, and 波霸/珍珠 is a topping in the
      // same cup. Only a standalone 拿鐵/咖啡 is a coffee item.
      { pattern: /波霸紅茶拿鐵/, item: "波霸紅茶拿鐵", dishId: "milk-tea" },
      { pattern: /珍珠紅茶拿鐵/, item: "珍珠紅茶拿鐵", dishId: "milk-tea" },
      { pattern: /波霸綠茶拿鐵/, item: "波霸綠茶拿鐵", dishId: "milk-tea" },
      { pattern: /珍珠綠茶拿鐵/, item: "珍珠綠茶拿鐵", dishId: "milk-tea" },
      { pattern: /紅茶拿鐵/, item: "紅茶拿鐵", dishId: "milk-tea" },
      { pattern: /綠茶拿鐵/, item: "綠茶拿鐵", dishId: "milk-tea" },
      { pattern: /烏龍茶拿鐵|烏龍拿鐵/, item: "烏龍拿鐵", dishId: "milk-tea" },
      { pattern: /波霸鮮奶茶/, item: "波霸鮮奶茶", dishId: "milk-tea" },
      { pattern: /珍珠鮮奶茶/, item: "珍珠鮮奶茶", dishId: "milk-tea" },
      { pattern: /鮮奶茶/, item: "鮮奶茶", dishId: "milk-tea" },
      { pattern: /波霸奶茶/, item: "波霸奶茶", dishId: "milk-tea" },
      { pattern: /珍珠奶茶|珍奶/, item: "珍珠奶茶", dishId: "milk-tea" },
      { pattern: /波霸紅茶/, item: "波霸紅茶", dishId: "milk-tea" },
      { pattern: /珍珠紅茶/, item: "珍珠紅茶", dishId: "milk-tea" },
      { pattern: /紅茶/, item: "紅茶", dishId: "black-tea" },
      { pattern: /綠茶/, item: "綠茶", dishId: "green-tea" },
      { pattern: /奶茶/, item: "奶茶", dishId: "milk-tea" },
      { pattern: /拿鐵咖啡/, item: "拿鐵咖啡", dishId: "coffee" },
      { pattern: /拿鐵/, item: "拿鐵", dishId: "coffee" },
      { pattern: /咖啡/, item: "咖啡", dishId: "coffee" },
      { pattern: /豆漿/, item: "豆漿", dishId: "soy-milk" },
      { pattern: /果汁/, item: "果汁" },
      // Thirst is a drink request too (user correction 2026-12-17:
      // 「我很渴」was not recognised — only 口渴 was — so it fell into
      // the late-night meal gate, which excludes drink shops, and the
      // reply wrongly claimed no drink shop nearby while four were
      // open within 0.8 km). 很渴/好渴/渴了/解渴 all mean: find a
      // drink shop first. 渴望 (craving food) is not thirst.
      { pattern: /檸檬茶|冬瓜茶|青茶|烏龍茶|烏龍|茶飲|手搖飲|手搖|飲料|冰沙|可樂|汽水|喝的|來一杯|喝一杯|來杯|一杯茶|口渴|很渴|好渴|超渴|渴了|渴死|解渴|渴(?!望)|想喝|喝啥|喝什麼|喝甚麼|thirsty/i, item: "飲料" },
    ],
  },
  {
    id: "hotpot",
    label: "火鍋",
    cuisineKeywords: ["火鍋"],
    nameKeywords: ["火鍋", "鍋物", "涮涮鍋"],
    items: [{ pattern: /火鍋|麻辣鍋|涮涮鍋|鍋物/, item: "火鍋" }],
  },
  {
    id: "ramen",
    label: "拉麵",
    cuisineKeywords: ["拉麵", "麵食"],
    nameKeywords: ["拉麵"],
    items: [{ pattern: /拉麵/, item: "拉麵", dishId: "ramen" }],
  },
  {
    id: "noodle",
    label: "麵食",
    cuisineKeywords: ["麵食"],
    nameKeywords: ["麵", "河粉"],
    items: [
      { pattern: /牛肉麵/, item: "牛肉麵", dishId: "beef-noodle" },
      { pattern: /河粉/, item: "河粉", dishId: "pho" },
      { pattern: /湯麵|乾麵|拌麵|麵條|吃麵|麵食/, item: "麵食" },
    ],
  },
  {
    id: "sushi",
    label: "壽司",
    cuisineKeywords: ["壽司", "日式"],
    nameKeywords: ["壽司", "生魚片"],
    items: [{ pattern: /壽司|生魚片|刺身/, item: "壽司", dishId: "salmon-sushi" }],
  },
  {
    id: "burger",
    label: "漢堡",
    cuisineKeywords: ["漢堡"],
    nameKeywords: ["漢堡", "burger"],
    items: [{ pattern: /漢堡/, item: "漢堡", dishId: "burger" }],
  },
  {
    id: "pizza",
    label: "披薩",
    cuisineKeywords: ["披薩"],
    nameKeywords: ["披薩", "pizza"],
    items: [{ pattern: /披薩|比薩/, item: "披薩" }],
  },
  {
    id: "fried",
    label: "炸雞",
    cuisineKeywords: ["炸雞", "鹹酥雞", "雞排"],
    nameKeywords: ["炸雞", "雞排", "鹹酥雞"],
    items: [{ pattern: /炸雞|雞排|鹹酥雞|鹽酥雞/, item: "炸雞" }],
  },
  {
    id: "bento",
    label: "便當",
    cuisineKeywords: ["便當"],
    nameKeywords: ["便當"],
    items: [{ pattern: /便當|滷肉飯/, item: "便當", dishId: "braised-pork-rice" }],
  },
  {
    id: "curry",
    label: "咖哩",
    cuisineKeywords: ["咖哩"],
    nameKeywords: ["咖哩", "curry"],
    items: [{ pattern: /咖哩|咖喱/, item: "咖哩" }],
  },
  {
    id: "breakfast",
    label: "早餐",
    cuisineKeywords: ["早餐", "三明治", "吐司", "粥"],
    nameKeywords: [
      "早餐",
      "早午餐",
      "蛋餅",
      "蔥抓餅",
      "豆漿",
      "飯糰",
      "吐司",
      "三明治",
      "粥",
      "燒餅",
    ],
    items: [
      { pattern: /蔥抓餅/, item: "蔥抓餅加蛋", dishId: "egg-pancake" },
      { pattern: /蛋餅/, item: "蛋餅", dishId: "danbing" },
      { pattern: /吐司|三明治/, item: "肉鬆蛋吐司", dishId: "toast-sandwich" },
      { pattern: /飯糰/, item: "飯糰", dishId: "rice-ball" },
      { pattern: /粥/, item: "熱粥", dishId: "congee" },
      { pattern: /早餐|早午餐/, item: "早餐" },
    ],
  },
  {
    id: "dessert",
    label: "甜點",
    cuisineKeywords: ["甜點", "蛋糕", "豆花"],
    nameKeywords: ["甜點", "蛋糕", "豆花", "冰淇淋"],
    items: [{ pattern: /甜點|蛋糕|冰淇淋|豆花|布丁/, item: "甜點" }],
  },
  {
    id: "salad",
    label: "健康輕食",
    cuisineKeywords: ["健康餐", "輕食", "沙拉"],
    nameKeywords: ["沙拉", "健康餐", "輕食"],
    items: [{ pattern: /沙拉|健康餐|輕食/, item: "健康輕食", dishId: "chicken-salad" }],
  },
  {
    id: "korean",
    label: "韓式",
    cuisineKeywords: ["韓式"],
    nameKeywords: ["韓式", "拌飯"],
    items: [{ pattern: /韓式|拌飯|石鍋/, item: "韓式料理", dishId: "bibimbap" }],
  },
  {
    id: "thai",
    label: "泰式",
    cuisineKeywords: ["泰式"],
    nameKeywords: ["泰式", "打拋"],
    items: [{ pattern: /泰式|打拋/, item: "泰式料理", dishId: "pad-krapao" }],
  },
  {
    id: "pasta",
    label: "義大利麵",
    cuisineKeywords: ["義大利麵", "義式"],
    nameKeywords: ["義大利麵", "義式"],
    items: [{ pattern: /義大利麵|義式/, item: "義大利麵", dishId: "pasta" }],
  },
];

function detectCategoryIntent(message: string): CategoryIntent | null {
  const msg = message.trim();
  for (const rule of INTENT_RULES) {
    for (const entry of rule.items) {
      const match = msg.match(entry.pattern);
      if (!match || match.index == null) continue;
      // Negated mention ("不要紅茶", "不想喝飲料") is not a request.
      const before = msg.slice(Math.max(0, match.index - 6), match.index);
      if (
        /不要|不想|不喝|不吃|別|沒要/.test(before) ||
        (before.endsWith("不") && !before.endsWith("要不"))
      ) {
        continue;
      }
      // A hard-limit statement is not an order ("絕對不要吃牛肉麵").
      if (/絕對|一定不要|完全不要/.test(msg)) return null;
      return {
        id: rule.id,
        label: rule.label,
        item: entry.item,
        dishId: entry.dishId ?? null,
        cuisineKeywords: rule.cuisineKeywords,
        nameKeywords: rule.nameKeywords,
      };
    }
  }
  return null;
}

/** Sweetness / ice / size the user stated in this message, if any. */
function detectDrinkCustomization(message: string): {
  sweetness: string | null;
  ice: string | null;
  size: string | null;
} {
  const sweetness =
    message.match(/無糖|微糖|半糖|少糖|全糖|正常甜/)?.[0] ?? null;
  const ice =
    message.match(/去冰|微冰|少冰|正常冰|多冰|熱的|做熱/)?.[0] ?? null;
  const size = message.match(/大杯|中杯|小杯/)?.[0] ?? null;
  return {
    sweetness: sweetness === "正常甜" ? "全糖" : sweetness,
    ice: ice === "熱的" || ice === "做熱" ? "熱" : ice,
    size,
  };
}

// ------------------------------------- specified brand / item intent
//
// Customer intent first (user correction, 2026-12-17): when the user
// names a brand （麥當勞） or a specific item, that is what we find —
// distance/rating/CP value only rank equivalent options. The brand is
// searched wide on foodpanda (480 shops; the nearest-96 list can miss
// a branch 0.74 km away), then via the Uber Eats official search
// entrance and the brand's official delivery page when verified.
// Never silently substitute an unrelated shop; a substitute needs the
// user's agreement, must be truly the same category, and is labelled
// as a substitute. Official delivery URLs below were verified via web
// search 2026-12-17 （麥當勞歡樂送 / 肯德基外送 / 必勝客線上訂餐）;
// brands without a verified official page get platform entrances only.

interface SubstituteCategory {
  label: string;
  cuisineKeywords: string[];
  nameKeywords: string[];
  /** Cuisines/names that disqualify a shop as this category (a noodle
   *  shop is never a fast-food substitute, whatever it also sells). */
  conflictCuisine: RegExp;
  conflictName: RegExp;
}

const SUBSTITUTE_CATEGORIES: Record<string, SubstituteCategory> = {
  fastfood: {
    label: "速食/漢堡/炸雞",
    cuisineKeywords: ["漢堡", "炸雞", "鹹酥雞", "雞排"],
    nameKeywords: ["漢堡", "炸雞", "雞排", "鹹酥雞", "burger", "速食"],
    conflictCuisine: /麵食|火鍋|便當|壽司|拉麵|義大利麵|披薩|粥|早餐|台式|小吃|滷味|咖哩|素食|韓式|日式|泰式|港式/,
    conflictName: /麵|撈麵|火鍋|便當|壽司|拉麵|披薩|蔥油|粥|滷味|咖哩|素食|熱狗/i,
  },
  pizza: {
    label: "披薩",
    cuisineKeywords: ["披薩"],
    nameKeywords: ["披薩", "比薩", "pizza"],
    conflictCuisine: /麵食|火鍋|便當|壽司|拉麵/,
    conflictName: /麵|火鍋|便當|壽司|拉麵/i,
  },
  drink: {
    label: "飲料/茶飲",
    cuisineKeywords: ["飲料"],
    nameKeywords: ["茶飲", "手搖", "飲料", "tea"],
    conflictCuisine: /火鍋|便當|麵食|漢堡|壽司|拉麵|披薩|早餐/,
    conflictName: /火鍋|便當|麵|漢堡|壽司|拉麵|披薩|早餐|宵夜/i,
  },
  coffee: {
    label: "咖啡",
    cuisineKeywords: ["咖啡"],
    nameKeywords: ["咖啡", "coffee", "cafe"],
    conflictCuisine: /火鍋|便當|麵食|漢堡|壽司|拉麵|披薩|早餐/,
    conflictName: /火鍋|便當|麵|漢堡|壽司|拉麵|披薩|早餐|宵夜/i,
  },
  hotpot: {
    label: "火鍋",
    cuisineKeywords: ["火鍋"],
    nameKeywords: ["火鍋", "鍋物", "涮涮鍋"],
    conflictCuisine: /飲料|甜點|早餐/,
    conflictName: /飲料|早餐/i,
  },
  sushi: {
    label: "壽司/日式",
    cuisineKeywords: ["壽司", "日式"],
    nameKeywords: ["壽司", "生魚片", "刺身"],
    conflictCuisine: /火鍋|便當|飲料|早餐/,
    conflictName: /火鍋|便當|早餐/i,
  },
  ramen: {
    label: "拉麵",
    cuisineKeywords: ["拉麵"],
    nameKeywords: ["拉麵"],
    conflictCuisine: /火鍋|便當|飲料|早餐|披薩/,
    conflictName: /火鍋|便當|早餐|披薩/i,
  },
  dumpling: {
    label: "餃子/鍋貼",
    cuisineKeywords: ["餃子"],
    nameKeywords: ["餃子", "水餃", "鍋貼", "蒸餃"],
    conflictCuisine: /火鍋|飲料|披薩|漢堡/,
    conflictName: /火鍋|披薩|漢堡/i,
  },
  breakfast: {
    label: "早餐",
    cuisineKeywords: ["早餐", "三明治", "吐司", "粥"],
    nameKeywords: ["早餐", "早午餐", "蛋餅", "豆漿", "飯糰", "吐司", "燒餅"],
    conflictCuisine: /火鍋|披薩|壽司|拉麵|炸雞|鹹酥雞/,
    conflictName: /火鍋|披薩|壽司|拉麵|宵夜/i,
  },
  taiwanese: {
    label: "台式小吃/湯包",
    cuisineKeywords: ["台式", "小吃", "餃子"],
    nameKeywords: ["小籠包", "湯包", "餃子", "小吃", "台式"],
    conflictCuisine: /火鍋|披薩|漢堡|飲料|壽司/,
    conflictName: /火鍋|披薩|漢堡|壽司/i,
  },
  japanese: {
    label: "日式丼飯",
    cuisineKeywords: ["日式", "丼飯"],
    nameKeywords: ["丼", "日式", "定食"],
    conflictCuisine: /火鍋|披薩|漢堡|飲料|早餐/,
    conflictName: /火鍋|披薩|漢堡|早餐/i,
  },
  curry: {
    label: "咖哩",
    cuisineKeywords: ["咖哩"],
    nameKeywords: ["咖哩", "curry"],
    conflictCuisine: /火鍋|披薩|飲料|早餐/,
    conflictName: /火鍋|披薩|早餐/i,
  },
  thai: {
    label: "泰式",
    cuisineKeywords: ["泰式"],
    nameKeywords: ["泰式", "打拋"],
    conflictCuisine: /火鍋|披薩|飲料|早餐/,
    conflictName: /火鍋|披薩|早餐/i,
  },
};

interface BrandRule {
  name: string;
  aliases: string[];
  categoryId: string;
  /** Concrete default item direction when the user names only the
   *  brand (filtered against hard limits before use; menu existence
   *  is confirmed on the shop page, never claimed). */
  itemHints: string[];
  official?: { label: string; url: string };
}

const BRAND_RULES: BrandRule[] = [
  { name: "麥當勞", aliases: ["麥當勞", "mcdonald", "麥記"], categoryId: "fastfood", itemHints: ["雞腿堡套餐", "炸雞套餐", "薯條套餐"], official: { label: "麥當勞歡樂送（官方外送）", url: "https://www.mcdonalds.com/tw/zh-tw/digital/mcdelivery.html" } },
  { name: "肯德基", aliases: ["肯德基", "kfc"], categoryId: "fastfood", itemHints: ["炸雞套餐", "雞腿堡套餐"], official: { label: "肯德基官方外送訂餐", url: "https://www.kfcclub.com.tw/news/deliveryService" } },
  { name: "摩斯漢堡", aliases: ["摩斯漢堡", "摩斯", "mos burger"], categoryId: "fastfood", itemHints: ["雞腿堡套餐", "海洋珍珠堡套餐"] },
  { name: "漢堡王", aliases: ["漢堡王", "burger king"], categoryId: "fastfood", itemHints: ["雞腿堡套餐", "薯條套餐"] },
  { name: "丹丹漢堡", aliases: ["丹丹漢堡", "丹丹"], categoryId: "fastfood", itemHints: ["雞腿堡套餐", "炸雞套餐"] },
  { name: "胖老爹", aliases: ["胖老爹"], categoryId: "fastfood", itemHints: ["炸雞套餐"] },
  { name: "頂呱呱", aliases: ["頂呱呱"], categoryId: "fastfood", itemHints: ["炸雞套餐"] },
  { name: "繼光香香雞", aliases: ["繼光香香雞", "香香雞"], categoryId: "fastfood", itemHints: ["香酥雞排", "炸雞套餐"] },
  { name: "派克雞排", aliases: ["派克雞排", "派克"], categoryId: "fastfood", itemHints: ["香酥雞排"] },
  { name: "拿坡里", aliases: ["拿坡里"], categoryId: "pizza", itemHints: ["個人披薩", "炸雞套餐"] },
  { name: "必勝客", aliases: ["必勝客", "pizza hut"], categoryId: "pizza", itemHints: ["個人披薩"], official: { label: "必勝客官方線上訂餐（外送/外帶）", url: "https://www.pizzahut.com.tw/" } },
  { name: "達美樂", aliases: ["達美樂", "domino"], categoryId: "pizza", itemHints: ["個人披薩"] },
  { name: "星巴克", aliases: ["星巴克", "starbucks"], categoryId: "coffee", itemHints: ["拿鐵", "美式咖啡"] },
  { name: "路易莎", aliases: ["路易莎", "louisa"], categoryId: "coffee", itemHints: ["拿鐵", "美式咖啡"] },
  { name: "85度C", aliases: ["85度c", "85度"], categoryId: "coffee", itemHints: ["拿鐵", "蛋糕"] },
  { name: "50嵐", aliases: ["50嵐", "五十嵐"], categoryId: "drink", itemHints: ["珍珠奶茶", "紅茶"] },
  { name: "清心福全", aliases: ["清心福全", "清心"], categoryId: "drink", itemHints: ["珍珠奶茶", "綠茶"] },
  { name: "可不可", aliases: ["可不可"], categoryId: "drink", itemHints: ["紅茶", "珍珠奶茶"] },
  { name: "迷客夏", aliases: ["迷客夏"], categoryId: "drink", itemHints: ["珍珠奶茶", "紅茶"] },
  { name: "茶湯會", aliases: ["茶湯會"], categoryId: "drink", itemHints: ["珍珠奶茶", "紅茶"] },
  { name: "大苑子", aliases: ["大苑子"], categoryId: "drink", itemHints: ["果汁", "紅茶"] },
  { name: "麻古茶坊", aliases: ["麻古茶坊", "麻古"], categoryId: "drink", itemHints: ["果汁", "紅茶"] },
  { name: "一沐日", aliases: ["一沐日"], categoryId: "drink", itemHints: ["紅茶", "珍珠奶茶"] },
  { name: "得正", aliases: ["得正"], categoryId: "drink", itemHints: ["烏龍茶", "紅茶"] },
  { name: "五桐號", aliases: ["五桐號"], categoryId: "drink", itemHints: ["紅茶", "珍珠奶茶"] },
  { name: "龜記", aliases: ["龜記"], categoryId: "drink", itemHints: ["紅茶", "珍珠奶茶"] },
  { name: "CoCo都可", aliases: ["coco都可", "coco"], categoryId: "drink", itemHints: ["珍珠奶茶", "紅茶"] },
  { name: "珍煮丹", aliases: ["珍煮丹"], categoryId: "drink", itemHints: ["珍珠奶茶"] },
  { name: "春水堂", aliases: ["春水堂"], categoryId: "drink", itemHints: ["珍珠奶茶"] },
  { name: "鼎泰豐", aliases: ["鼎泰豐"], categoryId: "taiwanese", itemHints: ["小籠包", "蝦仁蛋炒飯"] },
  { name: "添好運", aliases: ["添好運"], categoryId: "taiwanese", itemHints: ["酥皮焗叉燒包", "蝦餃"] },
  { name: "海底撈", aliases: ["海底撈"], categoryId: "hotpot", itemHints: ["番茄鍋（豬肉片）", "昆布鍋（雞肉片）"] },
  { name: "石二鍋", aliases: ["石二鍋"], categoryId: "hotpot", itemHints: ["昆布鍋（雞肉片）"] },
  { name: "錢都", aliases: ["錢都"], categoryId: "hotpot", itemHints: ["昆布鍋（雞肉片）"] },
  { name: "十二鍋", aliases: ["十二鍋"], categoryId: "hotpot", itemHints: ["昆布鍋（雞肉片）"] },
  { name: "築間", aliases: ["築間"], categoryId: "hotpot", itemHints: ["昆布鍋（雞肉片）"] },
  { name: "壽司郎", aliases: ["壽司郎"], categoryId: "sushi", itemHints: ["鮭魚壽司拼盤"] },
  { name: "藏壽司", aliases: ["藏壽司"], categoryId: "sushi", itemHints: ["鮭魚壽司拼盤"] },
  { name: "爭鮮", aliases: ["爭鮮"], categoryId: "sushi", itemHints: ["鮭魚壽司拼盤"] },
  { name: "吉野家", aliases: ["吉野家"], categoryId: "japanese", itemHints: ["雞肉丼飯", "豬肉丼飯"] },
  { name: "すき家", aliases: ["すき家", "sukiya", "食其家"], categoryId: "japanese", itemHints: ["雞肉丼飯", "豬肉丼飯"] },
  { name: "三商巧福", aliases: ["三商巧福"], categoryId: "taiwanese", itemHints: ["排骨飯套餐", "雞腿飯套餐"] },
  { name: "八方雲集", aliases: ["八方雲集"], categoryId: "dumpling", itemHints: ["高麗菜水餃（10顆）", "鍋貼（10顆）"] },
  { name: "四海遊龍", aliases: ["四海遊龍"], categoryId: "dumpling", itemHints: ["鍋貼（10顆）", "高麗菜水餃（10顆）"] },
  { name: "麥味登", aliases: ["麥味登"], categoryId: "breakfast", itemHints: ["原味蛋餅加豆漿", "肉鬆蛋吐司"] },
  { name: "拉亞漢堡", aliases: ["拉亞漢堡", "拉亞"], categoryId: "breakfast", itemHints: ["原味蛋餅加豆漿", "雞腿堡套餐"] },
  { name: "弘爺漢堡", aliases: ["弘爺漢堡", "弘爺"], categoryId: "breakfast", itemHints: ["原味蛋餅加豆漿", "肉鬆蛋吐司"] },
  { name: "美而美", aliases: ["美而美"], categoryId: "breakfast", itemHints: ["原味蛋餅加豆漿", "肉鬆蛋吐司"] },
  { name: "永和豆漿", aliases: ["永和豆漿"], categoryId: "breakfast", itemHints: ["冰豆漿", "原味蛋餅"] },
  { name: "一蘭拉麵", aliases: ["一蘭拉麵", "一蘭"], categoryId: "ramen", itemHints: ["豚骨拉麵"] },
  { name: "丸龜製麵", aliases: ["丸龜製麵", "丸龜"], categoryId: "ramen", itemHints: ["豚骨拉麵", "烏龍麵套餐"] },
  { name: "瓦城", aliases: ["瓦城"], categoryId: "thai", itemHints: ["泰式打拋豬飯"] },
];

function brandByName(name: string): BrandRule | null {
  return BRAND_RULES.find((b) => b.name === name) ?? null;
}

/** A brand the user explicitly named, plus the item if they named one
 *  （麥當勞的薯條）. Negated mentions are not requests. */
function detectBrandIntent(
  message: string,
): { brand: BrandRule; item: string | null } | null {
  const msg = message.trim();
  const lower = msg.toLowerCase();
  if (/絕對|一定不要|完全不要/.test(msg)) return null;
  let best: { brand: BrandRule; alias: string; index: number } | null = null;
  for (const brand of BRAND_RULES) {
    for (const alias of brand.aliases) {
      const index = lower.indexOf(alias.toLowerCase());
      if (index < 0) continue;
      if (!best || alias.length > best.alias.length) {
        best = { brand, alias, index };
      }
    }
  }
  if (!best) return null;
  const before = msg.slice(Math.max(0, best.index - 6), best.index);
  if (/不要|不想|不吃|別|沒要|除了/.test(before)) return null;
  const after = msg.slice(best.index + best.alias.length);
  if (/^\s*(以外|之外|不要)/.test(after)) return null;
  // Item named right after the brand: 麥當勞的薯條 / 麥當勞薯條 / 麥當勞套餐
  const itemMatch = after.match(
    /^(?:的|，|,|、|\s)*(?:想吃|要吃|吃|點|來一份|一份)?\s*([^\s，。！？、]{2,10})/,
  );
  let item: string | null = null;
  if (itemMatch?.[1]) {
    const raw = itemMatch[1]
      .replace(/(就好|好了|吧|啊|呀|喔|哦|嗎|呢|的|了)$/, "")
      .trim();
    if (
      raw.length >= 2 &&
      !/^(有開|有嗎|可以|好嗎|怎麼|為什麼|為甚麼|其他|別的|附近|外送|訂餐|菜單|價格|多少|營業|開了|還開|的東西|東西|餐點|食物|好吃的|其他品項|別的品項)$/.test(raw) &&
      !/有開|營業|多少錢|怎麼訂/.test(raw)
    ) {
      item = raw;
    }
  }
  return { brand: best.brand, item };
}

/** A specific item the user explicitly asked for that no category rule
 *  covers （想吃蔥油餅）. Generic wants （想吃東西/辣的）are not items. */
function detectExplicitItem(message: string): string | null {
  const msg = message.trim();
  const m = msg.match(
    /(?:想吃|想喝|我要吃|我要喝|來一份|來一碗|點一份|吃一份|就吃|就喝)\s*([^\s，。！？、]{2,10})/,
  );
  if (!m?.[1]) return null;
  const raw = m[1]
    .replace(/(就好|好了|吧|啊|呀|喔|哦|嗎|呢|的|了)$/, "")
    .replace(/預算.*$/, "")
    .trim();
  if (raw.length < 2) return null;
  if (
    /^(東西|好吃的|辣的|清淡|健康|熱的|涼的|飽的|飯|麵|餐|早餐|午餐|晚餐|宵夜|隨便|什麼|甚麼|一點|一些|清淡一點|健康一點|辣一點|便宜一點|附近的|這家|那家|一個|一份|的)$/.test(raw)
  ) {
    return null;
  }
  if (/一點|一些|隨便|推薦|附近|有什麼|有甚麼/.test(raw)) return null;
  return raw;
}

/** Strict same-category gate for an agreed substitute. */
function isSubstituteShop(
  shop: { name: string; cuisines: string[] },
  categoryId: string,
): boolean {
  const cat = SUBSTITUTE_CATEGORIES[categoryId];
  if (!cat) return false;
  if (categoryId === "drink" || categoryId === "coffee") {
    const cls = classifyDrinkShop(
      shop,
      categoryId === "coffee" ? "咖啡" : "紅茶",
    );
    return cls?.tier === "primary";
  }
  const cuisineMatch = shop.cuisines.some((c) =>
    cat.cuisineKeywords.some((kw) => c.includes(kw)),
  );
  const nameMatch = cat.nameKeywords.some((kw) =>
    shop.name.toLowerCase().includes(kw.toLowerCase()),
  );
  if (!cuisineMatch && !nameMatch) return false;
  // A conflicting primary identity disqualifies: a noodle shop that
  // also sells fried chicken is not a fast-food substitute.
  if (shop.cuisines.some((c) => cat.conflictCuisine.test(c))) return false;
  if (cat.conflictName.test(shop.name)) return false;
  return true;
}

// --------------------------------- compound asks, cheap ordering, deals
//
// User correction (2026-12-17):「我想要有薯條和雞塊的套餐，怎麼點便宜，
// 最近有哪些優惠」got no useful answer. The old flow only understood a
// single brand/category/item, so a compound ask （同時要薯條＋雞塊＋
// 套餐＋便宜＋優惠） fell through to the generic model with no deal data
// at all. Compound asks are now parsed deterministically — every
// sub-question is answered: the items together, the cheapest way to
// order them (set/add-on/share split), the estimated total vs the
// NT$200 budget, foodpanda vs Uber Eats vs official delivery, and
// current deals. Context carries over: just talking about 麥當勞 means
// the combo is answered at 麥當勞， never by jumping to another shop.
//
// Deals: only entries verified from a real source on DEAL_CHECKED_AT,
// each with its validity window, eligibility and source link. An entry
// stops being asserted after its expiry (or, when the source states no
// expiry, 14 days after checking) — after that the reply honestly says
// no current deal could be confirmed and gives the official entrances
// instead of inventing one. The live foodpanda has_discount flag on
// nearby shops is reported separately with its query time; its amount
// is unknown and never deducted from estimates.

const DEAL_CHECKED_AT = "2026-12-17";

interface DealEntry {
  id: string;
  channel: string;
  title: string;
  code: string | null;
  /** Last valid date (YYYY-MM-DD); null = source states no expiry. */
  validUntil: string | null;
  eligibility: string;
  tags: string[];
  sourceLabel: string;
  sourceUrl: string;
}

const DEAL_SNAPSHOT: DealEntry[] = [
  {
    id: "mcd-set-nuggets",
    channel: "麥當勞 APP",
    title: "買超值全餐送 6 塊麥克雞塊（套餐附薯條，一次同時有薯條和雞塊）",
    code: null,
    validUntil: "2026-12-20",
    eligibility: "APP 會員領券，每張券限用一次",
    tags: ["麥當勞", "雞塊", "薯條", "套餐", "速食"],
    sourceLabel: "NOWnews 2026-12-14 整理（TVBS、好康情報誌同日整理一致）",
    sourceUrl: "https://www.nownews.com/news/6900591",
  },
  {
    id: "mcd-fries-bogo",
    channel: "麥當勞 APP",
    title: "單點中薯買一送一",
    code: null,
    validUntil: "2026-12-20",
    eligibility: "APP 會員領券，每張券限用一次",
    tags: ["麥當勞", "薯條", "速食"],
    sourceLabel: "今周刊 2026-12-16",
    sourceUrl:
      "https://www.businesstoday.com.tw/article/category/183030/post/202612140006/",
  },
  {
    id: "mcd-mobile-nuggets",
    channel: "麥當勞手機點餐",
    title: "單筆消費滿 NT$200 送 4 塊麥克雞塊",
    code: null,
    validUntil: "2026-12-20",
    eligibility: "手機點餐限定；滿額門檻可能超過一餐預算，請留意",
    tags: ["麥當勞", "雞塊", "套餐", "速食"],
    sourceLabel: "今周刊 2026-12-16",
    sourceUrl:
      "https://www.businesstoday.com.tw/article/category/183030/post/202612140006/",
  },
  {
    id: "mcd-delivery-fries",
    channel: "麥當勞歡樂送",
    title: "歡樂送首購中薯買一送一",
    code: null,
    validUntil: "2026-12-26",
    eligibility: "歡樂送首購限定",
    tags: ["麥當勞", "薯條", "外送", "速食"],
    sourceLabel: "今周刊 2026-12-16",
    sourceUrl:
      "https://www.businesstoday.com.tw/article/category/183030/post/202612140006/",
  },
  {
    id: "mcd-1plus1",
    channel: "麥當勞餐廳",
    title: "1+1 星級點 NT$69（紅區選一＋白區飲料；紅區含雞塊、薯條等）",
    code: null,
    validUntil: null,
    eligibility: "官方頁面未標示期限，以餐廳/APP 公告為準",
    tags: ["麥當勞", "雞塊", "薯條", "便宜", "速食"],
    sourceLabel: "麥當勞官方「現正推出」頁，2026-12-17 查證",
    sourceUrl: "https://www.mcdonalds.com/tw/zh-tw/whats-hot.html",
  },
  {
    id: "fp-pickup-5off",
    channel: "foodpanda 外帶自取",
    title: "外帶自取滿 NT$100 享 5 折，最高折 NT$60",
    code: "pu2612",
    validUntil: "2026-12-31",
    eligibility: "指定店家、限用 1 次；自取省外送費",
    tags: ["foodpanda", "自取", "便宜"],
    sourceLabel: "foodpanda 優惠整理 2026-12-17 更新（TVBS 12 月整理一致）",
    sourceUrl: "https://kb56.tw/foodpanda-coupon/",
  },
  {
    id: "fp-pandapro",
    channel: "foodpanda 外送",
    title: "指定餐廳外送滿 NT$299 享 85 折，最高折 NT$45",
    code: "年末叫外送",
    validUntil: "2027-01-03",
    eligibility: "pandapro 會員、指定餐廳、線上付款；滿額門檻高於一餐預算",
    tags: ["foodpanda", "外送"],
    sourceLabel: "foodpanda 優惠整理 2026-12-17 更新",
    sourceUrl: "https://kb56.tw/foodpanda-coupon/",
  },
  {
    id: "fp-newuser",
    channel: "foodpanda 外送",
    title: "新戶首 2 筆滿 NT$199 享 4 折，單筆最高折 NT$200",
    code: "CALLING",
    validUntil: null,
    eligibility: "新戶限定、兌完為止",
    tags: ["foodpanda", "外送", "便宜"],
    sourceLabel: "TVBS 2026-12-03 整理，2026-12-17 查證仍列示",
    sourceUrl: "https://news.tvbs.com.tw/life/2543843",
  },
  {
    id: "ue-newuser",
    channel: "Uber Eats 外送",
    title: "新戶首 2 次訂餐滿 NT$150，每次現折 NT$75",
    code: "afftweats1226",
    validUntil: "2026-12-31",
    eligibility: "新戶限定",
    tags: ["Uber Eats", "外送", "便宜"],
    sourceLabel: "TVBS 2026-12-03 整理，2026-12-17 查證仍列示",
    sourceUrl: "https://news.tvbs.com.tw/life/2551426",
  },
  {
    id: "ue-wed-pickup",
    channel: "Uber Eats 外帶自取",
    title: "週三外帶自取滿 NT$149 享 5 折，最高折 NT$80（12/23 碼「週三好省」、12/30 碼「週三好搶」）",
    code: null,
    validUntil: "2026-12-30",
    eligibility: "限週三自取",
    tags: ["Uber Eats", "自取", "便宜"],
    sourceLabel: "TVBS 2026-12-03 整理，2026-12-17 查證仍列示",
    sourceUrl: "https://news.tvbs.com.tw/life/2551426",
  },
];

/** Deals still assertable on `dateKey`, most relevant first. Expired or
 *  stale entries are never presented as current. */
function activeDeals(
  dateKey: string,
  opts: {
    brandName: string | null;
    items: string[];
    fastfood: boolean;
    wantsSet?: boolean;
  },
): DealEntry[] {
  const staleLimit = (() => {
    const d = new Date(`${DEAL_CHECKED_AT}T00:00:00`);
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  })();
  const scored = DEAL_SNAPSHOT.filter((deal) => {
    const limit = deal.validUntil ?? staleLimit;
    return dateKey <= limit;
  }).map((deal) => {
    let score = 0;
    if (opts.brandName && deal.tags.includes(opts.brandName)) score += 10;
    for (const item of opts.items) {
      if (deal.tags.includes(item)) score += 4;
    }
    if (opts.fastfood && deal.tags.includes("速食")) score += 2;
    if (opts.wantsSet && deal.tags.includes("套餐")) score += 3;
    // A deal whose threshold already busts the meal budget ranks last.
    if (/滿 NT\$299|滿 NT\$200/.test(deal.title)) score -= 3;
    return { deal, score };
  });
  scored.sort((a, b) => b.score - a.score);
  // With a concrete brand/item context, only deals that actually touch
  // this meal are shown (user correction, 2026-12-17: replies were too
  // complex — list only the 1–2 directly relevant deals).
  const hasContext =
    opts.brandName != null || opts.items.length > 0 || opts.fastfood;
  return scored
    .filter((s) => !hasContext || s.score > 0)
    .map((s) => s.deal);
}

/** One short bullet per deal: what + expiry only. Eligibility/source
 *  live in the source links under the reply, not in a long sentence. */
function dealLine(deal: DealEntry): string {
  const shortTitle: Record<string, string> = {
    "mcd-set-nuggets": "麥當勞 APP 買超值全餐送 6 塊雞塊",
    "mcd-fries-bogo": "麥當勞 APP 中薯買一送一",
    "mcd-mobile-nuggets": "手機點餐滿 NT$200 送 4 塊雞塊（不建議湊門檻）",
    "mcd-delivery-fries": "歡樂送首購中薯買一送一",
    "mcd-1plus1": "麥當勞 1+1 星級點 NT$69",
    "fp-pickup-5off": "foodpanda 自取滿 NT$100 五折（最高折 NT$60）",
    "fp-pandapro": "foodpanda 指定餐廳滿 NT$299 八五折",
    "fp-newuser": "foodpanda 新戶首 2 筆滿 NT$199 四折",
    "ue-newuser": "Uber Eats 新戶滿 NT$150 折 NT$75",
    "ue-wed-pickup": "Uber Eats 週三自取滿 NT$149 五折",
  };
  const until = deal.validUntil
    ? `至 ${deal.validUntil.slice(5).replace("-", "/")}`
    : "期限以官方公告為準";
  return `• ${shortTitle[deal.id] ?? `${deal.channel} ${deal.title}`}${deal.code ? `（碼「${deal.code}」）` : ""}，${until}`;
}

/** Deal block for a reply: at most the 2 most relevant, one line each. */
function dealBlockLines(deals: DealEntry[]): string[] {
  if (deals.length === 0) {
    return [
      "優惠：",
      "• 不好意思，目前沒有能確認適用這餐的優惠，我不編造；下方有官方入口，謝謝。",
    ];
  }
  return [
    "優惠（只列相關的）：",
    ...deals.slice(0, 2).map(dealLine),
    "• 來源見下方連結，結帳前請確認有折。",
  ];
}

interface CompoundAsk {
  items: string[];
  wantsSet: boolean;
  cheapAsk: boolean;
  dealAsk: boolean;
  compareAsk: boolean;
  howAsk: boolean;
  noMain: boolean;
  pickupAsk: boolean;
  people: number | null;
  fastfood: boolean;
}

const KNOWN_ITEMS: Array<{
  name: string;
  pattern: RegExp;
  fastfood: boolean;
  drink?: boolean;
}> = [
  { name: "薯條", pattern: /薯條|中薯|大薯|小薯/, fastfood: true },
  { name: "雞塊", pattern: /雞塊|鷄塊/, fastfood: true },
  { name: "雞翅", pattern: /雞翅|香雞翅/, fastfood: true },
  { name: "薯餅", pattern: /薯餅/, fastfood: true },
  // Specific mains keep their own name:「再加一個麥香雞」must stay
  // 麥香雞 in the cart list, never collapse into a generic 漢堡.
  { name: "麥香雞", pattern: /麥香雞|麥香鷄/, fastfood: true },
  { name: "雞腿堡", pattern: /雞腿堡/, fastfood: true },
  { name: "漢堡", pattern: /漢堡/, fastfood: true },
  { name: "炸雞", pattern: /炸雞|麥脆雞|麥脆鷄|雞腿排/, fastfood: true },
  { name: "可樂", pattern: /可樂|雪碧|汽水/, fastfood: true },
  { name: "玉米湯", pattern: /玉米湯/, fastfood: true },
  { name: "蘋果派", pattern: /蘋果派/, fastfood: true },
  { name: "冰淇淋", pattern: /冰淇淋|冰炫風/, fastfood: true },
  { name: "披薩", pattern: /披薩|比薩/, fastfood: false },
  { name: "拉麵", pattern: /拉麵/, fastfood: false },
  { name: "壽司", pattern: /壽司/, fastfood: false },
  { name: "水餃", pattern: /水餃/, fastfood: false },
  { name: "鍋貼", pattern: /鍋貼/, fastfood: false },
  { name: "蛋餅", pattern: /蛋餅/, fastfood: false },
  // Composite drink names first, as ONE item (2026-12-18:「波霸紅茶
  // 拿鐵」must never parse as 紅茶＋咖啡 — the 拿鐵 in a tea-shop
  // drink name is fresh-milk tea, not coffee, and 波霸/珍珠 is a
  // topping in the same cup). Span claiming in the parsers below
  // stops the shorter names inside a composite from counting again;
  // two drinks the user really listed separately （紅茶和咖啡） still
  // parse as two items.
  { name: "波霸紅茶拿鐵", pattern: /波霸紅茶拿鐵/, fastfood: false, drink: true },
  { name: "珍珠紅茶拿鐵", pattern: /珍珠紅茶拿鐵/, fastfood: false, drink: true },
  { name: "波霸綠茶拿鐵", pattern: /波霸綠茶拿鐵/, fastfood: false, drink: true },
  { name: "珍珠綠茶拿鐵", pattern: /珍珠綠茶拿鐵/, fastfood: false, drink: true },
  { name: "紅茶拿鐵", pattern: /紅茶拿鐵/, fastfood: false, drink: true },
  { name: "綠茶拿鐵", pattern: /綠茶拿鐵/, fastfood: false, drink: true },
  { name: "烏龍拿鐵", pattern: /烏龍茶拿鐵|烏龍拿鐵/, fastfood: false, drink: true },
  { name: "波霸鮮奶茶", pattern: /波霸鮮奶茶/, fastfood: false, drink: true },
  { name: "珍珠鮮奶茶", pattern: /珍珠鮮奶茶/, fastfood: false, drink: true },
  { name: "鮮奶茶", pattern: /鮮奶茶/, fastfood: false, drink: true },
  { name: "波霸奶茶", pattern: /波霸奶茶/, fastfood: false, drink: true },
  { name: "珍珠奶茶", pattern: /珍珠奶茶|珍奶/, fastfood: false, drink: true },
  { name: "波霸紅茶", pattern: /波霸紅茶/, fastfood: false, drink: true },
  { name: "珍珠紅茶", pattern: /珍珠紅茶/, fastfood: false, drink: true },
  { name: "豆漿", pattern: /豆漿/, fastfood: false, drink: true },
  { name: "紅茶", pattern: /紅茶/, fastfood: false, drink: true },
  { name: "綠茶", pattern: /綠茶/, fastfood: false, drink: true },
  { name: "奶茶", pattern: /奶茶/, fastfood: false, drink: true },
  { name: "拿鐵咖啡", pattern: /拿鐵咖啡/, fastfood: false, drink: true },
  { name: "咖啡", pattern: /咖啡/, fastfood: false, drink: true },
  { name: "拿鐵", pattern: /拿鐵/, fastfood: false, drink: true },
  { name: "沙拉", pattern: /沙拉/, fastfood: false },
  { name: "蛋糕", pattern: /蛋糕/, fastfood: false },
  { name: "雞排", pattern: /雞排/, fastfood: true },
  { name: "滷肉飯", pattern: /滷肉飯|魯肉飯/, fastfood: false },
];

/** Is this cart/intent item name a drink (composite names included)? */
function isDrinkItemName(name: string): boolean {
  return (
    KNOWN_ITEMS.some((k) => k.drink && k.name === name) ||
    /紅茶|綠茶|奶茶|鮮奶茶|拿鐵|咖啡|豆漿|果汁|烏龍|波霸|珍珠/.test(name)
  );
}

/** Span claiming for item parsing: a composite name （波霸紅茶拿鐵）
 *  claims its whole span, so the shorter names inside it （紅茶/拿鐵）
 *  never count as extra items. Returns true when [start, end) overlaps
 *  an already-claimed span. */
function spanClaimed(
  claimed: Array<[number, number]>,
  start: number,
  end: number,
): boolean {
  return claimed.some(([s, e]) => start < e && s < end);
}

/** Parse a compound ask: several items at once, set/cheap/deal/compare
 *  sub-questions, party size, pickup vs delivery. Negated items
 *  （不要薯條） are not requests. */
function parseCompoundAsk(message: string): CompoundAsk {
  const msg = message.trim();
  const items: string[] = [];
  let fastfood = false;
  const claimed: Array<[number, number]> = [];
  for (const known of KNOWN_ITEMS) {
    const global = new RegExp(known.pattern.source, "g");
    for (const match of msg.matchAll(global)) {
      if (match.index == null) continue;
      if (spanClaimed(claimed, match.index, match.index + match[0].length)) {
        continue;
      }
      const before = msg.slice(Math.max(0, match.index - 5), match.index);
      if (/不要|不加|去掉|別加|不吃|沒要/.test(before)) continue;
      claimed.push([match.index, match.index + match[0].length]);
      if (!items.includes(known.name)) items.push(known.name);
      if (known.fastfood) fastfood = true;
    }
  }
  const peopleMatch = msg.match(/([2-9]|兩|二|三|四|五|六)\s*(?:個人|人份|人吃|人)/);
  const people = peopleMatch
    ? ({ 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }[
        peopleMatch[1] as string
      ] ?? Number(peopleMatch[1]))
    : /分享餐|雙人餐|兩人/.test(msg)
      ? 2
      : null;
  return {
    items,
    wantsSet: /套餐|超值全餐|分享餐|雙人餐|組合餐|全餐/.test(msg),
    cheapAsk: /便宜|省錢|划算|cp值|CP值|最省|怎麼點.*省/.test(msg),
    dealAsk:
      /優惠|折扣|促銷|買一送一|買1送1|優惠券|折扣碼|優惠碼|特價|好康|活動/.test(
        msg,
      ),
    compareAsk:
      /哪間便宜|哪間最便宜|哪家便宜|哪家最便宜|哪個便宜|哪邊便宜|哪間划算|哪家划算|最便宜|比較便宜|比較|比價|哪個划算|差多少/.test(
        msg,
      ),
    howAsk: /怎麼點|如何點|點法|怎麼買|怎麼訂|怎樣點/.test(msg),
    noMain: /不要主餐|只要.*(薯條|雞塊|點心)|不吃主餐|不要漢堡/.test(msg),
    pickupAsk: /自取|外帶|自己去拿/.test(msg),
    people: people != null && Number.isFinite(people) ? people : null,
    fastfood,
  };
}

// ------------------------------------- cart-style conversation state
//
// User correction (2026-12-17): after「薯條和雞塊的套餐」,「那再加一個
// 麥香雞呢，這樣有優惠的嗎」means KEEP the fries+nuggets set and add
// one 麥香雞 on top, then answer deals/total/budget for the whole
// combination. The old flow only read the new message's items, so the
// combo collapsed to just 麥香雞. Conversation now carries a cart:
//   加 / 再加 / 多一個 / 也想要 / 還要一個  -> append to the previous
//     combination, previous items retained;
//   換成 / 改成 (with a named old item)   -> replace that item only;
//   換成 / 改成 (no old item named)       -> replace the whole combo;
//   不要X了 / 拿掉X / 去掉X              -> remove X, keep the rest.
// Every add/remove/replace recomputes the full list, deal applicability
// for the whole combination, the estimated total incl. delivery fee and
// the NT$200 budget check, and the reply lists the complete cart.

interface CartItem {
  name: string;
  qty: number;
}

const QTY_WORDS: Record<string, number> = {
  一: 1,
  兩: 2,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
};

/** Quantity stated next to an item mention （一個麥香雞 / 麥香雞×2 /
 *  薯條兩份）; defaults to 1. */
function qtyNearMention(
  text: string,
  index: number,
  matchLength: number,
): number {
  const after = text.slice(index + matchLength, index + matchLength + 6);
  const afterMatch = after.match(
    /^\s*[×xX*]\s*(\d+)|^\s*([一兩二三四五六]|\d+)\s*(?:份|個|盒|杯)/,
  );
  if (afterMatch) {
    const raw = afterMatch[1] ?? afterMatch[2] ?? "1";
    return QTY_WORDS[raw] ?? (Number(raw) || 1);
  }
  const before = text.slice(Math.max(0, index - 6), index);
  const beforeMatch = before.match(
    /([一兩二三四五六]|\d+)\s*(?:份|個|盒|杯)?\s*(?:的)?$/,
  );
  if (beforeMatch?.[1]) {
    return QTY_WORDS[beforeMatch[1]] ?? (Number(beforeMatch[1]) || 1);
  }
  return 1;
}

/** Known items named in a text, with quantities, in mention order.
 *  Negated mentions （不要薯條） are excluded unless `negated` is set,
 *  in which case ONLY the negated ones are returned (removal targets). */
function parseCartItems(
  text: string,
  opts: { negated?: boolean } = {},
): CartItem[] {
  const found: Array<CartItem & { index: number }> = [];
  const claimed: Array<[number, number]> = [];
  for (const known of KNOWN_ITEMS) {
    const global = new RegExp(known.pattern.source, "g");
    for (const match of text.matchAll(global)) {
      if (match.index == null) continue;
      // Composite drink names claim their span first （波霸紅茶拿鐵 is
      // one cup; the 紅茶/拿鐵 inside it are not extra cart items).
      if (spanClaimed(claimed, match.index, match.index + match[0].length)) {
        continue;
      }
      const before = text.slice(Math.max(0, match.index - 6), match.index);
      const isNegated = /不要|不加|去掉|拿掉|移除|別加|不吃|沒要|少一份|少一個/.test(
        before,
      );
      if (isNegated !== (opts.negated === true)) continue;
      claimed.push([match.index, match.index + match[0].length]);
      found.push({
        name: known.name,
        qty: qtyNearMention(text, match.index, match[0].length),
        index: match.index,
      });
    }
  }
  found.sort((a, b) => a.index - b.index);
  const merged: CartItem[] = [];
  for (const item of found) {
    const existing = merged.find((m) => m.name === item.name);
    if (existing) existing.qty += item.qty;
    else merged.push({ name: item.name, qty: item.qty });
  }
  return merged;
}

interface CartOperation {
  kind: "add" | "replace" | "remove";
  /** Items being added (add) or substituted in (replace). */
  incoming: CartItem[];
  /** Item names being removed / replaced away. */
  outgoing: string[];
  /** True when 換成/改成 named no old item: the whole combo is replaced. */
  replaceWhole: boolean;
}

/** Detect an add/replace/remove instruction against the previous cart.
 *  Returns null for a fresh request (no cart verb, or no known item). */
function detectCartOperation(
  message: string,
  previous: CartItem[],
): CartOperation | null {
  const msg = message.trim();
  if (previous.length === 0) return null;
  const incoming = parseCartItems(msg);
  const negated = parseCartItems(msg, { negated: true }).map((i) => i.name);
  const previousNames = previous.map((i) => i.name);

  // 換成/改成： items named before the verb are replaced away; items
  // after it come in.「換一個/換一家」is a shop change, not a cart edit.
  const replaceMatch = msg.match(/(換成|改成|換掉|改吃)/);
  if (replaceMatch && replaceMatch.index != null && incoming.length > 0) {
    const beforeText = msg.slice(0, replaceMatch.index);
    const namedOld = parseCartItems(beforeText)
      .map((i) => i.name)
      .filter((n) => previousNames.includes(n));
    const afterItems = parseCartItems(
      msg.slice(replaceMatch.index + replaceMatch[0].length),
    );
    const newItems = afterItems.length > 0 ? afterItems : incoming;
    // 不要雞塊了，改麥香雞: the negated item is the one replaced away.
    const outgoing = [
      ...new Set([
        ...namedOld,
        ...negated.filter((n) => previousNames.includes(n)),
      ]),
    ];
    return {
      kind: "replace",
      incoming: newItems,
      outgoing,
      replaceWhole: outgoing.length === 0,
    };
  }

  // 不要X了 / 拿掉X / 去掉X / 少一份X: remove, keep everything else.
  // （不要主餐 is the no-main preference, not a cart removal.)
  const removeTargets = negated.filter((n) => previousNames.includes(n));
  if (
    removeTargets.length > 0 &&
    /不要|拿掉|去掉|移除|少一份|少一個/.test(msg) &&
    !/不要主餐/.test(msg) &&
    //「不要加薯條」only declines adding more; it does not remove the
    // fries already in the cart.
    !/不要加|別加|不加/.test(msg)
  ) {
    return {
      kind: "remove",
      incoming: [],
      outgoing: removeTargets,
      replaceWhole: false,
    };
  }

  // 加/再加/多一個/也想要/還要一個: append, previous items retained.
  // The verb must sit near a known item so「加辣/加蛋」customizations
  // and「加外送費多少」questions never trigger a cart add.
  const addVerb =
    /再加|另外加|多加|順便加|加點|加購|也想要|也想吃|也來一個|還要|多一個|多一份|再來一個|再來一份/.test(
      msg,
    ) ||
    KNOWN_ITEMS.some((known) => {
      const match = msg.match(known.pattern);
      if (!match || match.index == null) return false;
      const before = msg.slice(Math.max(0, match.index - 8), match.index);
      return /(?:^|[^不別])加\s*(?:一個|一份|一盒|一杯|[一兩二三四五六\d]\s*(?:份|個|盒|杯)?)?\s*$/.test(
        before,
      );
    });
  if (addVerb && incoming.length > 0) {
    return { kind: "add", incoming, outgoing: [], replaceWhole: false };
  }
  return null;
}

/** Apply a cart operation, returning the new full cart. */
function applyCartOperation(
  previous: CartItem[],
  op: CartOperation,
  message: string,
): CartItem[] {
  if (op.kind === "replace" && op.replaceWhole) return [...op.incoming];
  let cart = previous.map((i) => ({ ...i }));
  if (op.outgoing.length > 0) {
    const decrementOnly = /少一份|少一個/.test(message);
    cart = cart
      .map((item) => {
        if (!op.outgoing.includes(item.name)) return item;
        return decrementOnly && op.kind === "remove"
          ? { ...item, qty: item.qty - 1 }
          : { ...item, qty: 0 };
      })
      .filter((item) => item.qty > 0);
  }
  for (const item of op.incoming) {
    const existing = cart.find((c) => c.name === item.name);
    if (existing) existing.qty += item.qty;
    else cart.push({ ...item });
  }
  return cart;
}

/**「薯條×1、雞塊×1、麥香雞×1」— the complete cart for confirmation. */
function formatCartList(cart: CartItem[]): string {
  return cart.map((i) => `${i.name}×${i.qty}`).join("、");
}

/** Combo label carrying quantities so the next turn can rebuild the
 *  cart from the stored recommendation (薯條＋雞塊＋麥香雞套餐）. */
function formatCartLabel(
  cart: CartItem[],
  opts: { wantsSet: boolean; people: number | null },
): string {
  const base = cart
    .map((i) => (i.qty > 1 ? `${i.name}×${i.qty}` : i.name))
    .join("＋");
  if (opts.people != null && opts.people >= 2) return `${base}分享餐`;
  return opts.wantsSet ? `${base}套餐` : base;
}

/** How the verified deals apply to the WHOLE current combination —
 *  a deal follow-up is answered for the full cart, never just the
 *  newly added item. One short bullet; null when nothing specific. */
function dealApplicability(args: {
  cart: CartItem[];
  deals: DealEntry[];
  brandName: string | null;
}): string | null {
  const { cart, deals, brandName } = args;
  const names = cart.map((i) => i.name);
  const has = (id: string) => deals.some((d) => d.id === id);
  const main = names.find((n) =>
    ["麥香雞", "雞腿堡", "漢堡", "炸雞"].includes(n),
  );
  if (
    brandName === "麥當勞" &&
    has("mcd-set-nuggets") &&
    names.includes("薯條") &&
    names.includes("雞塊")
  ) {
    return main
      ? `• 優惠用法：領券點${main}超值全餐，附薯條，券送雞塊（至 12/20）。`
      : "• 優惠用法：領券點超值全餐，附薯條，券送雞塊（至 12/20）。";
  }
  const fries = cart.find((i) => i.name === "薯條");
  if (
    brandName === "麥當勞" &&
    has("mcd-fries-bogo") &&
    fries &&
    fries.qty >= 2
  ) {
    return `• 優惠用法：中薯買一送一用得上，第二份免費（至 12/20）。`;
  }
  return null;
}

/** Cheapest-ordering strategy for a combo, as ONE short bullet (plus a
 *  party-size line when relevant). Strategy only — concrete menu
 *  existence/prices are confirmed on the shop page, and any named
 *  coupon comes from the verified deal snapshot above. */
function comboAdvice(args: {
  compound: CompoundAsk;
  brandName: string | null;
  deals: DealEntry[];
  budgetCap: number;
}): string[] {
  const { compound, brandName, deals } = args;
  const lines: string[] = [];
  const has = (id: string) => deals.some((d) => d.id === id);
  const itemText = compound.items.join("＋") || "這餐";
  const main = compound.items.find((n) =>
    ["麥香雞", "雞腿堡", "漢堡", "炸雞"].includes(n),
  );
  const allDrinks =
    compound.items.length > 0 && compound.items.every(isDrinkItemName);
  if (allDrinks) {
    // A drink (or several drinks) is not a set meal: never advise a
    // 套餐/加購 split for it. Cheapest = lowest estimated total incl.
    // delivery fee; several cups share one delivery fee / minimum.
    lines.push(
      compound.items.length === 1
        ? "• 最省點法：就點這一杯，選含外送費預估總價最低的第1名；能自取再省一筆外送費。"
        : "• 最省點法：幾杯在同一家一起點，共用一筆外送費、一起湊低消，不要分開訂。",
    );
  } else if (compound.fastfood || brandName === "麥當勞") {
    if (compound.noMain) {
      lines.push(
        "• 最省點法：1+1 星級點 NT$69 選雞塊＋飲料，再加購薯條。",
      );
    } else if (
      has("mcd-set-nuggets") &&
      brandName === "麥當勞" &&
      compound.items.includes("雞塊")
    ) {
      lines.push(
        main
          ? `• 最省點法：領券點${main}超值全餐，附薯條，券送雞塊，不要分開單點。`
          : "• 最省點法：領券點超值全餐，附薯條，券送雞塊，不要分開單點。",
      );
    } else {
      lines.push(
        main
          ? `• 最省點法：${main}點套餐，其餘品項用加購補齊。`
          : "• 最省點法：點附薯條的套餐，再加購缺少的品項。",
      );
    }
  } else {
    lines.push(
      `• 最省點法：選同時含${itemText}的套餐，再用加購補齊，不要全部單點。`,
    );
  }
  if (compound.people != null && compound.people >= 2) {
    lines.push(
      `• ${compound.people} 個人：看分享餐再拆人均，通常比一人一份便宜。`,
    );
  }
  return lines;
}

// ------------------------------------------- meal-period & drink-shop gates
//
// User corrections (2026-12-16): breakfast time recommends breakfast
// shops/items only — never hotpot, dinner or late-night shops — and a
// drink request goes to real drink/tea/coffee shops, not a 宵夜/火鍋
// shop that merely also sells drinks. Platform cuisines are the primary
// evidence (verified live taxonomy: 早餐 / 三明治 / 吐司 / 粥 / 飲料 /
// 咖啡 / 水果/果汁…); the shop name is secondary （永和豆漿 is filed
// under 麵食/台式， a pizza shop can carry a 咖啡 cuisine).
// Leak fixed (2026-12-17): a breakfast shop filed under 三明治/吐司/飲料
// (no 早餐 cuisine) used to count as a primary drink shop, so 「我想喝
// 豆漿」showed two real drink shops plus an unlabelled breakfast shop
// whose card falsely claimed a drink/tea/coffee platform category.
// Breakfast identity （早餐/三明治/吐司/粥… cuisines or name) now makes
// a shop secondary for every drink item — 豆漿 included — so it is
// dropped whenever a primary drink shop nearby is open and only ever
// appears as a labelled fallback, with reasons quoting its actual
// platform categories. The one exception is a dedicated soy-milk shop
// (name主打豆漿， not filed/named as a breakfast shop), which stays
// primary for 豆漿 with its real categories stated.

const MEAL_CUISINE_RE =
  /火鍋|便當|麵食|漢堡|壽司|生魚片|燒烤|炸雞|鹹酥雞|咖哩|披薩|義大利麵|拉麵|丼飯|滷味|小吃|台式|中式|日式|韓式|泰式|越式|東南亞|港式|牛排|熱炒|炒飯|餃子|湯品|鹽水雞|鐵板燒|麵線|異國|素食|健康餐/;
const MEAL_NAME_RE =
  /火鍋|披薩|pizza|便當|拉麵|壽司|燒烤|炸雞|雞排|鹹酥雞|咖哩|滷味|宵夜|熱炒|牛排|丼|餃子|麵館|食堂|餐廳|小吃|鹽水雞|超商|便利商店/i;
const DRINK_NAME_RE =
  /茶飲|茶屋|茶坊|茶行|茶舖|茶鋪|茗品|茗茶|茶所|制茶|製茶|紅茶|奶茶|綠茶|青茶|烏龍|手搖|飲料|冷飲|咖啡|coffee|cafe|tea|果汁|鮮果|木瓜牛奶|綠豆沙|冰沙/i;
const DRINK_CUISINE_RE =
  /飲料|飲品|冷飲|咖啡|茶飲|茶類|手搖|果汁|冰沙|^茶$/;
const BREAKFAST_CUISINE_RE =
  /早餐|三明治|吐司|粥|蛋餅|飯糰|燒餅|油條|饅頭|包子|蔥抓餅/;
const BREAKFAST_NAME_RE =
  /早餐|早午餐|蛋餅|蔥抓餅|飯糰|吐司|三明治|燒餅|油條|饅頭|包子|粥/;

interface DrinkShopClass {
  tier: "primary" | "secondary";
  /** What the shop actually is, for honest reason/fallback copy. */
  kind: "drink" | "soy" | "breakfast" | "meal";
  drinkCuisines: string[];
  breakfastCuisines: string[];
  mealCuisines: string[];
}

/**
 * Is this shop a real drink/tea/coffee shop ("primary"), a breakfast or
 * meal shop that merely also sells drinks ("secondary" — labelled
 * fallback only when no primary shop nearby is open), or neither
 * (null)? Breakfast/meal identity always wins over a drink cuisine:
 * carrying a 飲料/咖啡 category does not make a breakfast shop a drink
 * shop.
 */
function classifyDrinkShop(
  shop: { name: string; cuisines: string[] },
  item: string,
): DrinkShopClass | null {
  const { name, cuisines } = shop;
  const drinkCuisines = cuisines.filter((c) => DRINK_CUISINE_RE.test(c));
  const breakfastCuisines = cuisines.filter((c) =>
    BREAKFAST_CUISINE_RE.test(c),
  );
  const mealCuisines = cuisines.filter((c) => MEAL_CUISINE_RE.test(c));
  const isBreakfastShop =
    breakfastCuisines.length > 0 || BREAKFAST_NAME_RE.test(name);
  const isMealShop = mealCuisines.length > 0 || MEAL_NAME_RE.test(name);
  const hasDrinkSignal = drinkCuisines.length > 0 || DRINK_NAME_RE.test(name);
  const nameSoy = /豆漿/.test(name);
  const base = { drinkCuisines, breakfastCuisines, mealCuisines };
  // Dedicated soy-milk shop （永和豆漿）: primary for 豆漿 only, and only
  // when it is not filed/named as a breakfast shop — a 豆漿早餐店 is a
  // breakfast shop and falls through to the fallback tier below.
  if (
    item === "豆漿" &&
    nameSoy &&
    !isBreakfastShop &&
    !/火鍋|披薩|便當|宵夜|燒烤|壽司|拉麵/.test(name)
  ) {
    return { tier: "primary", kind: "soy", ...base };
  }
  // Real drink/tea/coffee shop: a drink signal with no breakfast or
  // meal identity. No exceptions for breakfast cafés or juice shops
  // filed under 健康餐 — those are fallbacks like any other meal shop.
  if (hasDrinkSignal && !isBreakfastShop && !isMealShop) {
    return { tier: "primary", kind: "drink", ...base };
  }
  // Fallback tier: a breakfast shop plausibly sells 豆漿 even without a
  // drink category; for other drinks it needs an actual drink signal.
  if (isBreakfastShop && (hasDrinkSignal || item === "豆漿" || nameSoy)) {
    return { tier: "secondary", kind: "breakfast", ...base };
  }
  if (isMealShop && hasDrinkSignal) {
    return { tier: "secondary", kind: "meal", ...base };
  }
  return null;
}

/** Actual-category evidence phrase; never claims a category the shop
 *  does not carry on the platform. */
function drinkShopEvidence(
  shop: { name: string; cuisines: string[] },
  cls: DrinkShopClass,
): string {
  const all = shop.cuisines.join("、") || "未標示";
  switch (cls.kind) {
    case "drink":
      return cls.drinkCuisines.length > 0
        ? `平台分類含「${cls.drinkCuisines.join("、")}」`
        : `店名顯示主打茶飲/咖啡（平台分類：${all}）`;
    case "soy":
      return `店名顯示主打豆漿（平台分類：${all}）`;
    case "breakfast":
      return cls.breakfastCuisines.length > 0
        ? `平台分類含「${cls.breakfastCuisines.join("、")}」`
        : `店名顯示是早餐店（平台分類：${all}）`;
    case "meal":
      return cls.mealCuisines.length > 0
        ? `平台分類含「${cls.mealCuisines.join("、")}」`
        : `店名顯示主打正餐（平台分類：${all}）`;
  }
}

/** Card reason for a drink-intent shop, generated from its actual
 *  classification — a breakfast shop is called a breakfast shop. */
function drinkCategoryReason(
  shop: { name: string; cuisines: string[] },
  cls: DrinkShopClass,
  item: string,
): string {
  const evidence = drinkShopEvidence(shop, cls);
  switch (cls.kind) {
    case "drink":
      return `品類相符：${evidence}，是飲料/茶飲/咖啡店，不是附帶賣飲料的早餐、正餐或宵夜店`;
    case "soy":
      return `品類相符：${evidence}，是豆漿店，不是一般早餐店`;
    case "breakfast":
      return `退而求其次：附近飲料/茶飲/咖啡店都沒開，才改推這家——${evidence}，是早餐店，只是附帶賣${item}，要不要點由你決定`;
    case "meal":
      return `退而求其次：附近飲料/茶飲/咖啡店都沒開，才改推這家——${evidence}，${/超商|便利商店/.test(shop.name) ? "是超商" : "主打正餐"}，只是附帶賣${item}，要不要點由你決定`;
  }
}

/** Fallback banner for a secondary drink shop, naming what it is. */
function drinkFallbackNote(
  shop: { name: string; cuisines: string[] },
  cls: DrinkShopClass,
  item: string,
): string {
  const evidence = drinkShopEvidence(shop, cls);
  void evidence;
  return cls.kind === "breakfast"
    ? `附近飲料店都沒開，這家是早餐店、附帶賣${item}，請你決定。`
    : `附近飲料店都沒開，這家${/超商|便利商店/.test(shop.name) ? "是超商" : "主打正餐"}、附帶賣${item}，請你決定。`;
}

/**
 * Meal-period gate for system-initiated meal recommendations (explicit
 * user intents bypass it — asking for hotpot at breakfast is the user's
 * call). Breakfast is a strict whitelist; other periods exclude
 * drink/dessert-only shops and breakfast-only shops at lunch/dinner.
 */
function periodShopGate(
  shop: { name: string; cuisines: string[] },
  period: MealPeriod,
): { ok: boolean; reason: string } {
  const { name, cuisines } = shop;
  const hasCuisine = (re: RegExp) => cuisines.some((c) => re.test(c));
  const label = PERIOD_LABELS[period];
  if (period === "breakfast") {
    const breakfastCuisine = hasCuisine(/早餐|三明治|吐司|粥/);
    const breakfastName =
      /早餐|早午餐|蛋餅|蔥抓餅|豆漿|飯糰|吐司|三明治|燒餅|油條|饅頭|包子|粥/.test(
        name,
      );
    const cafeBreakfast =
      hasCuisine(/咖啡/) && hasCuisine(/輕食|三明治|吐司|麵包/);
    const bakeryOrLight =
      hasCuisine(/麵包|輕食/) && !hasCuisine(MEAL_CUISINE_RE);
    if (
      !breakfastCuisine &&
      !breakfastName &&
      !cafeBreakfast &&
      !bakeryOrLight
    ) {
      return { ok: false, reason: "" };
    }
    // Dinner/late-night-heavy cuisines disqualify unless the platform
    // itself files the shop as 早餐 (e.g. a 宵夜 shop with 三明治）.
    const heavy = hasCuisine(
      /火鍋|燒烤|牛排|熱炒|披薩|義大利麵|咖哩|丼飯|便當|滷味|鹹酥雞|炸雞|壽司|拉麵|餃子|炒飯/,
    );
    if (heavy && !hasCuisine(/早餐/)) return { ok: false, reason: "" };
    return {
      ok: true,
      reason: `餐別相符：早餐時段只推早餐類店家（平台分類${cuisines.join("、") || "未標示"}），不推火鍋/晚餐/宵夜店`,
    };
  }
  const drinkDessertOnly =
    cuisines.length > 0 &&
    cuisines.every((c) =>
      /飲料|咖啡|茶|甜點|蛋糕|豆花|冰|水果|果汁|手搖/.test(c),
    );
  if (drinkDessertOnly) return { ok: false, reason: "" };
  const breakfastOnly =
    hasCuisine(/早餐/) &&
    cuisines.every((c) =>
      /早餐|漢堡|三明治|吐司|麵食|飲料|咖啡|輕食/.test(c),
    );
  if (period === "dinner" && breakfastOnly) return { ok: false, reason: "" };
  if (period === "lunch" && breakfastOnly && !/早午餐/.test(name)) {
    return { ok: false, reason: "" };
  }
  return {
    ok: true,
    reason:
      period === "lateNight"
        ? "餐別相符：宵夜時段推宵夜類店家（小吃/滷味/粥/豆漿蛋餅等），不推飲料甜點店充數"
        : `餐別相符：${label}時段推${label}類店家，不推早餐店或飲料甜點店充數`,
  };
}

function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} 公尺` : `${km.toFixed(1)} 公里`;
}

// Typical single-item price ranges (NT$, regular size/portion) used ONLY
// as a labelled estimate assumption: the shop's real menu prices cannot
// be fetched (foodpanda menu pages are bot-protected, verified
// 2026-12-16), so no single price is ever invented. The estimate adds
// the platform-returned delivery fee / service fee / stated packaging
// fee, and the user can enter the real platform price to recalculate.
const DISH_PRICE_RANGES: Record<string, [number, number]> = {
  "black-tea": [30, 60],
  "green-tea": [30, 60],
  "milk-tea": [55, 95],
  coffee: [65, 145],
  "beef-noodle": [180, 320],
  "salmon-sushi": [220, 420],
  mala: [180, 350],
  "chicken-salad": [160, 280],
  burger: [180, 340],
  pasta: [220, 380],
  "braised-pork-rice": [90, 160],
  bibimbap: [200, 340],
  pho: [180, 300],
  "egg-pancake": [45, 90],
  danbing: [40, 85],
  "toast-sandwich": [55, 110],
  "rice-ball": [45, 95],
  congee: [60, 140],
  "soy-milk": [25, 55],
  ramen: [220, 380],
  "pad-krapao": [150, 260],
};
const INTENT_PRICE_RANGES: Record<string, [number, number]> = {
  飲料: [30, 95],
  火鍋: [250, 550],
  拉麵: [220, 380],
  麵食: [90, 220],
  壽司: [180, 420],
  漢堡: [150, 340],
  披薩: [250, 550],
  炸雞: [120, 300],
  便當: [100, 200],
  咖哩: [160, 300],
  早餐: [45, 130],
  甜點: [60, 180],
  健康輕食: [140, 280],
  韓式: [180, 340],
  泰式: [160, 320],
  義大利麵: [220, 380],
  速食: [110, 250],
  咖啡: [65, 160],
  餃子: [80, 200],
  小吃: [80, 220],
  丼飯: [150, 300],
  湯包: [120, 280],
  歐美: [150, 340],
};

function estimateItemPrice(args: {
  dishId: string | null;
  dishName: string | null;
  intentLabel: string | null;
  intentItem: string | null;
  cuisines: string[];
  priceTier: number | null;
}): { itemName: string; unitMin: number; unitMax: number; basis: string } {
  const isDrinkShop = args.cuisines.some((c) => /飲料|咖啡|茶/.test(c));
  const cuisineRange = Object.entries(INTENT_PRICE_RANGES).find(([label]) =>
    args.cuisines.some((c) => c.includes(label)),
  )?.[1];
  // Compound combo （薯條＋雞塊套餐）, cart-aware: the estimate is
  // recomputed from the FULL cart label every turn, so adding an item
  // （再加一個麥香雞）moves the total and the budget check with it.
  // A named main （麥香雞）becomes the set's main — fries come with the
  // set and nuggets via the verified coupon/add-on — so it is not
  // double-counted as an extra single; every other added item and
  // every extra quantity adds its labelled typical range. Ranges are
  // estimates, never menu prices.
  const ITEM_RANGES: Record<string, [number, number]> = {
    薯條: [35, 60],
    雞塊: [45, 75],
    麥香雞: [45, 70],
    雞腿堡: [65, 105],
    漢堡: [60, 110],
    炸雞: [60, 120],
    雞翅: [45, 80],
    薯餅: [30, 50],
    可樂: [25, 45],
    玉米湯: [30, 45],
    蘋果派: [30, 45],
    冰淇淋: [30, 60],
    雞排: [70, 110],
    // Drinks (composite names are one cup each, priced as milk tea —
    // never as 紅茶＋咖啡 two items).
    波霸紅茶拿鐵: [65, 105],
    珍珠紅茶拿鐵: [65, 105],
    波霸綠茶拿鐵: [65, 105],
    珍珠綠茶拿鐵: [65, 105],
    紅茶拿鐵: [55, 90],
    綠茶拿鐵: [55, 90],
    烏龍拿鐵: [55, 90],
    波霸鮮奶茶: [60, 100],
    珍珠鮮奶茶: [60, 100],
    鮮奶茶: [50, 85],
    波霸奶茶: [55, 95],
    珍珠奶茶: [55, 95],
    波霸紅茶: [45, 80],
    珍珠紅茶: [45, 80],
    紅茶: [30, 60],
    綠茶: [30, 60],
    奶茶: [40, 75],
    拿鐵咖啡: [65, 145],
    咖啡: [65, 145],
    拿鐵: [65, 145],
    豆漿: [25, 55],
  };
  const cartItems =
    args.intentItem && args.intentItem.includes("＋")
      ? parseCartItems(args.intentItem)
      : [];
  const comboRange: [number, number] | undefined = ((): [number, number] | undefined => {
    if (!args.intentItem) return undefined;
    if (/分享餐|雙人餐/.test(args.intentItem)) return [260, 430];
    if (cartItems.length < 2) {
      return /套餐|全餐/.test(args.intentItem) &&
        /薯條|雞塊/.test(args.intentItem)
        ? [120, 185]
        : /薯條/.test(args.intentItem) && /雞塊/.test(args.intentItem)
          ? [90, 155]
          : undefined;
    }
    const names = cartItems.map((i) => i.name);
    const isSet = /套餐|全餐/.test(args.intentItem);
    const rangeOf = (name: string): [number, number] =>
      ITEM_RANGES[name] ?? [50, 100];
    if (isSet && (names.includes("薯條") || names.includes("雞塊"))) {
      // Base set path: fries+nuggets via coupon/add-on; without
      // nuggets the set alone is cheaper and must not inherit the
      // nugget-inclusive range.
      let lo = names.includes("雞塊") ? 120 : 100;
      let hi = names.includes("雞塊") ? 185 : 155;
      let mainCounted = false;
      for (const item of cartItems) {
        const [rLo, rHi] = rangeOf(item.name);
        if (item.name === "薯條" || item.name === "雞塊") {
          // First portion is inside the set/coupon path; extras add up.
          lo += rLo * Math.max(0, item.qty - 1);
          hi += rHi * Math.max(0, item.qty - 1);
        } else if (
          ["麥香雞", "雞腿堡", "漢堡", "炸雞"].includes(item.name) &&
          !mainCounted
        ) {
          mainCounted = true;
          lo += rLo * Math.max(0, item.qty - 1);
          hi += rHi * Math.max(0, item.qty - 1);
        } else {
          lo += rLo * item.qty;
          hi += rHi * item.qty;
        }
      }
      return [lo, hi];
    }
    if (
      names.length === 2 &&
      names.includes("薯條") &&
      names.includes("雞塊") &&
      cartItems.every((i) => i.qty === 1)
    ) {
      return [90, 155];
    }
    let lo = 0;
    let hi = 0;
    for (const item of cartItems) {
      const [rLo, rHi] = rangeOf(item.name);
      lo += rLo * item.qty;
      hi += rHi * item.qty;
    }
    return [lo, hi];
  })();
  const range: [number, number] =
    comboRange ??
    (args.dishId ? DISH_PRICE_RANGES[args.dishId] : undefined) ??
    (args.intentLabel ? INTENT_PRICE_RANGES[args.intentLabel] : undefined) ??
    cuisineRange ??
    (isDrinkShop ? [30, 95] : [120, 280]);
  // Mild adjustment from the platform's own price tier for this shop.
  const tierFactor =
    args.priceTier == null
      ? 1
      : args.priceTier <= 1
        ? 0.92
        : args.priceTier === 2
          ? 1
          : args.priceTier === 3
            ? 1.08
            : 1.15;
  const round5 = (n: number) => Math.max(10, Math.round(n / 5) * 5);
  return {
    itemName:
      (args.intentItem && args.intentItem !== args.intentLabel
        ? args.intentItem
        : null) ??
      args.dishName ??
      (args.intentItem && args.intentItem !== args.intentLabel
        ? args.intentItem
        : null) ??
      "店家招牌餐點",
    unitMin: round5(range[0] * tierFactor),
    unitMax: round5(range[1] * tierFactor),
    basis:
      "品項價格無法即時取得（foodpanda 菜單頁有防護），以一般行情區間估算" +
      (args.priceTier != null
        ? `，並依平台回傳的店家價格等級（${args.priceTier}）微調`
        : "") +
      "；外送費、服務費、包材費為平台即時回傳。最終金額以 foodpanda 結帳頁為準。",
  };
}

/** Estimated total (qty 1, preselected customization) midpoint, for
 *  CP-value ranking. Mirrors the client estimate in lib.ts. */
function estimatedTotalMidpoint(
  shop: {
    deliveryFee: number | null;
    serviceFeePercent: number | null;
    packagingFee: number | null;
  },
  estimate: { unitMin: number; unitMax: number },
  isDrink: boolean,
  size: string,
  portion: string,
): number {
  let lo = estimate.unitMin;
  let hi = estimate.unitMax;
  if (isDrink && size === "大杯") {
    lo += 10;
    hi += 20;
  }
  if (!isDrink && portion === "大份") {
    lo += 30;
    hi += 60;
  }
  if (!isDrink && portion === "小份") {
    lo = Math.max(10, lo - 20);
    hi = Math.max(lo, hi - 10);
  }
  const service =
    shop.serviceFeePercent != null && shop.serviceFeePercent > 0
      ? ((lo + hi) / 2) * (shop.serviceFeePercent / 100)
      : 0;
  return (
    (lo + hi) / 2 +
    service +
    (shop.deliveryFee ?? 0) +
    (shop.packagingFee ?? 0)
  );
}

// A concrete suggested dish for a shop whose cuisine direction did not
// map to a catalog dish: name one specific dish (never just the cuisine
// category like「麵食」), filtered against hard limits / allergens in the
// dish name itself. It is a suggestion to confirm on the shop's menu
// page, not a claim about that menu.
const CONCRETE_ITEM_RULES: Array<{ match: RegExp; items: string[] }> = [
  { match: /酸辣粉/, items: ["重慶酸辣粉"] },
  { match: /蛋包飯/, items: ["肉絲蛋包飯", "雞肉蛋包飯"] },
  { match: /炒飯/, items: ["肉絲炒飯加蛋", "蝦仁炒飯", "肉絲炒飯"] },
  { match: /炒泡麵/, items: ["肉絲炒泡麵加蛋", "肉絲炒泡麵"] },
  { match: /炒麵/, items: ["肉絲炒麵加蛋", "肉絲炒麵"] },
  { match: /滷肉飯|魯肉飯/, items: ["滷肉飯套餐"] },
  { match: /雞肉飯/, items: ["雞肉飯套餐"] },
  { match: /水餃|餃子/, items: ["高麗菜水餃（10顆）", "韭菜水餃（10顆）"] },
  { match: /蛋餅/, items: ["原味蛋餅加豆漿", "玉米蛋餅"] },
  { match: /飯糰/, items: ["肉鬆飯糰加豆漿", "傳統飯糰"] },
  { match: /吐司|三明治/, items: ["肉鬆蛋吐司", "火腿蛋吐司"] },
  { match: /粥/, items: ["皮蛋瘦肉粥", "雞肉粥"] },
  { match: /豆漿/, items: ["冰豆漿", "熱豆漿"] },
  { match: /早餐|早午餐/, items: ["原味蛋餅加豆漿", "肉鬆蛋吐司"] },
  { match: /拉麵/, items: ["豚骨拉麵", "醬油拉麵"] },
  { match: /壽司|日式/, items: ["鮭魚壽司拼盤", "鮭魚丼飯"] },
  { match: /韓式/, items: ["韓式石鍋拌飯", "韓式泡菜鍋"] },
  { match: /泰式/, items: ["泰式打拋豬飯", "泰式綠咖哩雞飯"] },
  { match: /咖哩/, items: ["咖哩雞飯", "咖哩豬排飯"] },
  { match: /義大利麵|義式/, items: ["青醬雞肉義大利麵", "番茄海鮮義大利麵"] },
  { match: /披薩/, items: ["瑪格麗特披薩", "夏威夷披薩"] },
  { match: /漢堡/, items: ["雞腿堡套餐", "豬排堡套餐"] },
  { match: /炸雞/, items: ["炸雞腿排套餐", "香酥雞排"] },
  { match: /火鍋/, items: ["昆布鍋（雞肉片）", "番茄鍋（豬肉片）"] },
  { match: /沙拉|健康|輕食/, items: ["舒肥雞胸沙拉", "雞胸藜麥沙拉"] },
  { match: /便當/, items: ["烤雞腿便當", "排骨便當"] },
  { match: /滷味/, items: ["滷味拼盤（豆干、海帶、甜不辣）"] },
  { match: /燒烤|烤肉/, items: ["烤雞腿排飯", "烤豬排飯"] },
  { match: /咖啡/, items: ["拿鐵咖啡", "美式咖啡"] },
  { match: /飲料|茶/, items: ["紅茶", "綠茶"] },
  { match: /甜點|蛋糕/, items: ["巴斯克乳酪蛋糕", "提拉米蘇"] },
  { match: /麵食|麵/, items: ["陽春乾麵加滷蛋", "陽春乾麵", "肉燥乾麵"] },
  { match: /台式|中式|小吃/, items: ["滷肉飯套餐", "筒仔米糕", "雞肉飯套餐"] },
];

function concreteSuggestedItem(
  shopName: string,
  cuisines: string[],
  prefs: Preferences,
): string | null {
  const text = `${shopName} ${cuisines.join(" ")}`;
  for (const rule of CONCRETE_ITEM_RULES) {
    if (!rule.match.test(text)) continue;
    for (const item of rule.items) {
      const blocked =
        prefs.hardLimits.some((t) => hardTermInText(t, item)) ||
        prefs.allergens.some((t) => hardTermInText(t, item));
      if (!blocked) return item;
    }
  }
  return null;
}

async function rankShops(
  ctx: Ctx,
  prefs: Preferences,
  period: MealPeriod,
  weather: Weather | null,
  scored: ScoredDish[],
  result: NearbyShopsResult | null,
  limit: number,
  cuisineFilter: string | null = null,
  intent: CategoryIntent | null = null,
  customization: {
    sweetness: string | null;
    ice: string | null;
    size: string | null;
  } | null = null,
  options: {
    /** Shops the user just rejected — never re-recommend them. */
    excludeCodes?: string[];
    /** User said 便宜就好 / budget-tight: weight estimated total more. */
    cheapBoost?: boolean;
    /** User asked 哪間便宜： rank strictly by estimated total incl.
     *  delivery fee, cheapest first (ties fall back to budget /
     *  learned-avoid / score / distance), and the reply names the
     *  cheapest shop outright. */
    cheapestFirst?: boolean;
    /** Meal-period gate for system-initiated recommendations. Disabled
     *  only when the user explicitly browses a cuisine themselves. */
    periodGate?: boolean;
  } = {},
): Promise<ShopOut[]> {
  if (!result) return [];
  const learned = (await loadLearned(ctx)).filter(learnedActive);
  const dislikeWords = prefs.dislikes
    .split(/[,，、\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const rainy =
    weather != null &&
    (weather.category === "rain" ||
      weather.category === "thunder" ||
      (weather.precipitation ?? 0) > 0);

  // One-tap order defaults: learned drink preferences first, then what
  // the user just said, else a common recommendation (半糖少冰大杯) that
  // is labelled as such and editable in the confirmation sheet.
  const learnedValue = (kind: string) =>
    learned.find((r) => r.kind === kind)?.value ?? null;
  const sweetnessRow = learned.find((r) => r.kind === "drink_sweetness");
  const hasLearnedDrink =
    learnedValue("drink_sweetness") != null ||
    learnedValue("drink_ice") != null ||
    learnedValue("drink_size") != null;
  const orderDefaults = {
    sweetness:
      customization?.sweetness ?? learnedValue("drink_sweetness") ?? "半糖",
    ice: customization?.ice ?? learnedValue("drink_ice") ?? "少冰",
    size: customization?.size ?? learnedValue("drink_size") ?? "大杯",
    portion:
      prefs.portion ||
      (learnedValue("portion") === "小份"
        ? "小份"
        : learnedValue("portion") === "大份"
          ? "大份"
          : "一般"),
    spicy: prefs.flavorPreferences.includes("辣")
      ? "小辣"
      : prefs.flavorPreferences.includes("清淡")
        ? "不辣"
        : "不辣",
    source:
      customization?.sweetness || customization?.ice || customization?.size
        ? "依你這次說的，可修改"
        : sweetnessRow && /太甜/.test(sweetnessRow.source)
          ? `依學到的偏好：上次你說太甜，甜度改${sweetnessRow.value}，可修改`
          : hasLearnedDrink
            ? "依學到的偏好，可修改"
            : "常用推薦，可修改",
    paymentMethod: prefs.paymentMethod ?? null,
  };

  // Nearest branch only per chain name, pool is already distance-sorted.
  const seen = new Set<string>();
  const pool = result.shops.filter((shop) => {
    if (options.excludeCodes?.includes(shop.code)) return false;
    // Specified brand: keep several branches so distance/rating/CP can
    // rank them; other intents keep only the nearest branch per chain.
    if (intent?.id === "brand") return true;
    const baseName = shop.name.replace(/[（(].*$/, "").trim();
    if (seen.has(baseName)) return false;
    seen.add(baseName);
    return true;
  });

  let ranked: ShopOut[] = [];
  for (const shop of pool) {
    const text = `${shop.name} ${shop.cuisines.join(" ")}`;
    // Hard limits first: a shop whose name/cuisines centre on a hard-limit
    // food (e.g. a beef-noodle or duck shop) is never recommended.
    const hardHit = prefs.hardLimits.some(
      (term) =>
        hardTermInText(term, shop.name) ||
        shop.cuisines.some((c) => hardTermMatches(term, c)),
    );
    if (hardHit) continue;

    // Category gate: an explicit intent only ever sees shops of that
    // category. Platform cuisines are the primary evidence; the shop
    // name is secondary and never overrides a conflicting cuisine
    // (a hotpot shop is not a drink shop because its name has 茶 in it).
    let intentCuisineMatch = false;
    let drinkClass: DrinkShopClass | null = null;
    let periodReason: string | null = null;
    if (intent?.id === "brand") {
      // Specified brand: only that brand's branches, ever. Distance /
      // rating / CP value rank branches; no other shop substitutes.
      const aliases = intent.brandAliases ?? [intent.label];
      const nameHit = aliases.some((a) =>
        shop.name.toLowerCase().includes(a.toLowerCase()),
      );
      if (!nameHit) continue;
      intentCuisineMatch = true;
    } else if (intent?.id === "brand-substitute") {
      // Agreed substitute: truly the same category only, and never the
      // original brand dressed up as a substitute.
      const aliases = intent.brandAliases ?? [];
      if (
        aliases.some((a) =>
          shop.name.toLowerCase().includes(a.toLowerCase()),
        )
      ) {
        continue;
      }
      if (!isSubstituteShop(shop, intent.categoryId ?? "")) continue;
      intentCuisineMatch = true;
    } else if (intent?.id === "fastfood-combo") {
      // Compound fast-food combo （薯條＋雞塊套餐） with no specified
      // brand: truly fast-food/burger/fried-chicken shops only — a
      // noodle or hotpot shop that also sells fries is not an answer.
      if (!isSubstituteShop(shop, "fastfood")) continue;
      intentCuisineMatch = true;
    } else if (intent?.id === "drink") {
      // Drink intent: real drink/tea/coffee shops first. A breakfast or
      // meal shop that merely also sells drinks （早餐店/火鍋/披薩/宵夜
      // with a 咖啡 or 飲料 cuisine — 豆漿 included) is only a labelled
      // fallback, dropped entirely when any primary drink shop nearby
      // is open (filtered below), never an unlabelled extra card.
      drinkClass = classifyDrinkShop(shop, intent.item);
      if (!drinkClass) continue;
      intentCuisineMatch = drinkClass.tier === "primary";
    } else if (intent) {
      intentCuisineMatch = shop.cuisines.some((c) =>
        intent.cuisineKeywords.some((kw) => c.includes(kw)),
      );
      const nameMatch = intent.nameKeywords.some((kw) =>
        shop.name.toLowerCase().includes(kw.toLowerCase()),
      );
      const conflictingCuisine = shop.cuisines.some((c) =>
        /火鍋|便當|麵食|漢堡|壽司|燒烤|炸雞|咖哩|披薩|義大利麵|拉麵|丼飯/.test(c),
      );
      if (!intentCuisineMatch && !(nameMatch && !conflictingCuisine)) {
        continue;
      }
    } else if (options.periodGate !== false) {
      // Meal-period gate: breakfast time only breakfast shops, etc.
      const gate = periodShopGate(shop, period);
      if (!gate.ok) continue;
      periodReason = gate.reason;
    }

    // Best predicted dish type that fits this shop's cuisine direction.
    let matched: ScoredDish | null = null;
    let matchStrength = 0;
    let matchedKeyword = "";
    for (const sc of scored) {
      const dishKeywords = DISH_SHOP_KEYWORDS[sc.dish.id] ?? [];
      const cuisineKeywords = CUISINE_SHOP_KEYWORDS[sc.dish.cuisine] ?? [];
      let strength = 0;
      let keyword = "";
      for (const kw of dishKeywords) {
        if (text.includes(kw)) {
          strength = Math.max(strength, kw.length >= 3 ? 3 : 2);
          keyword = kw;
        }
      }
      if (strength === 0) {
        for (const kw of cuisineKeywords) {
          if (shop.cuisines.some((c) => c.includes(kw))) {
            strength = 1;
            keyword = kw;
            break;
          }
        }
      }
      if (strength === 0) continue;
      const value = strength * 10 + sc.score * 0.3;
      const bestValue = matchStrength * 10 + (matched?.score ?? 0) * 0.3;
      if (!matched || value > bestValue) {
        matched = sc;
        matchStrength = strength;
        matchedKeyword = keyword;
      }
    }

    if (intent?.dishId) {
      const intentDish = dishById(intent.dishId);
      if (intentDish && isRecommendable(intentDish, prefs)) {
        matched = { dish: intentDish, score: 80, reasons: [] };
        matchStrength = 3;
        matchedKeyword = intent.label;
      } else if (intentDish) {
        // Intent item itself hits a hard limit/allergen: no shop card
        // may present it as orderable.
        continue;
      }
    } else if (intent && matched && matched.dish.category === "drink") {
      matched = null;
      matchStrength = 0;
    }

    if (
      cuisineFilter != null &&
      matched?.dish.cuisine !== cuisineFilter &&
      !shop.cuisines.some((c) =>
        (CUISINE_SHOP_KEYWORDS[cuisineFilter] ?? [cuisineFilter]).some((kw) =>
          c.includes(kw),
        ),
      )
    ) {
      continue;
    }

    const reasons: string[] = [];
    let score = 0;

    // Total-price estimate (labelled range + platform fees) — shown on
    // the card and used in CP-value ranking below.
    const priceEstimate = estimateItemPrice({
      dishId: matched?.dish.id ?? null,
      dishName:
        matched?.dish.name ??
        concreteSuggestedItem(shop.name, shop.cuisines, prefs),
      intentLabel:
        (intent?.id === "brand" || intent?.id === "brand-substitute") &&
        intent.categoryId
          ? ({
              fastfood: "速食",
              pizza: "披薩",
              drink: "飲料",
              coffee: "咖啡",
              hotpot: "火鍋",
              sushi: "壽司",
              ramen: "拉麵",
              dumpling: "餃子",
              breakfast: "早餐",
              taiwanese: "小吃",
              japanese: "丼飯",
              curry: "咖哩",
              thai: "泰式",
            }[intent.categoryId] ?? intent.label)
          : (intent?.label ?? null),
      intentItem: intent?.item ?? null,
      cuisines: shop.cuisines,
      priceTier: shop.priceTier ?? null,
    });
    const isDrinkShop =
      intent?.id === "drink" ||
      matched?.dish.category === "drink" ||
      ((intent?.categoryId === "drink" || intent?.categoryId === "coffee") &&
        /紅茶|綠茶|奶茶|咖啡|拿鐵|豆漿|果汁|烏龍|茶/.test(intent.item));
    // Budget is judged on the full estimate range: only an upper bound
    // within the cap counts as within budget.
    const estRange = ((): [number, number] => {
      let lo = priceEstimate.unitMin;
      let hi = priceEstimate.unitMax;
      if (isDrinkShop && orderDefaults.size === "大杯") {
        lo += 10;
        hi += 20;
      }
      if (!isDrinkShop && orderDefaults.portion === "大份") {
        lo += 30;
        hi += 60;
      }
      if (!isDrinkShop && orderDefaults.portion === "小份") {
        lo = Math.max(10, lo - 20);
        hi = Math.max(lo, hi - 10);
      }
      const svc = (n: number) =>
        shop.serviceFeePercent != null && shop.serviceFeePercent > 0
          ? Math.round(n * (shop.serviceFeePercent / 100))
          : 0;
      const fees = (shop.deliveryFee ?? 0) + (shop.packagingFee ?? 0);
      return [lo + fees + svc(lo), hi + fees + svc(hi)];
    })();

    // Distance is the strongest single factor, by user instruction.
    const d = shop.distanceKm;
    if (d != null) {
      score += Math.max(0, 58 - d * 26);
      if (rainy) score += Math.max(0, 12 - d * 5);
      if (d > 3) score -= (d - 3) * 6;
      reasons.push(
        d <= 1.5
          ? `距離你約 ${formatKm(d)}，是附近較近的店`
          : `距離你約 ${formatKm(d)}`,
      );
    }
    reasons.push("foodpanda 即時資料顯示目前可外送");
    if (periodReason) reasons.unshift(periodReason);
    if (intent) {
      // Reason copy comes from the shop's actual classification: a
      // breakfast shop is named a breakfast shop (labelled fallback),
      // never dressed up as a drink/tea/coffee platform category.
      reasons.unshift(
        intent.id === "brand"
          ? `你指定的品牌：這是${intent.label}分店，以你想吃的為主；距離、評分、CP值只用來在同品牌分店之間排序，不會拿別家店替代`
          : intent.id === "brand-substitute"
            ? `替代方案（你已同意）：這不是${intent.substituteFor ?? "原品牌"}，是同品類的${intent.label}店（平台分類：${shop.cuisines.join("、") || "未標示"}）`
            : drinkClass
              ? drinkCategoryReason(shop, drinkClass, intent.item)
          : intentCuisineMatch
            ? `品類相符：平台分類含「${shop.cuisines.filter((c) => intent.cuisineKeywords.some((kw) => c.includes(kw))).join("、")}」，是${intent.label}店`
              : `品類相符：店名顯示主打${intent.label}（平台分類：${shop.cuisines.join("、") || "未標示"}）`,
      );
      if (drinkClass?.tier === "secondary") score -= 25;
      if (drinkClass?.kind === "soy") score += 14;
      // CP value from platform-returned figures only (delivery fee /
      // minimum order); the item price itself is never invented.
      const cpParts: string[] = [];
      if (shop.deliveryFee != null) {
        if (shop.deliveryFee <= 29) score += 10;
        else if (shop.deliveryFee <= 39) score += 5;
        else if (shop.deliveryFee >= 49) score -= 8;
        cpParts.push(`外送費 NT$${Math.round(shop.deliveryFee)} 起`);
      }
      if (shop.minOrderAmount != null) {
        if (shop.minOrderAmount <= 79) score += 8;
        else if (shop.minOrderAmount <= 99) score += 4;
        else if (shop.minOrderAmount >= 149) score -= 8;
        cpParts.push(`低消 NT$${Math.round(shop.minOrderAmount)}`);
      }
      if (cpParts.length > 0) {
        reasons.push(
          `CP值：${cpParts.join("、")}（平台即時回傳），含外送費預估總價約 NT$${estRange[0]}–${estRange[1]}（品項以行情區間估算）`,
        );
      }
      if (shop.rating != null) {
        score += Math.max(-10, Math.min(16, (shop.rating - 4.2) * 20));
        if ((shop.reviewNumber ?? 0) >= 1000) score += 4;
        else if ((shop.reviewNumber ?? 0) >= 100) score += 2;
        reasons.push(
          `評分 ${shop.rating.toFixed(1)}${shop.reviewNumber != null ? `（${shop.reviewNumber} 則評價）` : ""}`,
        );
      }
    }

    if (matched) {
      score += matched.score * 0.12 + matchStrength * 2;
      reasons.push(
        intent
          ? drinkClass
            ? drinkClass.kind === "breakfast"
              ? `這家是早餐店、只是附帶賣飲料；是否販售「${intent.item}」需在店家頁菜單確認`
              : drinkClass.kind === "meal"
                ? `這家主打正餐、只是附帶賣飲料；是否販售「${intent.item}」需在店家頁菜單確認`
                : `${drinkShopEvidence(shop, drinkClass)}；是否販售「${intent.item}」需在店家頁菜單確認`
            : intent.id === "brand"
              ? `這是你要的${intent.label}；「${intent.item}」是否販售與實際價格在確認訂購前以店家菜單為準`
              : intent.id === "brand-substitute"
                ? `同品類替代：是否販售「${intent.item}」需在店家頁菜單確認，這不是${intent.substituteFor ?? "原品牌"}`
                : intentCuisineMatch
                  ? `平台分類含「${shop.cuisines.filter((c) => intent.cuisineKeywords.some((kw) => c.includes(kw))).join("、")}」；是否販售「${intent.item}」需在店家頁菜單確認`
              : `店名顯示主打${intent.label}（平台分類：${shop.cuisines.join("、") || "未標示"}）；是否販售「${intent.item}」需在店家頁菜單確認`
          : matchStrength >= 2
            ? `主打${matchedKeyword || matched.dish.cuisine}，符合預測你想吃的「${matched.dish.name}」方向`
            : `主打${shop.cuisines.join("、")}，屬於你可能想吃的${matched.dish.cuisine}方向`,
      );
      if (matched.dish.mealPeriods.includes(period)) {
        reasons.push(`適合${PERIOD_LABELS[period]}時段`);
      }
    } else if (
      shop.cuisines.some((c) =>
        /台式|中式|火鍋|便當|小吃|麵食|粥|餃子|滷味|日式|韓式|泰式|美式|義式|燒烤|炸雞|咖哩/.test(
          c,
        ),
      )
    ) {
      // A nearby proper-meal shop still ranks on distance even when no
      // predicted dish type maps cleanly onto its cuisine.
      score += 10;
      reasons.push(
        `主打${shop.cuisines.join("、")}，是附近可外送的正餐店家`,
      );
      if (rainy && shop.cuisines.some((c) => /火鍋|粥|麵食/.test(c))) {
        score += 6;
        reasons.push("下雨天吃熱的很對味");
      }
    } else {
      score -= 8;
    }

    if (
      prefs.cuisines.some(
        (c) =>
          matched?.dish.cuisine === c ||
          shop.cuisines.some((sc) =>
            (CUISINE_SHOP_KEYWORDS[c] ?? [c]).some((kw) => sc.includes(kw)),
          ),
      )
    ) {
      score += 10;
      reasons.push("符合你喜歡的料理");
    }
    let learnedAvoid = false;
    let learningNote: string | null = null;
    for (const row of learned) {
      const w = Math.min(4, row.evidenceCount);
      if (row.kind === "shop_avoid" && shopMatchesLearned(shop.name, row.value)) {
        // Feedback demotion is decisive: this shop must not lead while
        // another same-category shop exists (partition in the sort).
        learnedAvoid = true;
        score -= 70 + 10 * w;
        learningNote = `你上次不滿意這家（${row.source.replace(/^[^：]*：/, "")}），排名降低，優先推其他間`;
        reasons.unshift(learningNote);
      } else if (
        row.kind === "shop_like" &&
        shopMatchesLearned(shop.name, row.value)
      ) {
        score += 14 + 4 * w;
        learningNote = "你上次吃完給這家好評，排名提高";
        reasons.unshift(learningNote);
      } else if (
        row.kind === "dish_avoid" &&
        matched &&
        row.value.replace(/[（(].*$/, "").trim() === matched.dish.name
      ) {
        score -= 12 * w;
      } else if (
        row.kind === "dish_like" &&
        matched &&
        row.value.replace(/[（(].*$/, "").trim() === matched.dish.name
      ) {
        score += 6 * w;
        reasons.push(`依學到的偏好：你吃完給了好評（${matched.dish.name}）`);
      } else if (
        row.kind === "cuisine_like" &&
        (matched?.dish.cuisine === row.value ||
          shop.cuisines.some((c) => c.includes(row.value)))
      ) {
        score += 4 * w;
        reasons.push(`依學到的偏好：你喜歡${row.value}料理`);
      } else if (
        row.kind === "cuisine_avoid" &&
        (matched?.dish.cuisine === row.value ||
          shop.cuisines.some((c) => c.includes(row.value)))
      ) {
        score -= 6 * w;
      } else if (
        row.kind === "soft_dislike" &&
        text.includes(row.value)
      ) {
        score -= 8 * w;
      }
    }
    if (dislikeWords.some((w) => text.includes(w))) score -= 18;
    if (prefs.flavorPreferences.includes("辣") && /麻辣|川|辣/.test(text)) {
      score += 8;
      reasons.push("口味偏辣，符合你的偏好");
    }
    if (
      prefs.flavorPreferences.includes("清淡") &&
      /健康|沙拉|粥|蔬食|輕食/.test(text)
    ) {
      score += 8;
      reasons.push("偏清淡，符合你的口味");
    }
    // Dessert/drink-only shops are a poor main-meal guess.
    const drinkDessert =
      shop.cuisines.length > 0 &&
      shop.cuisines.every((c) =>
        /甜點|飲料|咖啡|茶|豆花|冰|蛋糕|手搖/.test(c),
      );
    if (drinkDessert && period !== "lateNight" && intent?.id !== "drink")
      score -= 18;

    if (shop.rating != null) {
      score += Math.max(-6, Math.min(8, (shop.rating - 4) * 8));
      if (shop.rating >= 4.7 && (shop.reviewNumber ?? 0) >= 100) {
        reasons.push(
          `評分 ${shop.rating.toFixed(1)}（${shop.reviewNumber} 則評價）`,
        );
      }
    }
    if (shop.deliveryFee != null) {
      if (shop.deliveryFee <= 29) score += 4;
      else if (shop.deliveryFee >= 49) score -= 6;
    }
    // No per-shop ETA exists in the platform data: minimum_delivery_time
    // is a uniform platform floor (40 min for ~every shop, verified
    // 2026-12-16), so it must not rank shops or imply a fast delivery.
    // Distance (scored above) is the only time proxy, and copy must not
    // claim near = fast: prep + courier matching still take time.
    const budgetCap = prefs.budget ?? DEFAULT_MEAL_BUDGET;
    const overBudget = estRange[1] > budgetCap;
    if (overBudget) {
      // Over-budget options never lead: heavy penalty plus the final
      // partition below puts every within-budget option first.
      score -= 60;
      reasons.push(
        estRange[0] > budgetCap
          ? `超過一餐預算：含外送費預估總價約 NT$${estRange[0]}–${estRange[1]}，高於你的預算上限 NT$${budgetCap}，不會作為首選；要訂需要你同意超支`
          : `可能超過一餐預算：含外送費預估總價約 NT$${estRange[0]}–${estRange[1]}，估算上限高於預算 NT$${budgetCap}，不標示為預算內；要訂需要你同意，或改小份/換便宜一點`,
      );
    } else {
      reasons.push(
        `含外送費預估總價約 NT$${estRange[0]}–${estRange[1]}，在你一餐預算 NT$${budgetCap} 以內`,
      );
      if (
        shop.minOrderAmount != null &&
        shop.minOrderAmount + (shop.deliveryFee ?? 0) > budgetCap
      ) {
        score -= 10;
        reasons.push(
          `提醒：最低訂購金額加外送費可能超過你的預算 NT$${budgetCap}`,
        );
      }
    }
    if (rainy && d != null && d <= 1.5) {
      reasons.push(
        "下雨天優先選近的店，路程變數較少（仍需備餐與外送員媒合時間）",
      );
    }

    ranked.push({
      code: shop.code,
      name: shop.name,
      cuisines: shop.cuisines,
      distanceKm: shop.distanceKm,
      rating: shop.rating,
      reviewNumber: shop.reviewNumber,
      deliveryFee: shop.deliveryFee,
      minDeliveryTime: shop.minDeliveryTime,
      minOrderAmount: shop.minOrderAmount,
      serviceFeePercent: shop.serviceFeePercent ?? null,
      packagingFee: shop.packagingFee ?? null,
      priceTier: shop.priceTier ?? null,
      hasDiscount: shop.hasDiscount ?? false,
      priceEstimate,
      isDeliveryAvailable: shop.isDeliveryAvailable,
      url: shop.url,
      address: shop.address,
      matchedDish: matched
        ? toDishOut(matched.dish, prefs, matched.score, matched.reasons)
        : null,
      matchLevel: matched
        ? matchStrength >= 2
          ? "dish"
          : "cuisine"
        : "none",
      score: Math.round(score),
      reasons: [...new Set(reasons)].slice(0, 6),
      fetchedAt: result.fetchedAt,
      intent: intent ? { label: intent.label, item: intent.item } : null,
      fallbackNote:
        intent?.id === "brand-substitute"
          ? `替代方案：這不是${intent.substituteFor ?? "原品牌"}，是同品類店家。`
          : drinkClass?.tier === "secondary" && intent
            ? drinkFallbackNote(shop, drinkClass, intent.item)
            : null,
      orderDefaults,
      deliveryArea: prefs.currentAddress ?? prefs.regionName,
      budgetCap: prefs.budget ?? DEFAULT_MEAL_BUDGET,
      overBudget: estRange[1] > (prefs.budget ?? DEFAULT_MEAL_BUDGET),
      platformComparison: {
        foodpandaTotalMin: estRange[0],
        foodpandaTotalMax: estRange[1],
        deliveryFee: shop.deliveryFee,
        minOrderAmount: shop.minOrderAmount,
        serviceFeePercent: shop.serviceFeePercent ?? null,
        distanceKm: shop.distanceKm,
        minDeliveryTime: shop.minDeliveryTime,
        budgetCap: prefs.budget ?? DEFAULT_MEAL_BUDGET,
        withinBudget: estRange[1] <= (prefs.budget ?? DEFAULT_MEAL_BUDGET),
        uberCheaperBelow: estRange[0],
        conclusion:
          estRange[1] <= (prefs.budget ?? DEFAULT_MEAL_BUDGET)
            ? `foodpanda 預估 NT$${estRange[0]}–${estRange[1]}，預算內；Uber Eats 即時價無法取得，低於 NT$${estRange[0]} 才更便宜。`
            : estRange[0] <= (prefs.budget ?? DEFAULT_MEAL_BUDGET)
              ? `foodpanda 預估 NT$${estRange[0]}–${estRange[1]}，可能超過預算；Uber Eats 即時價無法取得，低於 NT$${estRange[0]} 才更便宜。`
              : `foodpanda 預估 NT$${estRange[0]}–${estRange[1]}，超過預算；Uber Eats 即時價無法取得，低於 NT$${estRange[0]} 才更便宜。`,
      },
      uberEatsUrl: platformLinks(
        priceEstimate.itemName,
        prefs.regionLat,
        prefs.regionLon,
      ).ubereats,
      learnedAvoid,
      learningNote,
    });
  }
  // Drink fallback rule: when any real drink/tea/coffee shop nearby is
  // open, breakfast/meal shops that merely also sell drinks never
  // appear at all — not even as an extra card after the drink shops.
  // Only when none is open do the labelled fallbacks remain.
  if (
    intent?.id === "drink" &&
    ranked.some((s) => s.fallbackNote == null)
  ) {
    ranked = ranked.filter((s) => s.fallbackNote == null);
  }
  // CP value includes the estimated total (item range + delivery fee +
  // known fees): cheaper-than-peers totals rank up, pricier ones down.
  const estMids = ranked.map((s) =>
    s.priceEstimate
      ? estimatedTotalMidpoint(
          s,
          s.priceEstimate,
          s.intent?.label === "飲料" || s.matchedDish?.category === "drink",
          orderDefaults.size,
          orderDefaults.portion,
        )
      : null,
  );
  const sortedMids = estMids
    .filter((n): n is number => n != null)
    .sort((a, b) => a - b);
  const medianMid =
    sortedMids.length > 0
      ? (sortedMids[Math.floor(sortedMids.length / 2)] ?? null)
      : null;
  if (medianMid != null && medianMid > 0 && ranked.length > 1) {
    ranked.forEach((s, i) => {
      const mid = estMids[i];
      if (mid == null) return;
      const ratio = mid / medianMid;
      const weight = options.cheapBoost ? 80 : 30;
      const cap = options.cheapBoost ? 20 : 10;
      s.score = Math.round(
        s.score + Math.max(-cap, Math.min(cap, (1 - ratio) * weight)),
      );
      if (ratio <= 0.92) {
        const r = estimatedTotalRange(
          s,
          s.intent?.label === "飲料" || s.matchedDish?.category === "drink",
        );
        s.reasons = [
          ...new Set([
            ...s.reasons,
            r
              ? `含外送費預估總價約 NT$${r[0]}–${r[1]}，依估算區間比同類店家便宜`
              : "依預估總價區間比同類店家便宜",
          ]),
        ].slice(0, 6);
      }
    });
  }
  if (options.cheapestFirst) {
    // 哪間便宜 is a direct price question: order by estimated total
    // incl. delivery fee (midpoint of the labelled range), cheapest
    // first. Only exact ties fall back to budget / learned-avoid /
    // score / distance, so a demoted shop never wins a tie, and the
    // reply can honestly name 第1名 as the cheapest estimate.
    const midOf = new Map(ranked.map((s, i) => [s.code, estMids[i] ?? null]));
    ranked.sort((a, b) => {
      const ma = midOf.get(a.code) ?? Number.POSITIVE_INFINITY;
      const mb = midOf.get(b.code) ?? Number.POSITIVE_INFINITY;
      return (
        ma - mb ||
        Number(a.overBudget) - Number(b.overBudget) ||
        Number(a.learnedAvoid) - Number(b.learnedAvoid) ||
        b.score - a.score ||
        (a.distanceKm ?? Number.POSITIVE_INFINITY) -
          (b.distanceKm ?? Number.POSITIVE_INFINITY)
      );
    });
  } else {
    ranked.sort(
      (a, b) =>
        // Budget partition first: an over-budget option never leads when
        // any within-budget equivalent exists. Then learned shop
        // avoidance: a shop the user was unhappy with never leads while
        // another same-category shop exists.
        Number(a.overBudget) - Number(b.overBudget) ||
        Number(a.learnedAvoid) - Number(b.learnedAvoid) ||
        b.score - a.score ||
        (a.distanceKm ?? Number.POSITIVE_INFINITY) -
          (b.distanceKm ?? Number.POSITIVE_INFINITY),
    );
  }
  return ranked.slice(0, limit);
}

// Meal-period judgement from the user's usual meal times (or defaults):
// each meal owns a window around its usual time, so a user who eats
// breakfast at 09:30 is still in breakfast time at 10:30, and the
// recommendation gate follows that instead of fixed clock boundaries.
const MEAL_WINDOWS: Record<MealPeriod, { before: number; after: number }> = {
  breakfast: { before: 120, after: 150 },
  lunch: { before: 90, after: 150 },
  dinner: { before: 90, after: 150 },
  lateNight: { before: 90, after: 210 },
};
const PERIOD_ORDER: MealPeriod[] = [
  "breakfast",
  "lunch",
  "dinner",
  "lateNight",
];

function mealTimeOf(prefs: Preferences, p: MealPeriod): string {
  return prefs.mealTimes[p] ?? DEFAULT_MEAL_TIMES[p];
}

/** Signed minutes from the meal's usual time to now (wraps midnight). */
function mealDiff(prefs: Preferences, p: MealPeriod, nowMin: number): number {
  const tMin = minutesOf(mealTimeOf(prefs, p));
  return ((nowMin - tMin + 720) % 1440) - 720;
}

function mealPeriodForTime(
  prefs: Preferences,
  hour: number,
  minute: number,
): MealPeriod {
  const nowMin = hour * 60 + minute;
  let best: { period: MealPeriod; abs: number } | null = null;
  for (const p of PERIOD_ORDER) {
    const diff = mealDiff(prefs, p, nowMin);
    const w = MEAL_WINDOWS[p];
    if (diff >= -w.before && diff <= w.after) {
      if (!best || Math.abs(diff) < best.abs) {
        best = { period: p, abs: Math.abs(diff) };
      }
    }
  }
  return best?.period ?? periodForHour(hour);
}

// Next/current meal from the user's usual meal times (or defaults).
function predictMeal(prefs: Preferences, hour: number, minute: number) {
  const nowMin = hour * 60 + minute;
  const current = mealPeriodForTime(prefs, hour, minute);
  const diff = mealDiff(prefs, current, nowMin);
  const w = MEAL_WINDOWS[current];
  if (diff >= -w.before && diff <= w.after) {
    return {
      period: current,
      time: diff >= 0 ? "現在" : mealTimeOf(prefs, current),
      basis:
        diff >= 0
          ? `現在正是${PERIOD_LABELS[current]}時段`
          : prefs.mealTimes[current]
            ? "依你設定的常用餐時間"
            : "依一般用餐時段推估（可在偏好中調整）",
    };
  }
  // Deep night before the breakfast window is still late-night time.
  if (hour < 5) {
    return {
      period: "lateNight" as MealPeriod,
      time: "現在",
      basis: "現在正是宵夜時段",
    };
  }
  for (const p of PERIOD_ORDER) {
    const t = mealTimeOf(prefs, p);
    if (minutesOf(t) > nowMin) {
      return {
        period: p,
        time: t,
        basis: prefs.mealTimes[p]
          ? "依你設定的常用餐時間"
          : "依一般用餐時段推估（可在偏好中調整）",
      };
    }
  }
  return {
    period: "breakfast" as MealPeriod,
    time: mealTimeOf(prefs, "breakfast"),
    basis: "今天的用餐時段已過，預測為明天早餐",
  };
}

function confidenceFor(
  prefs: Preferences,
  weather: Weather | null,
  orderCount: number,
  topScore: number | undefined,
  secondScore: number | undefined,
) {
  let confidence = 32;
  confidence += Math.min(30, orderCount * 3);
  if (prefs.cuisines.length > 0) confidence += 10;
  if (prefs.budget != null) confidence += 5;
  if (weather && prefs.useWeather) confidence += 5;
  if (topScore != null && secondScore != null) {
    confidence += Math.min(10, Math.max(0, topScore - secondScore));
  }
  confidence = Math.max(25, Math.min(92, confidence));
  const basisParts = [
    orderCount > 0 ? `${orderCount} 筆訂餐意圖紀錄` : null,
    prefs.configured ? "你的偏好設定" : "預設偏好（尚未設定）",
    "目前時間",
    weather && prefs.useWeather ? "目前天氣" : null,
    prefs.contextLabel ? `目前情境（${prefs.contextLabel}）` : null,
  ].filter(Boolean);
  const confidenceBasis =
    orderCount === 0
      ? `尚無訂餐意圖紀錄，目前依${basisParts.join("、")}估算${weather ? "" : "（尚未取得天氣資料，未納入天氣因素）"}；開始記錄後預測會更準。`
      : `依${basisParts.join("、")}估算${weather ? "" : "（尚未取得天氣資料，未納入天氣因素）"}。`;
  return { confidence, confidenceBasis };
}

function inDndWindow(
  nowMin: number,
  dndStart: string | null,
  dndEnd: string | null,
): boolean {
  if (!dndStart || !dndEnd) return false;
  const start = minutesOf(dndStart);
  const end = minutesOf(dndEnd);
  if (start === end) return false;
  return start < end
    ? nowMin >= start && nowMin < end
    : nowMin >= start || nowMin < end; // overnight window
}

// Restriction gate for every cart/order write. Hard limits and allergens:
// confirmed match -> hard reject (never enters cart, soft limits cannot
// override); unknown match -> only with the user's explicit confirmation
// of that specific warning.
function assertRestrictionGate(
  dishes: Dish[],
  prefs: Preferences,
  confirmed: { allergenConfirmed: boolean; hardLimitConfirmed: boolean },
) {
  assertOnboarded(prefs);
  for (const dish of dishes) {
    const r = dishRestriction(dish, prefs);
    if (r.hardHits.length > 0) {
      throw new Error(
        `「${dish.name}」含有你的硬限制（${r.hardHits.join("、")}），絕對排除，無法加入想吃清單。`,
      );
    }
    if (r.allergenContains.length > 0) {
      throw new Error(
        `「${dish.name}」含有你的過敏原（${r.allergenContains.join("、")}），已排除，無法加入想吃清單。`,
      );
    }
    if (r.hardUnknown.length > 0 && !confirmed.hardLimitConfirmed) {
      throw new Error(
        `「${dish.name}」食材不明，無法確認不含你的硬限制（${r.hardUnknown.join("、")}），請先確認警示後再加入想吃清單。`,
      );
    }
    if (r.allergenUnknown.length > 0 && !confirmed.allergenConfirmed) {
      throw new Error(
        `「${dish.name}」的${r.allergenUnknown.join("、")}過敏原資料不明，請先確認警示後再加入想吃清單。`,
      );
    }
  }
}

// Chat assistant messages persist the recommended dish ids plus the
// concrete nearby-shop snapshot shown at that time (with its query time,
// so an old card never claims a shop is open now). Older rows stored a
// plain dish-id array; both shapes parse.
function parseChatPayload(raw: string): {
  dishIds: string[];
  shops: ShopOut[];
  links: ChatLink[];
} {
  const parsed = parseJson<unknown>(raw, []);
  if (Array.isArray(parsed)) {
    return {
      dishIds: parsed.filter((x): x is string => typeof x === "string"),
      shops: [],
      links: [],
    };
  }
  if (parsed && typeof parsed === "object") {
    const obj = parsed as { dishIds?: unknown; shops?: unknown; links?: unknown };
    const shopsParsed = z.array(shopSchema).safeParse(obj.shops ?? []);
    const linksParsed = z.array(chatLinkSchema).safeParse(obj.links ?? []);
    return {
      dishIds: Array.isArray(obj.dishIds)
        ? obj.dishIds.filter((x): x is string => typeof x === "string")
        : [],
      shops: shopsParsed.success ? shopsParsed.data : [],
      links: linksParsed.success ? linksParsed.data : [],
    };
  }
  return { dishIds: [], shops: [], links: [] };
}

/** Estimated total range (qty 1, preselected customization) mirroring
 *  the client estimate; null when no estimate is available. */
function estimatedTotalRange(
  shop: ShopOut,
  isDrink: boolean,
): [number, number] | null {
  const est = shop.priceEstimate;
  if (!est) return null;
  let lo = est.unitMin;
  let hi = est.unitMax;
  if (isDrink && shop.orderDefaults.size === "大杯") {
    lo += 10;
    hi += 20;
  }
  if (!isDrink && shop.orderDefaults.portion === "大份") {
    lo += 30;
    hi += 60;
  }
  if (!isDrink && shop.orderDefaults.portion === "小份") {
    lo = Math.max(10, lo - 20);
    hi = Math.max(lo, hi - 10);
  }
  const svc = (n: number) =>
    shop.serviceFeePercent != null && shop.serviceFeePercent > 0
      ? Math.round(n * (shop.serviceFeePercent / 100))
      : 0;
  const fees = (shop.deliveryFee ?? 0) + (shop.packagingFee ?? 0);
  return [lo + fees + svc(lo), hi + fees + svc(hi)];
}

// ------------------------------------- ranked bullet reply format
//
// User correction (2026-12-17):「回話太複雜，我根本看不懂，你要列點且
// 推薦第一名第二名第三名比較。」Every recommendation reply now uses
// one fixed, scannable shape and nothing else:
//   結論一句話
//   推薦比較：
//   • 第1名（最推薦）：店家｜品項｜約 NT$x–y｜距離｜一句理由
//   • 第2名：…  • 第3名：…
//   平台比價：
//   • foodpanda：…  • Uber Eats：…  • 官方外送：…  • 結論：…
//   請問要訂第1名嗎？
// No long paragraphs, no repeated explanations. When fewer than three
// real shops qualify, the missing ranks say so honestly instead of
// inventing shops. Details stay on the cards below, collapsed.

function rankReason(
  shop: ShopOut,
  shops: ShopOut[],
  index: number,
  isDrink: boolean,
  cap: number,
): string {
  const range = estimatedTotalRange(shop, isDrink);
  const mids = shops.map((s) => {
    const r = estimatedTotalRange(s, isDrink);
    return r ? (r[0] + r[1]) / 2 : null;
  });
  const mid = mids[index] ?? null;
  const cheapest =
    mid != null &&
    mids.every((m) => m == null || mid <= m) &&
    shops.length > 1;
  const nearest =
    shop.distanceKm != null &&
    shops.every(
      (s) => s.distanceKm == null || (shop.distanceKm ?? 0) <= s.distanceKm,
    ) &&
    shops.length > 1;
  const topRated =
    shop.rating != null &&
    shops.every((s) => s.rating == null || (shop.rating ?? 0) >= s.rating) &&
    shops.length > 1;
  if (index === 0) {
    if (range && range[1] <= cap) return "最符合你要的，預算內";
    if (cheapest) return "最符合你要的，預估最便宜";
    if (nearest) return "最符合你要的，距離最近";
    return "最符合你要的";
  }
  if (cheapest) return "預估最便宜";
  if (nearest) return "距離最近";
  if (topRated) return `評分最高（${shop.rating?.toFixed(1)}）`;
  if (range && range[1] <= cap) return "預算內的備選";
  return "同品類備選";
}

/** Ranked comparison lines: one bullet per rank, shop/item/total/
 *  distance/one reason only. */
function rankedShopLines(args: {
  shops: ShopOut[];
  itemForShop: (shop: ShopOut, index: number) => string;
  isDrinkForShop?: (shop: ShopOut, index: number) => boolean;
  reasonForShop?: (shop: ShopOut, index: number) => string | null;
  budgetCap: number;
}): string[] {
  const shops = args.shops.slice(0, 3);
  const lines = shops.map((shop, i) => {
    const isDrink = args.isDrinkForShop?.(shop, i) ?? false;
    const range = estimatedTotalRange(shop, isDrink);
    const cap = args.budgetCap;
    const total = range
      ? `約 NT$${range[0]}–${range[1]}（含外送費${
          range[1] <= cap
            ? "，預算內"
            : range[0] <= cap
              ? `，可能超過 NT$${cap}`
              : `，超過 NT$${cap}`
        }）`
      : "總價以店家頁為準";
    const distance =
      shop.distanceKm != null ? formatKm(shop.distanceKm) : "距離未知";
    const reason =
      args.reasonForShop?.(shop, i) ??
      rankReason(shop, shops, i, isDrink, cap);
    const label = i === 0 ? "第1名（最推薦）" : `第${i + 1}名`;
    return `• ${label}：${shop.name}｜${args.itemForShop(shop, i)}｜${total}｜${distance}｜${reason}`;
  });
  for (let i = shops.length; i < 3; i++) {
    lines.push(`• 第${i + 1}名：附近沒有其他符合的店，我不亂湊。`);
  }
  return lines;
}

/** Same combination, compared across ordering channels (user
 *  clarification, 2026-12-17:「可以比較手機點餐、歡樂送、Uber 等等，
 *  一樣的東西會有不同的價錢、不同的優惠」). One bullet per channel:
 *  meal price / delivery fee / usable deal (expiry + eligibility) /
 *  discounted estimated total / budget status, then a channel ranking
 *  and one conclusion. Prices or deals that cannot be fetched are
 *  stated as unknown, never invented; estimates are labelled. */
function platformCompareLines(
  shop: ShopOut,
  opts: {
    isDrink: boolean;
    officialLabel?: string | null;
    officialNote?: string | null;
    deals?: DealEntry[];
    brandName?: string | null;
    budgetCap?: number;
    friesQty?: number;
  },
): string[] {
  const range = estimatedTotalRange(shop, opts.isDrink);
  if (!range) return [];
  const cap = opts.budgetCap ?? shop.budgetCap ?? DEFAULT_MEAL_BUDGET;
  const deals = opts.deals ?? [];
  const byId = (id: string) => deals.find((d) => d.id === id);
  const eligibilityShort: Record<string, string> = {
    "mcd-set-nuggets": "APP 領券",
    "mcd-fries-bogo": "APP 領券",
    "mcd-mobile-nuggets": "手機點餐限定",
    "mcd-delivery-fries": "歡樂送首購",
    "mcd-1plus1": "餐廳/APP 公告為準",
    "fp-pickup-5off": "指定店家、限用 1 次",
    "fp-pandapro": "pandapro 會員、指定餐廳",
    "fp-newuser": "新戶限定",
    "ue-newuser": "新戶限定",
    "ue-wed-pickup": "限週三自取",
  };
  const dealText = (deal: DealEntry | undefined): string =>
    deal
      ? `${dealLine(deal).replace(/^• /, "")}，${eligibilityShort[deal.id] ?? deal.eligibility}`
      : "無確認優惠";
  const budgetText =
    range[1] <= cap
      ? `預算 NT$${cap} 內`
      : range[0] <= cap
        ? `可能超過預算 NT$${cap}`
        : `超過預算 NT$${cap}`;
  const est = shop.priceEstimate;
  // Threshold deals only count when this meal can reach the threshold;
  // otherwise they are not listed as usable for this combination.
  const mealMax = est?.unitMax ?? 0;
  const fpDeal =
    mealMax >= 199
      ? byId("fp-newuser")
      : mealMax >= 299
        ? byId("fp-pandapro")
        : undefined;
  const fpThresholdMissed =
    !fpDeal && (byId("fp-newuser") || byId("fp-pandapro"));
  const ueDeal = byId("ue-newuser") ?? byId("ue-wed-pickup") ?? undefined;
  const isMcd = opts.brandName === "麥當勞" || shop.name.includes("麥當勞");
  const mobileDeals = [
    byId("mcd-set-nuggets"),
    // 買一送一 only helps with 2+ fries; don't list it otherwise.
    (opts.friesQty ?? 1) >= 2 ? byId("mcd-fries-bogo") : undefined,
  ].filter((d): d is DealEntry => d != null);
  const lines: string[] = ["通路比價（同一個組合）："];
  if (isMcd) {
    lines.push(
      `• 手機點餐自取：餐點價未知｜外送費 NT$0（自取）｜優惠：${
        mobileDeals.length > 0
          ? mobileDeals.slice(0, 2).map(dealText).join("；")
          : "無確認優惠"
      }｜折後總價未知（券送品項免費）｜預算需結帳確認`,
      `• 麥當勞歡樂送：餐點價未知｜外送費未知｜優惠：${dealText(byId("mcd-delivery-fries"))}｜總價未知｜預算需結帳確認`,
    );
  } else if (opts.officialLabel) {
    lines.push(
      `• ${opts.officialLabel}：餐點價未知｜外送費未知｜優惠：無確認優惠｜總價未知｜預算需結帳確認`,
    );
  }
  lines.push(
    `• foodpanda：餐點約 NT$${est ? `${est.unitMin}–${est.unitMax}` : "未知"}（估算）｜外送費 NT$${Math.round(shop.deliveryFee ?? 0)} 起｜優惠：${
      fpDeal
        ? dealText(fpDeal)
        : fpThresholdMissed
          ? "無可用優惠（滿額優惠未達門檻）"
          : shop.hasDiscount
          ? "平台顯示有優惠，金額未知、未扣除"
          : "無確認優惠"
    }｜總價約 NT$${range[0]}–${range[1]}（估算${fpDeal ? "，優惠未扣除" : ""}）｜${budgetText}`,
    `• Uber Eats：餐點價未知｜外送費未知｜優惠：${dealText(ueDeal)}｜總價未知，低於 NT$${range[0]} 才比 foodpanda 便宜｜預算需結帳確認`,
  );
  if (!isMcd && byId("fp-pickup-5off") && mealMax >= 100) {
    lines.push(
      `• foodpanda 自取：餐點約 NT$${est ? `${est.unitMin}–${est.unitMax}` : "未知"}（估算）｜外送費 NT$0（自取）｜優惠：${dealText(byId("fp-pickup-5off"))}｜折後總價未知（指定店家才適用）｜預算需結帳確認`,
    );
  }
  lines.push("通路排名：");
  if (isMcd && mobileDeals.length > 0) {
    lines.push(
      "• 第1名：手機點餐自取（領券送品項＋免外送費，最可能最便宜）",
      `• 第2名：foodpanda（總價約 NT$${range[0]}–${range[1]}，價格最確定）`,
      `• 第3名：歡樂送／Uber Eats（價格未知，結帳低於 NT$${range[0]} 才更便宜）`,
      "• 結論：能自取先選手機點餐；要外送先選 foodpanda，謝謝。",
    );
  } else {
    lines.push(
      `• 第1名：foodpanda（總價約 NT$${range[0]}–${range[1]}，價格最確定）`,
      "• 第2名：自取（省外送費，優惠以結帳頁為準）",
      `• 第3名：Uber Eats${opts.officialLabel ? "／官方外送" : ""}（價格未知，結帳低於 NT$${range[0]} 才更便宜）`,
      "• 結論：先選 foodpanda；能自取可能再省一筆外送費，謝謝。",
    );
  }
  return lines;
}

/**
 * Ranked bullet suggestion (see format note above). `lead` is one
 * short sentence of context; the conclusion, ranking, platform
 * comparison and the closing question follow in fixed order.
 */
function describeSuggestion(args: {
  shop: ShopOut;
  runnerUp: ShopOut | null;
  shops?: ShopOut[];
  item: string;
  itemForShop?: (shop: ShopOut, index: number) => string;
  isDrink: boolean;
  lead: string;
  budgetCap?: number | null;
  officialLabel?: string | null;
  officialNote?: string | null;
  deals?: DealEntry[];
  brandName?: string | null;
  friesQty?: number;
  /** User asked 哪間便宜： shops are already sorted cheapest-first by
   *  estimated total incl. delivery fee; say so outright. */
  cheapCompare?: boolean;
}): string {
  const { shop, item, isDrink, lead } = args;
  const shops =
    args.shops && args.shops.length > 0
      ? args.shops
      : [shop, ...(args.runnerUp ? [args.runnerUp] : [])];
  const cap = args.budgetCap ?? shop.budgetCap ?? DEFAULT_MEAL_BUDGET;
  const customFor = (s: ShopOut) => {
    const d = s.orderDefaults;
    return isDrink
      ? `${d.size}、${d.sweetness}、${d.ice}`
      : `${d.portion}份量、${d.spicy}`;
  };
  const topRange = estimatedTotalRange(shop, isDrink);
  const lines: string[] = [
    args.cheapCompare && topRange
      ? `${lead ? `${lead.trim()} ` : ""}結論：第1名「${shop.name}」含外送費預估最便宜，約 NT$${topRange[0]}–${topRange[1]}（估算，依預估總價由便宜到貴排）。${shop.learnedAvoid ? "提醒：你上次不滿意這家，想換一間可訂第2名。" : ""}`
      : `${lead ? `${lead.trim()} ` : ""}結論：我最推薦第1名。`,
    "推薦比較：",
    ...rankedShopLines({
      shops,
      itemForShop: (s, i) =>
        `${args.itemForShop?.(s, i) ?? item}（${customFor(s)}）`,
      isDrinkForShop: () => isDrink,
      reasonForShop: args.cheapCompare
        ? (s, i) =>
            i === 0
              ? s.learnedAvoid
                ? "含外送費預估總價最便宜（但你上次不滿意這家）"
                : "含外送費預估總價最便宜"
              : `依預估總價第${i + 1}便宜`
        : undefined,
      budgetCap: cap,
    }),
    ...platformCompareLines(shop, {
      isDrink,
      officialLabel: args.officialLabel ?? null,
      officialNote: args.officialNote ?? null,
      deals: args.deals ?? [],
      brandName: args.brandName ?? null,
      budgetCap: cap,
      friesQty: args.friesQty,
    }),
    shop.overBudget
      ? `不好意思，第1名可能超過預算 NT$${cap}，我不會默默超支。請問要改小份、換便宜一點的，還是同意可能超過預算訂第1名？謝謝。`
      : `請問要訂第1名嗎？按「確定，就訂第1名」會先跳最後確認（確認付款方式以及要點的品項有要修改嗎），確認無誤才建立訂餐請求（${ORDER_NOT_PLACED_NOTE}），謝謝。`,
  ];
  return lines.join("\n");
}

interface OrderRequestArgs {
  shopCode: string;
  shopName: string;
  shopUrl: string;
  itemName: string;
  dishId: string | null;
  categoryLabel: string;
  sweetness: string | null;
  ice: string | null;
  size: string | null;
  portion: string | null;
  spicy: string | null;
  qty: number;
  note: string;
  estimatedTotalMin: number | null;
  estimatedTotalMax: number | null;
  hour: number;
  minute: number;
  allergenConfirmed: boolean;
  hardLimitConfirmed: boolean;
  overBudgetConfirmed: boolean;
  // Final confirmation gate: the user saw items/customization/qty/shop/
  // estimated total + payment method, could edit/delete/add items, and
  // explicitly confirmed 確認無誤. Without it no request is created.
  finalConfirmed: boolean;
  paymentMethod: string | null;
  extraItems: Array<{ name: string; qty: number }>;
  // Delivery location from this order's locate, confirmed （門牌/樓層）
  // at final confirmation; nulls fall back to the open-time locate.
  deliveryAddress: string | null;
  deliveryDetail: string;
  deliveryLat: number | null;
  deliveryLon: number | null;
}

/**
 * Confirm-to-order: pressing「確定」creates an order request Muse
 * executes, entering order tracking immediately. The user is never
 * dumped into foodpanda to tap through themselves; platform links are
 * secondary source-viewing only. Until official API/payment approval
 * the request status is honest （待 Muse 執行送出）, never a fake
 * platform success. Over-budget estimates need explicit agreement.
 */
async function createOrderRequest(
  ctx: Ctx,
  prefs: Preferences,
  args: OrderRequestArgs,
): Promise<{
  order: z.infer<typeof orderSchema>;
  shopUrl: string;
  summary: string;
  duplicate: boolean;
}> {
  if (!args.finalConfirmed) {
    throw new Error(
      "不好意思，最後一步要先確認付款方式以及要點的品項有要修改嗎：請在最後確認畫面檢查品項、客製、數量、店家與預估總價，可修改數量/客製、刪除或加點，確認無誤後再建立訂餐請求，謝謝。",
    );
  }
  const paymentMethod =
    concretePaymentMethod(args.paymentMethod) ??
    concretePaymentMethod(prefs.paymentMethod);
  if (!paymentMethod) {
    throw new Error(
      "不好意思，付款方式尚未設定，我不會直接扣款。請先在最後確認畫面選付款方式（平台已綁定的付款方式／信用卡／行動支付／貨到付款），或到「偏好」頁設定預設付款方式，再確認無誤建立訂餐請求，謝謝。",
    );
  }
  if (
    !/^https:\/\/(www\.)?foodpanda\.com\.tw\/restaurant\//.test(args.shopUrl)
  ) {
    throw new Error("不好意思，店家連結不是 foodpanda 官方店家頁，已取消建立訂餐請求。");
  }
  const hardInText = prefs.hardLimits.filter(
    (term) =>
      hardTermInText(term, args.itemName) ||
      hardTermInText(term, args.shopName) ||
      args.extraItems.some((i) => hardTermInText(term, i.name)),
  );
  if (hardInText.length > 0) {
    throw new Error(
      `不好意思，「${args.itemName}」含有你的硬限制（${hardInText.join("、")}），絕對排除，無法訂購。`,
    );
  }
  const cap = prefs.budget ?? DEFAULT_MEAL_BUDGET;
  if (
    args.estimatedTotalMax != null &&
    args.estimatedTotalMax > cap &&
    !args.overBudgetConfirmed
  ) {
    throw new Error(
      `不好意思，含外送費預估總價 NT$${args.estimatedTotalMin}–${args.estimatedTotalMax}，可能超過你一餐預算 NT$${cap}。我不會默默超支，請你決定改小份、換便宜一點的，或同意可能超過預算再訂，謝謝。`,
    );
  }
  const dish = args.dishId ? dishById(args.dishId) : undefined;
  if (dish) {
    assertRestrictionGate([dish], prefs, {
      allergenConfirmed: args.allergenConfirmed,
      hardLimitConfirmed: args.hardLimitConfirmed,
    });
  }
  const customParts = [
    args.size,
    args.sweetness,
    args.ice,
    args.portion ? `${args.portion}份量` : null,
    args.spicy,
  ].filter((x): x is string => x != null && x !== "");
  const itemLabel =
    customParts.length > 0
      ? `${args.itemName}（${customParts.join("、")}）`
      : args.itemName;
  const db = ctx.db<typeof schema>();
  // Duplicate-press guard: an identical active request (same shop, item,
  // customization, qty) created in the last 60 minutes is the same
  // execution — return it instead of creating a second order.
  {
    const active = await db
      .select()
      .from(schema.orders)
      .orderBy(desc(schema.orders.id));
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const o of active) {
      if (
        o.shopName !== args.shopName ||
        o.customization !== customParts.join("、") ||
        !["confirmed", "to_platform", "submitted", "preparing", "delivering"].includes(o.status) ||
        o.createdAt.getTime() < cutoff
      )
        continue;
      const items = await db
        .select()
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, o.id));
      const extraLabel = args.extraItems
        .map((i) => `${i.name}×${i.qty}`)
        .sort()
        .join("|");
      const existingExtraLabel = items
        .filter((i) => !(i.name === itemLabel && i.qty === args.qty))
        .map((i) => `${i.name}×${i.qty}`)
        .sort()
        .join("|");
      if (
        items.some((i) => i.name === itemLabel && i.qty === args.qty) &&
        existingExtraLabel === extraLabel
      ) {
        const orders = await loadOrders(ctx);
        const existing = orders.find((x) => x.id === o.id);
        if (existing)
          return {
            order: existing,
            shopUrl: args.shopUrl,
            duplicate: true,
            summary: `謝謝你，這筆已經建立過了，不會重複訂。\n- 執行編號：${existing.code}\n- 餐點：${args.shopName}｜${itemLabel} ×${args.qty}\n- 目前狀態：${ORDER_STATUS_LABELS[existing.status] ?? existing.status}（還沒真的下單、未扣款）\n- ${existing.nextStep}`,
          };
      }
    }
  }
  const { weather } =
    prefs.locationMode !== "off" && prefs.useLocation
      ? await fetchWeather(ctx, prefs, false)
      : { weather: null };
  const delivery = resolveDelivery(prefs, args);
  const zoned = zonedNow(prefs, args.hour, args.minute);
  const period = mealPeriodForTime(prefs, zoned.hour, zoned.minute);
  const [inserted] = await db
    .insert(schema.orders)
    .values({
      code: "PENDING",
      status: "confirmed",
      statusUpdatedAt: new Date(),
      notifiedStatus: "confirmed",
      total: 0,
      channel: "foodpanda",
      regionName: prefs.regionName,
      weatherDesc: weather?.description ?? null,
      weatherTemp: weather?.temp ?? null,
      mealPeriod: period,
      shopName: args.shopName,
      shopUrl: args.shopUrl,
      deliveryAddress: delivery.address,
      deliveryDetail: delivery.detail,
      deliveryLat: delivery.lat,
      deliveryLon: delivery.lon,
      customization: customParts.join("、"),
      paymentMethod,
      estimatedTotalMin: args.estimatedTotalMin,
      estimatedTotalMax: args.estimatedTotalMax,
      note: `確定訂購請求（已最後確認品項與付款方式）｜店家：${args.shopName}｜品項：${itemLabel} ×${args.qty}${args.extraItems.length ? `、${args.extraItems.map((i) => `${i.name} ×${i.qty}`).join("、")}（加點價格未知，預估總價未含）` : ""}｜付款方式：${paymentMethod}（不直接扣款，平台結帳時需你授權）｜外送位置（依當次定位）：${delivery.label}${args.estimatedTotalMin != null ? `｜含外送費預估總價 NT$${args.estimatedTotalMin}${args.estimatedTotalMax != null && args.estimatedTotalMax !== args.estimatedTotalMin ? `–${args.estimatedTotalMax}` : ""}（預算上限 NT$${cap}，最終以結帳頁為準）` : ""}${args.note ? `｜備註：${args.note}` : ""}｜狀態：待 Muse 瀏覽器執行（正式 API/付款未核准，還沒真的下單、未扣款；需平台登入、依當次定位的外送位置、確認總價與付款授權）`,
    })
    .returning();
  if (!inserted) throw new Error("訂餐請求建立失敗");
  const now = new Date();
  const code = `PFA-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(inserted.id).padStart(4, "0")}`;
  await db
    .update(schema.orders)
    .set({ code })
    .where(eq(schema.orders.id, inserted.id));
  await db.insert(schema.orderItems).values({
    orderId: inserted.id,
    dishId: dish?.id ?? `custom-${args.categoryLabel}`,
    name: itemLabel,
    cuisine: dish?.cuisine ?? args.categoryLabel,
    price: 0,
    qty: args.qty,
  });
  for (const extra of args.extraItems) {
    await db.insert(schema.orderItems).values({
      orderId: inserted.id,
      dishId: `custom-extra`,
      name: extra.name,
      cuisine: args.categoryLabel,
      price: 0,
      qty: extra.qty,
    });
  }
  // Weak evidence only: learnPreference refuses to let this overwrite a
  // feedback-learned sweetness （太甜→無糖 must survive a later 確定訂購
  // whose preselection still said 半糖）.
  if (args.sweetness)
    await learnPreference(ctx, "drink_sweetness", args.sweetness, "確定訂購", prefs);
  if (args.ice)
    await learnPreference(ctx, "drink_ice", args.ice, "確定訂購", prefs);
  if (args.size)
    await learnPreference(ctx, "drink_size", args.size, "確定訂購", prefs);
  if (args.portion === "小份" || args.portion === "大份")
    await learnPreference(ctx, "portion", args.portion, "確定訂購", prefs);
  if (dish && dish.category === "meal")
    await learnPreference(ctx, "cuisine_like", dish.cuisine, "確定訂購", prefs);
  // Soft limits are learned from each order, never set up front: the
  // accepted category/shop/flavor/meal-time/context all become evidence
  // (transparent + editable in preferences; hard limits always win).
  if (
    args.categoryLabel &&
    !["飲料", "餐點"].includes(args.categoryLabel) &&
    !(dish && dish.category === "meal" && dish.cuisine === args.categoryLabel)
  )
    await learnPreference(
      ctx,
      "cuisine_like",
      args.categoryLabel,
      "確定訂購",
      prefs,
    );
  await learnPreference(ctx, "shop_like", args.shopName, "確定訂購", prefs);
  if (args.spicy === "小辣" || args.spicy === "中辣" || args.spicy === "大辣")
    await learnPreference(ctx, "flavor", "辣", "確定訂購", prefs);
  if (args.spicy === "不辣")
    await learnPreference(ctx, "flavor", "不辣", "確定訂購", prefs);
  await learnPreference(
    ctx,
    "meal_time",
    `${period}|${String(zoned.hour).padStart(2, "0")}:${String(zoned.minute).padStart(2, "0")}`,
    "確定訂購",
    prefs,
  );
  if (prefs.contextLabel && args.categoryLabel && args.categoryLabel !== "餐點")
    await learnPreference(
      ctx,
      "context_cuisine",
      `${prefs.contextLabel}|${args.categoryLabel}`,
      "確定訂購（情境）",
      prefs,
    );
  await saveMealConfirmation(ctx, {
    dateKey: zoned.dateKey,
    period,
    status: "ordered",
    source: "確定訂購請求",
  });
  ctx.invalidateQueries();
  const orders = await loadOrders(ctx);
  const order = orders.find((o) => o.id === inserted.id);
  if (!order) throw new Error("訂餐請求建立後讀取失敗");
  return {
    order,
    shopUrl: args.shopUrl,
    duplicate: false,
    summary: `謝謝你，訂餐請求已建立（品項、付款方式與外送位置已最後確認）。\n- 執行編號：${order.code}（只執行一次，重複按不會重複訂）\n- 餐點：${args.shopName}｜${itemLabel} ×${args.qty}${args.extraItems.length ? `、${args.extraItems.map((i) => `${i.name} ×${i.qty}`).join("、")}` : ""}｜付款方式：${paymentMethod}（還沒扣款，平台結帳時需你授權）\n- 外送位置（依你當次定位）：${delivery.label}${args.estimatedTotalMin != null ? `\n- 含外送費預估：NT$${args.estimatedTotalMin}${args.estimatedTotalMax != null && args.estimatedTotalMax !== args.estimatedTotalMin ? `–${args.estimatedTotalMax}` : ""}（最終以平台結帳為準）` : ""}\n- 目前狀態：待執行，還沒真的下單、未扣款\n- 下一步：${ORDER_NOT_PLACED_NOTE}狀態變更會持續通知你，送達會告訴你「餐點到了」並提醒取餐，未確認拿到前會再提醒，避免忘記拿。`,
  };
}

// ---------------------------------------------------------------- actions

export const Actions = {
  getBootstrap: defineAction({
    description:
      "Loads preferences, notification settings, cart, orders, chat history and catalog metadata in one call.",
    request: z.object({}),
    response: z.object({
      preferences: preferencesSchema,
      notifySettings: notifySettingsSchema,
      wishlist: z.object({
        items: z.array(cartItemSchema),
        count: z.number(),
      }),
      orders: z.array(orderSchema),
      chatMessages: z.array(
        z.object({
          id: z.number(),
          role: z.enum(["user", "assistant"]),
          content: z.string(),
          dishes: z.array(dishSchema),
          shops: z.array(shopSchema),
          links: z.array(chatLinkSchema).default([]),
          createdAt: z.string(),
        }),
      ),
      cuisines: z.array(z.string()),
      allergens: z.array(z.string()),
      learnedPreferences: z.array(learnedPreferenceSchema),
      learningStatus: learningStatusSchema,
      paymentMethodOptions: z.array(z.string()),
      hardLimitOptions: z.array(z.string()),
      flavorOptions: z.array(z.string()),
      portionOptions: z.array(z.string()),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [preferences, notifySettings, wishlist, orders, learned, messages] =
        await Promise.all([
          loadPreferences(ctx),
          loadNotifySettings(ctx),
          loadCart(ctx),
          loadOrders(ctx),
          loadLearned(ctx),
          db
            .select()
            .from(schema.chatMessages)
            .orderBy(asc(schema.chatMessages.id)),
        ]);
      return {
        preferences,
        notifySettings,
        wishlist,
        orders,
        chatMessages: messages.slice(-60).map((m) => {
          const payload = parseChatPayload(m.dishIds);
          return {
            id: m.id,
            role: m.role,
            content:
              m.role === "assistant"
                ? scrubAssistantText(m.content)
                : m.content,
            // Historical cards that now hit a hard limit / allergen (or have
            // unknown hard-limit ingredients) are no longer surfaced.
            dishes: payload.dishIds
              .map((id) => dishById(id))
              .filter((d): d is Dish => d != null)
              .filter((d) => isRecommendable(d, preferences))
              .map((d) => toDishOut(d, preferences)),
            shops: payload.shops.filter((shop) => {
              if (
                preferences.hardLimits.some((term) =>
                  hardTermInText(term, shop.name),
                )
              ) {
                return false;
              }
              if (shop.matchedDish == null) return true;
              const matched = dishById(shop.matchedDish.id);
              return matched != null && isRecommendable(matched, preferences);
            }),
            links: payload.links,
            createdAt: m.createdAt.toISOString(),
          };
        }),
        learnedPreferences: learned.map(learnedOut),
        learningStatus: await loadLearningStatus(ctx),
        paymentMethodOptions: [...PAYMENT_METHOD_OPTIONS, PAYMENT_ASK_EACH_TIME],
        cuisines: [...CUISINES],
        allergens: [...ALLERGENS],
        hardLimitOptions: [...HARD_LIMIT_OPTIONS],
        flavorOptions: [...FLAVOR_OPTIONS],
        portionOptions: [...PORTION_OPTIONS],
      };
    },
  }),

  searchPlaces: defineAction({
    description:
      "Searches real place names via Open-Meteo geocoding so the user can pick their region.",
    request: z.object({ query: z.string().trim().min(1).max(60) }),
    response: z.object({
      places: z.array(
        z.object({
          name: z.string(),
          detail: z.string(),
          lat: z.number(),
          lon: z.number(),
          tz: z.string().nullable(),
        }),
      ),
      error: z.string().nullable(),
    }),
    async handler(_ctx, args) {
      try {
        const url =
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(args.query)}` +
          `&count=8&language=zh&format=json`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          results?: Array<{
            name: string;
            latitude: number;
            longitude: number;
            timezone?: string;
            country?: string;
            admin1?: string;
            admin2?: string;
          }>;
        };
        return {
          places: (data.results ?? []).map((r) => ({
            name: r.name,
            detail: [r.admin2, r.admin1, r.country]
              .filter(Boolean)
              .join(" · "),
            lat: r.latitude,
            lon: r.longitude,
            tz: r.timezone ?? null,
          })),
          error: null,
        };
      } catch (e) {
        return {
          places: [],
          error: `地點搜尋失敗：${e instanceof Error ? e.message : "未知錯誤"}`,
        };
      }
    },
  }),

  setRegion: defineAction({
    description:
      "Saves the region the user selected or authorized, used for weather and recommendations.",
    request: z.object({
      name: z.string().trim().min(1).max(80),
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      tz: z.string().max(60).nullable(),
      mode: z.enum(["manual", "granted"]),
    }),
    response: z.object({ preferences: preferencesSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await loadPreferences(ctx);
      const values = {
        id: 1,
        cuisines: JSON.stringify(existing.cuisines),
        dislikes: existing.dislikes,
        allergens: JSON.stringify(existing.allergens),
        dietary: existing.dietary,
        budget: existing.budget,
        mealTimes: JSON.stringify(existing.mealTimes),
        frequentLocations: JSON.stringify(existing.frequentLocations),
        useWeather: existing.useWeather ? 1 : 0,
        useLocation: 1,
        useHistory: existing.useHistory ? 1 : 0,
        regionName: args.name,
        regionLat: args.lat,
        regionLon: args.lon,
        regionTz: args.tz,
        locationMode: args.mode,
        // Manual region choice is not a device locate: drop the last
        // located address so it is never reused as a fixed address.
        currentAddress: null,
        locatedAt: null,
        contextLabel: existing.contextLabel,
        hardLimits: JSON.stringify(existing.hardLimits),
        flavorPreferences: JSON.stringify(existing.flavorPreferences),
        portion: existing.portion,
        onboardingCompleted: existing.onboardingCompleted ? 1 : 0,
        updatedAt: new Date(),
      };
      await db
        .insert(schema.preferences)
        .values(values)
        .onConflictDoUpdate({ target: schema.preferences.id, set: values });
      ctx.invalidateQueries();
      return { preferences: await loadPreferences(ctx) };
    },
  }),

  locateRegion: defineAction({
    description:
      "Sets the user's current position from a fresh browser geolocation fix (requested on every open and again at order time): reverse-geocodes the coordinates to a region name and street address (OpenStreetMap Nominatim) and saves them as the current location for weather, prediction, proactive prompts and that order's delivery location. Each locate overwrites the previous one — there is no fixed delivery address to pre-set.",
    request: z.object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      tz: z.string().max(60).nullable(),
    }),
    response: z.object({
      preferences: preferencesSchema,
      regionName: z.string(),
      address: z.string().nullable(),
      locatedAt: z.string(),
    }),
    async handler(ctx, args) {
      // Reverse-geocode to a region name + street address for the
      // delivery-location confirmation; coordinates alone still drive
      // weather, so a lookup failure never blocks locating (the final
      // confirmation then asks for manual entry).
      let name = "目前位置";
      let address: string | null = null;
      try {
        const url =
          `https://nominatim.openstreetmap.org/reverse?lat=${args.lat}&lon=${args.lon}` +
          `&format=json&accept-language=zh-TW&zoom=18&addressdetails=1`;
        const res = await fetch(url, {
          headers: { "User-Agent": "PredictiveFoodAgent/1.0" },
        });
        if (res.ok) {
          const data = (await res.json()) as {
            address?: Record<string, string | undefined>;
          };
          const a = data.address ?? {};
          const city = a.city ?? a.county ?? a.state ?? a.town ?? "";
          // Taiwan districts arrive as city_district/district, or as
          // town （中壢區） under a city （桃園市） at street zoom.
          const district =
            a.city_district ??
            a.district ??
            (a.town && a.town !== city ? a.town : "");
          const composed = `${city}${district && district !== city ? district : ""}`;
          if (composed) name = composed;
          // Full located address: city/district/里/路/門牌， deduped.
          // Locating cannot know 樓層/房號 — final confirmation asks.
          const parts: string[] = [];
          for (const part of [
            city,
            district,
            a.suburb ?? a.neighbourhood ?? a.village ?? "",
            a.road ?? a.pedestrian ?? "",
            a.house_number
              ? a.house_number.endsWith("號")
                ? a.house_number
                : `${a.house_number}號`
              : "",
          ]) {
            if (part && !parts.some((p) => p === part || part.startsWith(p)))
              parts.push(part);
          }
          const full = parts.join("");
          if (full) address = full;
        }
      } catch {
        // keep "目前位置" / no address; manual entry is the fallback
      }
      const locatedAt = new Date();
      const db = ctx.db<typeof schema>();
      const existing = await loadPreferences(ctx);
      const values = {
        id: 1,
        cuisines: JSON.stringify(existing.cuisines),
        dislikes: existing.dislikes,
        allergens: JSON.stringify(existing.allergens),
        dietary: existing.dietary,
        budget: existing.budget,
        mealTimes: JSON.stringify(existing.mealTimes),
        frequentLocations: JSON.stringify(existing.frequentLocations),
        useWeather: existing.useWeather ? 1 : 0,
        useLocation: 1,
        useHistory: existing.useHistory ? 1 : 0,
        regionName: name,
        regionLat: args.lat,
        regionLon: args.lon,
        regionTz: args.tz,
        locationMode: "granted" as const,
        // This locate's address replaces the previous one every time.
        currentAddress: address,
        locatedAt,
        contextLabel: existing.contextLabel,
        hardLimits: JSON.stringify(existing.hardLimits),
        flavorPreferences: JSON.stringify(existing.flavorPreferences),
        portion: existing.portion,
        onboardingCompleted: existing.onboardingCompleted ? 1 : 0,
        updatedAt: new Date(),
      };
      await db
        .insert(schema.preferences)
        .values(values)
        .onConflictDoUpdate({ target: schema.preferences.id, set: values });
      ctx.invalidateQueries();
      return {
        preferences: await loadPreferences(ctx),
        regionName: name,
        address,
        locatedAt: locatedAt.toISOString(),
      };
    },
  }),

  setLocationMode: defineAction({
    description:
      "Turns location use on or off; turning it off stops weather-by-region and location-based ranking.",
    request: z.object({ mode: z.enum(["manual", "off"]) }),
    response: z.object({ preferences: preferencesSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await loadPreferences(ctx);
      const values = {
        id: 1,
        cuisines: JSON.stringify(existing.cuisines),
        dislikes: existing.dislikes,
        allergens: JSON.stringify(existing.allergens),
        dietary: existing.dietary,
        budget: existing.budget,
        mealTimes: JSON.stringify(existing.mealTimes),
        frequentLocations: JSON.stringify(existing.frequentLocations),
        useWeather: existing.useWeather ? 1 : 0,
        useLocation: args.mode === "off" ? 0 : 1,
        useHistory: existing.useHistory ? 1 : 0,
        regionName: existing.regionName,
        regionLat: existing.regionLat,
        regionLon: existing.regionLon,
        regionTz: existing.regionTz,
        locationMode: args.mode,
        currentAddress: args.mode === "off" ? null : existing.currentAddress,
        locatedAt:
          args.mode === "off"
            ? null
            : existing.locatedAt
              ? new Date(existing.locatedAt)
              : null,
        contextLabel: existing.contextLabel,
        hardLimits: JSON.stringify(existing.hardLimits),
        flavorPreferences: JSON.stringify(existing.flavorPreferences),
        portion: existing.portion,
        onboardingCompleted: existing.onboardingCompleted ? 1 : 0,
        updatedAt: new Date(),
      };
      await db
        .insert(schema.preferences)
        .values(values)
        .onConflictDoUpdate({ target: schema.preferences.id, set: values });
      ctx.invalidateQueries();
      return { preferences: await loadPreferences(ctx) };
    },
  }),

  getWeather: defineAction({
    description:
      "Returns current real weather for the user's selected region from Open-Meteo, cached for 10 minutes; force=true refreshes immediately (used when the system is opened so rain is noticed right away).",
    request: z.object({ force: z.boolean().default(false) }),
    response: z.object({
      weather: weatherSchema.nullable(),
      error: z.string().nullable(),
      regionName: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      if (prefs.locationMode === "off" || !prefs.useLocation) {
        return {
          weather: null,
          error: "位置使用已關閉，開啟後即可顯示所在區域天氣。",
          regionName: prefs.regionName,
        };
      }
      const { weather, error } = await fetchWeather(ctx, prefs, args.force);
      return { weather, error, regionName: prefs.regionName };
    },
  }),

  getPrediction: defineAction({
    description:
      "Shop-first prediction: fetches real nearby foodpanda shops around the user's location (distance first, delivery-available only), ranks them by hard/soft limits, learned preferences, predicted meal time and weather, and returns concrete shops with distance and reasons. If live shop data is unavailable it says so instead of guessing a generic dish.",
    request: z.object({
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59),
      forceShops: z.boolean().default(false),
    }),
    response: z.object({
      period: periodSchema,
      periodLabel: z.string(),
      predictedMeal: z.object({
        period: periodSchema,
        label: z.string(),
        time: z.string(),
        basis: z.string(),
      }),
      dish: dishSchema.nullable(),
      alternatives: z.array(dishSchema),
      shops: z.array(shopSchema),
      shopData: shopDataSchema,
      confidence: z.number(),
      confidenceBasis: z.string(),
      factors: z.array(z.string()),
      excludedCount: z.number(),
      unknownCount: z.number(),
      learningStatus: learningStatusSchema,
      aiAnalysis: aiAnalysisSchema,
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      const zoned = zonedNow(prefs, args.hour, args.minute);
      const period = mealPeriodForTime(prefs, zoned.hour, zoned.minute);
      const { weather } =
        prefs.locationMode !== "off" && prefs.useLocation
          ? await fetchWeather(ctx, prefs, false)
          : { weather: null };
      const predicted = predictMeal(prefs, zoned.hour, zoned.minute);
      const { scored, unknownDishes, excluded, orderCount } =
        await scoreDishes(ctx, prefs, predicted.period, weather);
      // Shop-first: concrete nearby foodpanda shops, distance first.
      const { result: shopResult, shopData } = await loadNearbyShops(
        ctx,
        prefs,
        args.forceShops,
      );
      const shops = await rankShops(
        ctx,
        prefs,
        predicted.period,
        weather,
        scored,
        shopResult,
        6,
      );
      const top = scored[0];
      const second = scored[1];
      const { confidence, confidenceBasis } = confidenceFor(
        prefs,
        weather,
        orderCount,
        top?.score,
        second?.score,
      );

      const factors: string[] = [
        `目前時段：${PERIOD_LABELS[period]}`,
        predicted.period === "breakfast"
          ? "餐別過濾：早餐只推早餐類（早餐店/蛋餅/吐司/飯糰/粥/豆漿）"
          : `餐別過濾：${PERIOD_LABELS[predicted.period]}只推${PERIOD_LABELS[predicted.period]}類店家`,
      ];
      if (weather && prefs.useWeather) {
        factors.push(
          `天氣：${weather.description} ${Math.round(weather.temp)}°C（${prefs.regionName ?? "所選區域"}）`,
        );
      }
      if (prefs.hardLimits.length > 0) {
        factors.push(`硬限制已排除：${prefs.hardLimits.join("、")}`);
      }
      if (prefs.cuisines.length > 0) {
        factors.push(`喜歡的料理：${prefs.cuisines.join("、")}`);
      }
      if (prefs.budget != null) factors.push(`預算：NT$${prefs.budget} 以內`);
      if (prefs.contextLabel) factors.push(`目前情境：${prefs.contextLabel}`);
      factors.push(
        orderCount > 0 ? `歷史紀錄：${orderCount} 筆訂餐意圖` : "歷史紀錄：尚無",
      );
      if (shopData.status === "ok") {
        factors.push(
          `附近 foodpanda 店家：即時查詢，距離優先${shopData.nearbyCount != null ? `（周邊共 ${shopData.nearbyCount} 家）` : ""}`,
        );
      }
      const learnedRows = (await loadLearned(ctx)).filter(learnedActive);
      if (learnedRows.length > 0) {
        factors.push(
          `學到的偏好：${learnedRows.slice(0, 3).map((r) => r.label).join("；")}`,
        );
      }
      const learningStatus = await loadLearningStatus(ctx);
      factors.push(`學習狀態：${learningStatus.basis}`);
      if (learningStatus.level === "insufficient") {
        factors.push(
          "參考數據不足：改以 AI 網路分析即時附近店家（評分/評價數/距離/CP值/天氣/餐別）推薦",
        );
      }
      const aiAnalysis = await aiNetworkAnalysis(ctx, {
        shops,
        periodLabel: PERIOD_LABELS[predicted.period],
        weather,
        prefs,
        status: learningStatus,
      });

      return {
        period,
        periodLabel: PERIOD_LABELS[period],
        predictedMeal: {
          period: predicted.period,
          label: PERIOD_LABELS[predicted.period],
          time: predicted.time,
          basis: predicted.basis,
        },
        dish: top ? toDishOut(top.dish, prefs, top.score, top.reasons) : null,
        alternatives: scored
          .slice(1, 4)
          .map((s) => toDishOut(s.dish, prefs, s.score, s.reasons)),
        shops,
        shopData,
        confidence,
        confidenceBasis,
        factors,
        excludedCount: excluded,
        unknownCount: unknownDishes.length,
        learningStatus,
        aiAnalysis,
      };
    },
  }),

  setContext: defineAction({
    description:
      "Saves where the user currently is (在家 / 在公司 / 外出中 / null), used for proactive-recommendation timing and dish fit.",
    request: z.object({
      contextLabel: z.enum(["在家", "在公司", "外出中"]).nullable(),
    }),
    response: z.object({ preferences: preferencesSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await loadPreferences(ctx);
      const values = {
        id: 1,
        cuisines: JSON.stringify(existing.cuisines),
        dislikes: existing.dislikes,
        allergens: JSON.stringify(existing.allergens),
        dietary: existing.dietary,
        budget: existing.budget,
        mealTimes: JSON.stringify(existing.mealTimes),
        frequentLocations: JSON.stringify(existing.frequentLocations),
        useWeather: existing.useWeather ? 1 : 0,
        useLocation: existing.useLocation ? 1 : 0,
        useHistory: existing.useHistory ? 1 : 0,
        regionName: existing.regionName,
        regionLat: existing.regionLat,
        regionLon: existing.regionLon,
        regionTz: existing.regionTz,
        locationMode: existing.locationMode,
        contextLabel: args.contextLabel,
        hardLimits: JSON.stringify(existing.hardLimits),
        flavorPreferences: JSON.stringify(existing.flavorPreferences),
        portion: existing.portion,
        onboardingCompleted: existing.onboardingCompleted ? 1 : 0,
        updatedAt: new Date(),
      };
      await db
        .insert(schema.preferences)
        .values(values)
        .onConflictDoUpdate({ target: schema.preferences.id, set: values });
      ctx.invalidateQueries();
      return { preferences: await loadPreferences(ctx) };
    },
  }),

  getProactivePrompt: defineAction({
    description:
      "Periodic check: decides whether to proactively ask '要不要叫外送' now, from saved-region timezone, predicted meal time, weather (rain is its own trigger), at-home context, preferences and history. Asking for a meal only stops once the user confirms they ate, completed an order, or declined that meal; until then checks re-remind at the configured interval (reminderDue) respecting DND, daily cap and cooldown. Returns next-check schedule, trigger reasons and meal-confirmation state so UI and the external periodic task can show/act on them.",
    request: z.object({
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59),
      forceShops: z.boolean().default(false),
      // True on first open: bypass the weather cache so rain that just
      // started is seen immediately instead of up to 10 minutes late.
      refreshWeather: z.boolean().default(false),
      // Periodic-task callers pass true so the prompt is recorded for
      // daily-cap / cooldown / reminder spacing; pure UI peeks may pass
      // false. Defaults true: showing the card counts as asking.
      recordPrompt: z.boolean().default(true),
    }),
    response: z.object({
      shouldAsk: z.boolean(),
      // True when an external periodic task should actually notify now
      // (first ask for this meal/trigger, or an unconfirmed-meal
      // re-reminder after the check interval). UI shows the card
      // whenever shouldAsk, even between reminders.
      reminderDue: z.boolean(),
      mealConfirmation: z
        .object({
          status: z.enum(["eaten", "ordered", "declined", "snoozed"]),
          source: z.string(),
          confirmedAt: z.string(),
          snoozeUntil: z.string().nullable(),
        })
        .nullable(),
      schedule: z.object({
        timezoneUsed: z.string(),
        localTime: z.string(),
        checkIntervalMinutes: z.number(),
        nextCheckAt: z.string(),
        nextCheckLabel: z.string(),
        promptsToday: z.number(),
        dailyLimit: z.number(),
        cooldownMinutes: z.number(),
        cooldownUntil: z.string().nullable(),
        triggerReasons: z.array(z.string()),
      }),
      blockedReason: z.string().nullable(),
      rainy: z.boolean(),
      trigger: z.enum(["rain", "meal_time"]).nullable(),
      situation: z.string(),
      predictedMeal: z.object({
        period: periodSchema,
        label: z.string(),
        time: z.string(),
        basis: z.string(),
      }),
      dish: dishSchema.nullable(),
      alternatives: z.array(dishSchema),
      shops: z.array(shopSchema),
      shopData: shopDataSchema,
      confidence: z.number(),
      confidenceBasis: z.string(),
      quickReplies: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      const notify = await loadNotifySettings(ctx);
      const { weather } =
        prefs.locationMode !== "off" && prefs.useLocation
          ? await fetchWeather(ctx, prefs, args.refreshWeather)
          : { weather: null };
      const zoned = zonedNow(prefs, args.hour, args.minute);
      const predicted = predictMeal(prefs, zoned.hour, zoned.minute);
      const nowMin = zoned.hour * 60 + zoned.minute;
      const mealConfirmation = await loadMealConfirmation(
        ctx,
        zoned.dateKey,
        predicted.period,
      );
      const promptState = await loadPromptState(ctx);
      const promptsToday =
        promptState.promptDate === zoned.dateKey ? promptState.promptCount : 0;
      const rainy =
        weather != null &&
        (weather.category === "rain" ||
          weather.category === "thunder" ||
          (weather.precipitation ?? 0) > 0);
      // Rain trigger (user report 2026-12-17 15:46: raining, at home, and
      // the system never asked). The old gate only asked inside a narrow
      // per-meal notify window, so a rainy afternoon fell between lunch
      // and dinner and stayed silent. Rain now asks on its own when it is
      // near any meal window, in the afternoon-tea / pre-dinner stretch
      // (14:00–17:30), or while the user is at home during waking hours —
      // still respecting the master switch, per-meal switch and DND.
      const nearMealWindow = PERIOD_ORDER.some((p) => {
        const diff = mealDiff(prefs, p, nowMin);
        const w = MEAL_WINDOWS[p];
        return diff >= -w.before && diff <= w.after;
      });
      const afternoonTea = nowMin >= 14 * 60 && nowMin <= 17 * 60 + 30;
      const atHome = prefs.contextLabel === "在家";
      const rainTrigger =
        rainy &&
        (nearMealWindow ||
          afternoonTea ||
          (atHome && nowMin >= 6 * 60 && nowMin < 24 * 60));
      const situationParts = [
        weather
          ? `${prefs.regionName ?? "你所在區域"}現在${weather.description} ${Math.round(weather.temp)}°C`
          : null,
        prefs.contextLabel ? `你${prefs.contextLabel}` : null,
        rainTrigger && afternoonTea && !nearMealWindow
          ? `下午茶/晚餐前下雨，提早問你${PERIOD_LABELS[predicted.period]}想吃什麼`
          : `接近預測的${PERIOD_LABELS[predicted.period]}時間（${predicted.time}）`,
      ].filter(Boolean);
      const situation = situationParts.join("、");

      const { scored, orderCount } = await scoreDishes(
        ctx,
        prefs,
        predicted.period,
        weather,
      );
      const { result: shopResult, shopData } = await loadNearbyShops(
        ctx,
        prefs,
        args.forceShops,
      );
      const shops = await rankShops(
        ctx,
        prefs,
        predicted.period,
        weather,
        scored,
        shopResult,
        4,
      );
      const top = scored[0];
      const second = scored[1];
      const { confidence, confidenceBasis } = confidenceFor(
        prefs,
        weather,
        orderCount,
        top?.score,
        second?.score,
      );

      // Timing gate: master switch, per-meal switch/time, do-not-disturb.
      // Normal asking runs 60 min before to 120 min after the meal's
      // notify time. A rain trigger (above) bypasses that clock window —
      // raining at home or in the afternoon-tea stretch is itself a good
      // moment to ask — but never bypasses the switches or DND, and the
      // reason is always returned so the UI can show why it stayed quiet.
      let blockedReason: string | null = null;
      const mealSetting = notify.meals[predicted.period];
      if (!prefs.onboardingCompleted) {
        blockedReason =
          "起始設定尚未完成（只設定硬限制，軟限制之後自動學習），完成後才會主動詢問與推薦。";
      } else if (!notify.enabled) {
        blockedReason = rainy
          ? "外面在下雨，但主動推薦被關閉了，所以我沒有主動問你要不要吃飯。開啟後，下雨在家或接近用餐時間我就會主動問你。"
          : "主動推薦被關閉了。開啟後，我會在適當的時間、天氣與預測用餐時間主動問你要不要吃飯。";
      } else if (inDndWindow(nowMin, notify.dndStart, notify.dndEnd)) {
        blockedReason = rainy
          ? `外面在下雨，但現在是勿擾時間（${notify.dndStart}–${notify.dndEnd}），所以先不打擾你。`
          : `現在是勿擾時間（${notify.dndStart}–${notify.dndEnd}），不打擾你。`;
      } else if (!mealSetting.enabled) {
        blockedReason = `${PERIOD_LABELS[predicted.period]}的主動推薦已關閉，所以${rainy ? "即使下雨也" : ""}先不主動詢問。`;
      } else if (!rainTrigger) {
        const askAt = minutesOf(mealSetting.time);
        if (nowMin < askAt - 60 || nowMin > askAt + 120) {
          blockedReason = `還沒到${PERIOD_LABELS[predicted.period]}的主動詢問時間（${mealSetting.time} 前後），先不打擾。`;
        }
      }
      if (!top && !blockedReason) {
        blockedReason =
          "目前沒有符合你硬限制、過敏原與偏好的餐點，先不主動推薦。";
      }
      if (!blockedReason && shopData.status === "ok" && shops.length === 0) {
        // Meal-period gate found no suitable shop (e.g. breakfast time
        // but no breakfast shop open nearby): stay quiet rather than
        // proactively pushing a hotpot/late-night shop.
        blockedReason =
          predicted.period === "breakfast"
            ? "附近目前可外送的早餐類店家裡，沒有符合你硬限制與偏好的，先不主動推薦，也不會拿火鍋或宵夜店充數。"
            : `附近目前可外送的${PERIOD_LABELS[predicted.period]}類店家裡，沒有符合你硬限制與偏好的，先不主動推薦。`;
      }

      // Meal-confirmation gate (user rule): asking for this meal stops
      // only when the user confirmed they ate, completed an order, or
      // explicitly declined this meal. Snooze pauses until its time.
      const now = new Date();
      if (!blockedReason && mealConfirmation) {
        const label = PERIOD_LABELS[predicted.period];
        if (mealConfirmation.status === "eaten") {
          blockedReason = `你已確認吃過${label}了，這一餐不會再問你。`;
        } else if (mealConfirmation.status === "ordered") {
          blockedReason = `你這一餐（${label}）已經訂餐了，不會再問你要不要叫外送。`;
        } else if (mealConfirmation.status === "declined") {
          blockedReason = `你已表示這一餐（${label}）不要叫外送，這一餐先不打擾。`;
        } else if (
          mealConfirmation.status === "snoozed" &&
          mealConfirmation.snoozeUntil != null &&
          mealConfirmation.snoozeUntil.getTime() > now.getTime()
        ) {
          blockedReason = `你說晚點再問，${label}的詢問先暫停，時間到若還沒確認吃過會再提醒。`;
        }
      }
      // Daily cap + cooldown between distinct prompts. The same
      // meal/trigger prompt re-showing (unconfirmed meal) is a reminder,
      // spaced by the check interval, not a new counted prompt.
      const triggerKind = rainTrigger ? "rain" : "meal_time";
      const promptKey = `${zoned.dateKey}|${predicted.period}|${triggerKind}`;
      const samePrompt = promptState.lastPromptKey === promptKey;
      let cooldownUntil: Date | null = null;
      if (!blockedReason && !samePrompt) {
        if (promptsToday >= notify.dailyLimit) {
          blockedReason = `今天已主動詢問 ${promptsToday} 次，達到每日上限（${notify.dailyLimit} 次），先不打擾；你想吃的時候直接跟我說。`;
        } else if (
          promptState.lastPromptAt != null &&
          now.getTime() - promptState.lastPromptAt.getTime() <
            notify.cooldownMinutes * 60_000
        ) {
          cooldownUntil = new Date(
            promptState.lastPromptAt.getTime() +
              notify.cooldownMinutes * 60_000,
          );
          blockedReason = `剛問過不久，冷卻中（${notify.cooldownMinutes} 分鐘內不重複打擾）；若還沒確認吃過，冷卻後會再提醒。`;
        }
      }
      let reminderDue = false;
      let promptsTodayAfter = promptsToday;
      if (!blockedReason) {
        const sinceLast =
          promptState.lastPromptAt == null
            ? Number.POSITIVE_INFINITY
            : now.getTime() - promptState.lastPromptAt.getTime();
        reminderDue =
          !samePrompt || sinceLast >= notify.checkIntervalMinutes * 60_000;
        if (args.recordPrompt && reminderDue) {
          promptsTodayAfter = samePrompt ? promptsToday : promptsToday + 1;
          const db = ctx.db<typeof schema>();
          const values = {
            id: 1,
            enabled: notify.enabled ? 1 : 0,
            meals: JSON.stringify(notify.meals),
            dndStart: notify.dndStart,
            dndEnd: notify.dndEnd,
            checkIntervalMinutes: notify.checkIntervalMinutes,
            dailyLimit: notify.dailyLimit,
            cooldownMinutes: notify.cooldownMinutes,
            lastPromptAt: now,
            lastPromptKey: promptKey,
            promptDate: zoned.dateKey,
            promptCount: promptsTodayAfter,
            updatedAt: now,
          };
          await db
            .insert(schema.notifySettings)
            .values(values)
            .onConflictDoUpdate({
              target: schema.notifySettings.id,
              set: values,
            });
        }
      }
      const nextCheck = new Date(
        now.getTime() + notify.checkIntervalMinutes * 60_000,
      );
      const nextCheckZoned = (() => {
        if (!prefs.regionTz) return null;
        try {
          return new Intl.DateTimeFormat("zh-TW", {
            timeZone: prefs.regionTz,
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          }).format(nextCheck);
        } catch {
          return null;
        }
      })();
      const triggerReasons = [
        rainy ? "下雨" : null,
        atHome ? "在家" : null,
        nearMealWindow
          ? `接近${PERIOD_LABELS[predicted.period]}時間`
          : afternoonTea
            ? "下午茶/晚餐前時段"
            : null,
        mealConfirmation == null
          ? `尚未確認吃過${PERIOD_LABELS[predicted.period]}`
          : mealConfirmation.status === "snoozed"
            ? "晚點再問時間已到，仍未確認用餐"
            : null,
      ].filter((x): x is string => x != null);

      return {
        shouldAsk: blockedReason === null,
        reminderDue,
        mealConfirmation: mealConfirmationOut(mealConfirmation),
        schedule: {
          timezoneUsed: zoned.timezoneUsed,
          localTime: `${String(zoned.hour).padStart(2, "0")}:${String(zoned.minute).padStart(2, "0")}`,
          checkIntervalMinutes: notify.checkIntervalMinutes,
          nextCheckAt: nextCheck.toISOString(),
          nextCheckLabel: nextCheckZoned ?? nextCheck.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
          promptsToday: promptsTodayAfter,
          dailyLimit: notify.dailyLimit,
          cooldownMinutes: notify.cooldownMinutes,
          cooldownUntil: cooldownUntil?.toISOString() ?? null,
          triggerReasons,
        },
        blockedReason,
        rainy,
        trigger: (blockedReason === null
          ? rainTrigger
            ? "rain"
            : "meal_time"
          : null) as "rain" | "meal_time" | null,
        situation:
          rainy && prefs.contextLabel === "在家"
            ? `${situation}，下雨天在家不用出門淋雨，正適合叫外送`
            : rainy
              ? `${situation}，下雨天先幫你想好吃什麼`
              : situation,
        predictedMeal: {
          period: predicted.period,
          label: PERIOD_LABELS[predicted.period],
          time: predicted.time,
          basis: predicted.basis,
        },
        dish: top ? toDishOut(top.dish, prefs, top.score, top.reasons) : null,
        alternatives: scored
          .slice(1, 3)
          .map((sc) => toDishOut(sc.dish, prefs, sc.score, sc.reasons)),
        shops,
        shopData,
        confidence,
        confidenceBasis,
        quickReplies: ["要叫外送", "我吃過了", "換一個", "晚點再問", "這一餐不要"],
      };
    },
  }),

  getRecommendations: defineAction({
    description:
      "Shop-first recommendations: real nearby foodpanda shops around the user's location, distance first and delivery-available only, ranked by hard/soft limits, learned preferences, time and weather, each with distance and reasons. Meal-period gate: breakfast time only breakfast shops/items, lunch/dinner/late-night likewise (judged from the user's usual meal times); the drink cuisine only lists real drink/tea/coffee shops, with a labelled fallback only when none nearby is open. Predicted dish types are secondary. Hard-limit shops/dishes are excluded; if live shop data is unavailable it is reported honestly, never replaced with virtual shops.",
    request: z.object({
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59).default(0),
      cuisine: z.string().max(20).nullable().default(null),
      forceShops: z.boolean().default(false),
    }),
    response: z.object({
      shops: z.array(shopSchema),
      shopData: shopDataSchema,
      dishes: z.array(dishSchema),
      unknownDishes: z.array(dishSchema),
      excludedCount: z.number(),
      periodLabel: z.string(),
      gateNote: z.string(),
      learningStatus: learningStatusSchema,
      aiAnalysis: aiAnalysisSchema,
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      const zoned = zonedNow(prefs, args.hour, args.minute);
      const period = mealPeriodForTime(prefs, zoned.hour, zoned.minute);
      const { weather } =
        prefs.locationMode !== "off" && prefs.useLocation
          ? await fetchWeather(ctx, prefs, false)
          : { weather: null };
      // Explicit cuisine browsing is the user's own choice and bypasses
      // the meal-period gate; the default list is period-gated.
      const { scored, unknownDishes, excluded } = await scoreDishes(
        ctx,
        prefs,
        period,
        weather,
        args.cuisine == null,
      );
      const matches = (dish: Dish) =>
        args.cuisine == null || dish.cuisine === args.cuisine;
      const { result: nearbyResult, shopData } = await loadNearbyShops(
        ctx,
        prefs,
        args.forceShops,
      );
      // Browsing 飲料 searches wide (480) like a drink request in
      // chat: the nearest-96 list can miss open drink shops, and
      // 「飲料店都沒開」may only be claimed after the wide search.
      let shopResult = nearbyResult;
      let drinkSearched = nearbyResult?.shops.length ?? 0;
      let drinkWideOk = false;
      if (
        args.cuisine === "飲料" &&
        prefs.locationMode !== "off" &&
        prefs.useLocation &&
        prefs.regionLat != null &&
        prefs.regionLon != null
      ) {
        try {
          const wide = await fetchNearbyShops(
            prefs.regionLat,
            prefs.regionLon,
            480,
          );
          const byCode = new Map(wide.shops.map((s) => [s.code, s]));
          for (const s of nearbyResult?.shops ?? []) {
            if (!byCode.has(s.code)) byCode.set(s.code, s);
          }
          const merged = [...byCode.values()].sort(
            (a, b) =>
              (a.distanceKm ?? Number.POSITIVE_INFINITY) -
              (b.distanceKm ?? Number.POSITIVE_INFINITY),
          );
          shopResult = { ...wide, shops: merged };
          drinkSearched = merged.length;
          drinkWideOk = true;
        } catch {
          // Keep the nearest list; gateNote scope stays honest.
        }
      }
      const cuisineIntent: CategoryIntent | null =
        args.cuisine === "飲料"
          ? {
              id: "drink",
              label: "飲料",
              item: "飲料",
              dishId: null,
              cuisineKeywords: ["飲料", "飲品", "冷飲", "咖啡", "茶飲", "果汁", "手搖"],
              nameKeywords: ["茶飲", "茶屋", "茶坊", "茶行", "紅茶", "奶茶", "冷飲", "飲料", "手搖", "果汁", "咖啡"],
            }
          : args.cuisine === "早餐"
            ? {
                id: "breakfast",
                label: "早餐",
                item: "早餐",
                dishId: null,
                cuisineKeywords: ["早餐", "三明治", "吐司", "粥"],
                nameKeywords: [
                  "早餐",
                  "早午餐",
                  "蛋餅",
                  "蔥抓餅",
                  "豆漿",
                  "飯糰",
                  "吐司",
                  "三明治",
                  "粥",
                  "燒餅",
                ],
              }
            : null;
      const shops = await rankShops(
        ctx,
        prefs,
        period,
        weather,
        scored,
        shopResult,
        12,
        args.cuisine,
        cuisineIntent,
        null,
        { periodGate: args.cuisine == null },
      );
      const gateNote =
        args.cuisine === "飲料"
          ? shops.some((s) => s.fallbackNote != null)
            ? drinkWideOk
              ? `擴大查了附近 ${drinkSearched} 家目前可外送的店，真的沒有營業中的飲料/茶飲/咖啡店，才改推下面附帶賣飲料的早餐/正餐店（已標示實際分類），要不要點由你決定。`
              : `擴大查詢未完成，只查了附近 ${drinkSearched} 家目前可外送的店，這個範圍內沒有營業中的飲料/茶飲/咖啡店，才改推下面附帶賣飲料的早餐/正餐店（已標示實際分類），要不要點由你決定。`
            : drinkWideOk
              ? `擴大查了附近 ${drinkSearched} 家目前可外送的店，飲料只推飲料/茶飲/咖啡店，不推早餐、火鍋、宵夜等附帶賣飲料的店。`
              : `只查了附近 ${drinkSearched} 家目前可外送的店，飲料只推飲料/茶飲/咖啡店，不推早餐、火鍋、宵夜等附帶賣飲料的店。`
          : args.cuisine != null
            ? `你選了「${args.cuisine}」篩選，依你的選擇顯示，不套用餐別過濾。`
            : period === "breakfast"
              ? "現在是早餐時段（依你的常用餐時間判斷），只推早餐類店家（早餐店/蛋餅/吐司/飯糰/粥/豆漿），不推火鍋、晚餐或宵夜店。"
              : `現在是${PERIOD_LABELS[period]}時段（依你的常用餐時間判斷），只推${PERIOD_LABELS[period]}類店家。`;
      const learningStatus = await loadLearningStatus(ctx);
      const aiAnalysis =
        args.cuisine == null
          ? await aiNetworkAnalysis(ctx, {
              shops,
              periodLabel: PERIOD_LABELS[period],
              weather,
              prefs,
              status: learningStatus,
            })
          : null;
      return {
        shops,
        shopData,
        learningStatus,
        aiAnalysis,
        dishes: scored
          .filter((sc) => matches(sc.dish))
          .map((sc) => toDishOut(sc.dish, prefs, sc.score, sc.reasons)),
        // Unknown hard-limit ingredients: shown separately with a warning,
        // never in the ranked recommendations.
        unknownDishes: unknownDishes
          .filter(matches)
          .map((dish) => toDishOut(dish, prefs)),
        excludedCount: excluded,
        periodLabel: PERIOD_LABELS[period],
        gateNote,
      };
    },
  }),

  saveHardLimits: defineAction({
    description:
      "Onboarding step 1: saves hard limits (foods/ingredients the user absolutely will not eat), allergens and dietary restrictions before any soft-limit preference. With prefill=true it only fills an empty, not-yet-completed setup and never overwrites the user's own confirmed list.",
    request: z.object({
      hardLimits: z.array(z.string().trim().min(1).max(20)).max(30),
      allergens: z.array(z.string().max(20)).max(20).nullable().default(null),
      dietary: z.string().max(100).nullable().default(null),
      prefill: z.boolean().default(false),
    }),
    response: z.object({ preferences: preferencesSchema }),
    async handler(ctx, args) {
      const existing = await loadPreferences(ctx);
      if (
        args.prefill &&
        (existing.onboardingCompleted || existing.hardLimits.length > 0)
      ) {
        return { preferences: existing };
      }
      const preferences = await savePreferenceValues(
        ctx,
        preferenceValues(existing, {
          hardLimits: JSON.stringify([...new Set(args.hardLimits)]),
          allergens:
            args.allergens == null
              ? JSON.stringify(existing.allergens)
              : JSON.stringify(args.allergens),
          dietary: args.dietary ?? existing.dietary,
        }),
      );
      return { preferences };
    },
  }),

  completeOnboarding: defineAction({
    description:
      "Completes onboarding with HARD LIMITS ONLY (user decision 2026-12-18: soft limits are not set up front). Any soft-limit fields sent are ignored and stored empty; soft preferences are learned from each order, accept/reject feedback and satisfaction, and while the record is thin recommendations use AI network analysis over live nearby shops. Recommendations, prediction and proactive prompts only start after this.",
    request: z.object({
      hardLimits: z.array(z.string().trim().min(1).max(20)).max(30),
      allergens: z.array(z.string().max(20)).max(20),
      dietary: z.string().max(100),
      cuisines: z.array(z.string().max(20)).max(20),
      dislikes: z.string().max(200),
      flavorPreferences: z.array(z.string().max(20)).max(20),
      budget: z.number().int().min(0).max(100000).nullable(),
      portion: z.string().max(20),
    }),
    response: z.object({ preferences: preferencesSchema }),
    async handler(ctx, args) {
      const existing = await loadPreferences(ctx);
      const preferences = await savePreferenceValues(
        ctx,
        preferenceValues(existing, {
          hardLimits: JSON.stringify([...new Set(args.hardLimits)]),
          allergens: JSON.stringify(args.allergens),
          dietary: args.dietary,
          // Soft limits are NOT set at onboarding (user decision): store
          // empty and learn from orders/feedback instead. Budget keeps
          // the NT$200 default until the user changes it in preferences.
          cuisines: JSON.stringify([]),
          dislikes: "",
          flavorPreferences: JSON.stringify([]),
          budget: existing.budget,
          portion: "",
          onboardingCompleted: 1,
        }),
      );
      return { preferences };
    },
  }),

  savePreferences: defineAction({
    description:
      "Saves hard limits and soft-limit preferences separately (hard limits always win) plus personalization toggles, from the preferences page.",
    request: z.object({
      cuisines: z.array(z.string().max(20)).max(20),
      dislikes: z.string().max(200),
      allergens: z.array(z.string().max(20)).max(20),
      dietary: z.string().max(100),
      budget: z.number().int().min(0).max(100000).nullable(),
      mealTimes: mealTimesSchema,
      frequentLocations: z.array(z.string().max(40)).max(10),
      useWeather: z.boolean(),
      useLocation: z.boolean(),
      useHistory: z.boolean(),
      hardLimits: z.array(z.string().trim().min(1).max(20)).max(30),
      flavorPreferences: z.array(z.string().max(20)).max(20),
      portion: z.string().max(20),
      paymentMethod: z.string().max(40).nullable().default(null),
    }),
    response: z.object({ preferences: preferencesSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await loadPreferences(ctx);
      if (
        args.paymentMethod != null &&
        args.paymentMethod !== PAYMENT_ASK_EACH_TIME &&
        !concretePaymentMethod(args.paymentMethod)
      ) {
        throw new Error("不好意思，付款方式選項不正確，請重新選擇，謝謝。");
      }
      const values = {
        id: 1,
        cuisines: JSON.stringify(args.cuisines),
        dislikes: args.dislikes,
        allergens: JSON.stringify(args.allergens),
        dietary: args.dietary,
        budget: args.budget,
        mealTimes: JSON.stringify(args.mealTimes),
        frequentLocations: JSON.stringify(args.frequentLocations),
        useWeather: args.useWeather ? 1 : 0,
        useLocation: args.useLocation ? 1 : 0,
        useHistory: args.useHistory ? 1 : 0,
        regionName: existing.regionName,
        regionLat: existing.regionLat,
        regionLon: existing.regionLon,
        regionTz: existing.regionTz,
        locationMode: args.useLocation
          ? existing.locationMode === "off"
            ? ("manual" as const)
            : existing.locationMode
          : ("off" as const),
        contextLabel: existing.contextLabel,
        hardLimits: JSON.stringify([...new Set(args.hardLimits)]),
        flavorPreferences: JSON.stringify(args.flavorPreferences),
        portion: args.portion,
        paymentMethod: args.paymentMethod,
        onboardingCompleted: existing.onboardingCompleted ? 1 : 0,
        updatedAt: new Date(),
      };
      await db
        .insert(schema.preferences)
        .values(values)
        .onConflictDoUpdate({ target: schema.preferences.id, set: values });
      ctx.invalidateQueries();
      return { preferences: await loadPreferences(ctx) };
    },
  }),

  saveNotifySettings: defineAction({
    description:
      "Saves the periodic proactive-check schedule: master switch, per-meal ask times, do-not-disturb window, check interval, daily prompt cap and cooldown between distinct prompts.",
    request: z.object({
      enabled: z.boolean(),
      meals: z.object({
        breakfast: notifyMealSchema,
        lunch: notifyMealSchema,
        dinner: notifyMealSchema,
        lateNight: notifyMealSchema,
      }),
      dndStart: z.string().max(5).nullable(),
      dndEnd: z.string().max(5).nullable(),
      checkIntervalMinutes: z.number().int().min(5).max(240).default(30),
      dailyLimit: z.number().int().min(1).max(12).default(3),
      cooldownMinutes: z.number().int().min(0).max(720).default(120),
    }),
    response: z.object({ notifySettings: notifySettingsSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const promptState = await loadPromptState(ctx);
      const values = {
        id: 1,
        enabled: args.enabled ? 1 : 0,
        meals: JSON.stringify(args.meals),
        dndStart: args.dndStart,
        dndEnd: args.dndEnd,
        checkIntervalMinutes: args.checkIntervalMinutes,
        dailyLimit: args.dailyLimit,
        cooldownMinutes: args.cooldownMinutes,
        lastPromptAt: promptState.lastPromptAt,
        lastPromptKey: promptState.lastPromptKey,
        promptDate: promptState.promptDate,
        promptCount: promptState.promptCount,
        updatedAt: new Date(),
      };
      await db
        .insert(schema.notifySettings)
        .values(values)
        .onConflictDoUpdate({ target: schema.notifySettings.id, set: values });
      ctx.invalidateQueries();
      return { notifySettings: await loadNotifySettings(ctx) };
    },
  }),

  addToWishlist: defineAction({
    description:
      "Adds a predicted dish type to the want-to-eat list. Dishes containing a hard-limit ingredient or user allergen are rejected outright; unknown-ingredient dishes need hardLimitConfirmed / allergenConfirmed after the warning.",
    request: z.object({
      dishId: z.string().min(1).max(60),
      qty: z.number().int().min(1).max(20).default(1),
      allergenConfirmed: z.boolean().default(false),
      hardLimitConfirmed: z.boolean().default(false),
    }),
    response: z.object({
      wishlist: z.object({
        items: z.array(cartItemSchema),
        count: z.number(),
      }),
    }),
    async handler(ctx, args) {
      const dish = dishById(args.dishId);
      if (!dish) throw new Error("找不到這道餐點");
      const prefs = await loadPreferences(ctx);
      assertRestrictionGate([dish], prefs, {
        allergenConfirmed: args.allergenConfirmed,
        hardLimitConfirmed: args.hardLimitConfirmed,
      });
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.cartItems)
        .where(eq(schema.cartItems.dishId, args.dishId));
      const row = existing[0];
      if (row) {
        await db
          .update(schema.cartItems)
          .set({ qty: Math.min(99, row.qty + args.qty) })
          .where(eq(schema.cartItems.id, row.id));
      } else {
        await db
          .insert(schema.cartItems)
          .values({ dishId: args.dishId, qty: args.qty });
      }
      ctx.invalidateQueries();
      return { wishlist: await loadCart(ctx) };
    },
  }),

  updateWishlistItem: defineAction({
    description: "Changes a cart item's quantity or note; quantity 0 removes it.",
    request: z.object({
      id: z.number().int().positive(),
      qty: z.number().int().min(0).max(99),
      note: z.string().max(100).default(""),
    }),
    response: z.object({
      wishlist: z.object({
        items: z.array(cartItemSchema),
        count: z.number(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.qty === 0) {
        await db
          .delete(schema.cartItems)
          .where(eq(schema.cartItems.id, args.id));
      } else {
        await db
          .update(schema.cartItems)
          .set({ qty: args.qty, note: args.note })
          .where(eq(schema.cartItems.id, args.id));
      }
      ctx.invalidateQueries();
      return { wishlist: await loadCart(ctx) };
    },
  }),

  clearWishlist: defineAction({
    description: "Empties the cart.",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.cartItems);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveOrderIntent: defineAction({
    description:
      "Creates an order record from the wishlist only after the final confirmation step: items/qty/shop/channel, payment method and the delivery location from that order's fresh locate (address shown, 門牌/樓層 confirmed; manual entry only when locating failed — no fixed address) shown, editable, explicit 確認無誤 (finalConfirmed) with a chosen payment method; unset payment method or unconfirmed delivery location is refused with guidance, never charged directly. The order stays inside this system and is not sent to any restaurant.",
    request: z.object({
      channel: channelSchema,
      note: z.string().max(200).default(""),
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59).default(0),
      confirmed: z.literal(true),
      allergenConfirmed: z.boolean().default(false),
      hardLimitConfirmed: z.boolean().default(false),
      finalConfirmed: z.boolean().default(false),
      paymentMethod: z.string().max(40).nullable().default(null),
      deliveryAddress: z.string().trim().max(120).nullable().default(null),
      deliveryDetail: z.string().trim().max(60).default(""),
      deliveryLat: z.number().min(-90).max(90).nullable().default(null),
      deliveryLon: z.number().min(-180).max(180).nullable().default(null),
    }),
    response: z.object({ order: orderSchema }),
    async handler(ctx, args) {
      if (!args.finalConfirmed) {
        throw new Error(
          "不好意思，最後一步要先確認付款方式以及要點的品項有要修改嗎：請在最後確認畫面檢查品項、數量與店家/通路，可修改數量或刪除，確認無誤後再建立訂餐請求，謝謝。",
        );
      }
      const cart = await loadCart(ctx);
      if (cart.items.length === 0) throw new Error("想吃清單是空的，無法儲存訂餐意圖");
      const prefs = await loadPreferences(ctx);
      const paymentMethod =
        concretePaymentMethod(args.paymentMethod) ??
        concretePaymentMethod(prefs.paymentMethod);
      if (!paymentMethod) {
        throw new Error(
          "不好意思，付款方式尚未設定，我不會直接扣款。請先在最後確認畫面選付款方式，或到「偏好」頁設定預設付款方式，再確認無誤建立訂餐請求，謝謝。",
        );
      }
      assertRestrictionGate(
        cart.items
          .map((i) => dishById(i.dish.id))
          .filter((d): d is Dish => d != null),
        prefs,
        {
          allergenConfirmed: args.allergenConfirmed,
          hardLimitConfirmed: args.hardLimitConfirmed,
        },
      );
      const delivery = resolveDelivery(prefs, args);
      if (!delivery.address) throw new Error(DELIVERY_REQUIRED_ERROR);
      const { weather } =
        prefs.locationMode !== "off" && prefs.useLocation
          ? await fetchWeather(ctx, prefs, false)
          : { weather: null };
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.orders)
        .values({
          code: "PENDING",
          status: "confirmed",
          statusUpdatedAt: new Date(),
          notifiedStatus: "confirmed",
          total: 0,
          channel: args.channel,
          deliveryAddress: delivery.address,
          deliveryDetail: delivery.detail,
          deliveryLat: delivery.lat,
          deliveryLon: delivery.lon,
          regionName: prefs.regionName,
          weatherDesc: weather?.description ?? null,
          weatherTemp: weather?.temp ?? null,
          mealPeriod: mealPeriodForTime(
            prefs,
            zonedNow(prefs, args.hour, args.minute).hour,
            zonedNow(prefs, args.hour, args.minute).minute,
          ),
          note: `${args.note ? `${args.note}｜` : ""}已最後確認品項、付款方式與外送位置｜付款方式：${paymentMethod}（不直接扣款，平台結帳時需你授權）｜外送位置（依當次定位）：${delivery.label}`,
          paymentMethod,
        })
        .returning();
      if (!inserted) throw new Error("訂餐意圖儲存失敗");
      const now = new Date();
      const code = `PFA-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(inserted.id).padStart(4, "0")}`;
      await db
        .update(schema.orders)
        .set({ code })
        .where(eq(schema.orders.id, inserted.id));
      for (const item of cart.items) {
        await db.insert(schema.orderItems).values({
          orderId: inserted.id,
          dishId: item.dish.id,
          name: item.dish.name,
          cuisine: item.dish.cuisine,
          price: 0,
          qty: item.qty,
        });
      }
      await db.delete(schema.cartItems);
      // Learn from the actual order: cuisine, portion, budget, meal time
      // and context. Evidence accumulates; single orders stay tentative.
      const zoned = zonedNow(prefs, args.hour, args.minute);
      const period = mealPeriodForTime(prefs, zoned.hour, zoned.minute);
      const timeLabel = `${String(zoned.hour).padStart(2, "0")}:${String(zoned.minute).padStart(2, "0")}`;
      await learnPreference(
        ctx,
        "meal_time",
        `${period}|${timeLabel}`,
        "訂餐意圖紀錄",
        prefs,
      );
      const smallCount = cart.items
        .filter((i) => i.dish.portionSize === "small")
        .reduce((sum, i) => sum + i.qty, 0);
      const largeCount = cart.items
        .filter((i) => i.dish.portionSize === "large")
        .reduce((sum, i) => sum + i.qty, 0);
      if (smallCount > largeCount)
        await learnPreference(ctx, "portion", "小份", "訂餐意圖紀錄", prefs);
      else if (largeCount > smallCount)
        await learnPreference(ctx, "portion", "大份", "訂餐意圖紀錄", prefs);
      const rainyOrder =
        weather != null &&
        (weather.category === "rain" || weather.category === "thunder");
      for (const item of cart.items) {
        await learnPreference(
          ctx,
          "cuisine_like",
          item.dish.cuisine,
          "訂餐意圖紀錄",
          prefs,
        );
        if (rainyOrder && prefs.contextLabel === "在家") {
          await learnPreference(
            ctx,
            "context_cuisine",
            `下雨天在家|${item.dish.cuisine}`,
            "訂餐意圖紀錄（天氣/情境）",
            prefs,
          );
        } else if (prefs.contextLabel) {
          await learnPreference(
            ctx,
            "context_cuisine",
            `${prefs.contextLabel}|${item.dish.cuisine}`,
            "訂餐意圖紀錄（情境）",
            prefs,
          );
        }
      }
      await saveMealConfirmation(ctx, {
        dateKey: zoned.dateKey,
        period,
        status: "ordered",
        source: "儲存訂餐意圖",
      });
      ctx.invalidateQueries();
      const orders = await loadOrders(ctx);
      const order = orders.find((o) => o.id === inserted.id);
      if (!order) throw new Error("訂餐意圖儲存後讀取失敗");
      return { order };
    },
  }),

  createDirectOrder: defineAction({
    description:
      "Confirm-to-order with mandatory final confirmation: pressing 確定 first opens the final-confirmation sheet （確認付款方式以及要點的品項有要修改嗎 — items/customization/qty/shop/estimated total/payment method plus the delivery location from a fresh locate at order time — located address shown, 門牌/樓層 confirmed, manual entry only when locating fails, never a fixed pre-set address — editable qty/customization, delete/add items); only finalConfirmed=true with a chosen paymentMethod creates the order request Muse executes, entering order tracking immediately — the user is never dumped into foodpanda to tap through themselves (platform links are secondary source-viewing only). Meal budget defaults to NT$200 incl. delivery fee; an over-budget estimate needs explicit overBudgetConfirmed agreement. Until official API/payment approval the status is honest （待 Muse 瀏覽器執行，需平台登入/依當次定位確認外送位置（門牌/樓層）/總價與付款授權）, never a fake platform success — pressing 確定 is not yet an order and nothing is charged; hard-limit items are rejected and unknown-ingredient items need explicit confirmation. Confirming an order never overwrites a feedback-learned drink sweetness （太甜→無糖 has highest priority).",
    request: z.object({
      shopCode: z.string().trim().min(1).max(60),
      shopName: z.string().trim().min(1).max(80),
      shopUrl: z.string().trim().min(1).max(300),
      itemName: z.string().trim().min(1).max(40),
      dishId: z.string().trim().max(60).nullable().default(null),
      categoryLabel: z.string().trim().min(1).max(20),
      sweetness: z.string().trim().max(10).nullable().default(null),
      ice: z.string().trim().max(10).nullable().default(null),
      size: z.string().trim().max(10).nullable().default(null),
      portion: z.string().trim().max(10).nullable().default(null),
      spicy: z.string().trim().max(10).nullable().default(null),
      qty: z.number().int().min(1).max(20).default(1),
      note: z.string().trim().max(120).default(""),
      estimatedTotalMin: z.number().int().min(0).max(100000).nullable().default(null),
      estimatedTotalMax: z.number().int().min(0).max(100000).nullable().default(null),
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59).default(0),
      confirmed: z.literal(true),
      allergenConfirmed: z.boolean().default(false),
      hardLimitConfirmed: z.boolean().default(false),
      overBudgetConfirmed: z.boolean().default(false),
      finalConfirmed: z.boolean().default(false),
      paymentMethod: z.string().max(40).nullable().default(null),
      deliveryAddress: z.string().trim().max(120).nullable().default(null),
      deliveryDetail: z.string().trim().max(60).default(""),
      deliveryLat: z.number().min(-90).max(90).nullable().default(null),
      deliveryLon: z.number().min(-180).max(180).nullable().default(null),
      extraItems: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(40),
            qty: z.number().int().min(1).max(20),
          }),
        )
        .max(10)
        .default([]),
    }),
    response: z.object({
      order: orderSchema,
      shopUrl: z.string(),
      summary: z.string(),
      duplicate: z.boolean(),
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      if (!resolveDelivery(prefs, args).address)
        throw new Error(DELIVERY_REQUIRED_ERROR);
      return createOrderRequest(ctx, prefs, args);
    },
  }),

  updateIntentStatus: defineAction({
    description:
      "Execution-chain status update for an order request Muse executes in the browser on the platform (official API/payment not yet approved): confirmed （待執行） -> to_platform （執行中） -> submitted （已在平台送出， record platformOrderCode) -> preparing （製作中） -> delivering （外送中） -> delivered （已送達： notify '餐點到了' then ask satisfaction) / completed / cancelled. Set executionNote to say exactly where execution is blocked (e.g. 等待使用者確認總價/付款授權/平台登入） instead of implying success; clear it with empty string once unblocked. Every change timestamps statusUpdatedAt and becomes a pending notification (getOrderNotifications) relayed to the user exactly once. Backward transitions are rejected so a submitted order can never silently revert.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum([
        "confirmed",
        "to_platform",
        "submitted",
        "preparing",
        "delivering",
        "delivered",
        "completed",
        "cancelled",
      ]),
      executionNote: z.string().trim().max(200).optional(),
      platformOrderCode: z.string().trim().max(60).optional(),
    }),
    response: z.object({
      orders: z.array(orderSchema),
      notification: z.object({
        orderId: z.number(),
        code: z.string(),
        status: z.string(),
        message: z.string(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, args.id));
      const order = rows[0];
      if (!order) throw new Error("不好意思，找不到這筆訂餐請求。");
      const FLOW = [
        "confirmed",
        "to_platform",
        "submitted",
        "preparing",
        "delivering",
        "delivered",
        "completed",
      ];
      if (order.status === "cancelled" && args.status !== "cancelled")
        throw new Error("這筆訂餐請求已取消，不能再變更狀態。");
      if (
        args.status !== "cancelled" &&
        FLOW.indexOf(args.status) < FLOW.indexOf(order.status)
      )
        throw new Error(
          `不好意思，狀態不能倒退（目前：${ORDER_STATUS_LABELS[order.status] ?? order.status}）。`,
        );
      const now = new Date();
      await db
        .update(schema.orders)
        .set({
          status: args.status,
          statusUpdatedAt: now,
          ...(args.status === "delivered" && !order.deliveredAt
            ? { deliveredAt: now }
            : {}),
          ...(args.executionNote !== undefined
            ? { executionNote: args.executionNote }
            : args.status === "submitted" ||
                args.status === "delivered" ||
                args.status === "cancelled"
              ? { executionNote: "" }
              : {}),
          ...(args.platformOrderCode
            ? { platformOrderCode: args.platformOrderCode }
            : {}),
        })
        .where(eq(schema.orders.id, args.id));
      ctx.invalidateQueries();
      const orders = await loadOrders(ctx);
      const updated = orders.find((o) => o.id === args.id);
      if (!updated) throw new Error("狀態更新後讀取失敗");
      return {
        orders,
        notification: {
          orderId: updated.id,
          code: updated.code,
          status: updated.status,
          message: updated.statusMessage,
        },
      };
    },
  }),

  getOrderNotifications: defineAction({
    description:
      "Pending order-status notifications for the periodic check to relay to the user in chat: every status change not yet notified (待執行/執行中/已送出/製作中/外送中/已送達「餐點到了」/已取消， plus where execution is blocked), each with a ready-to-send polite bullet message; after relaying call acknowledgeOrderNotification so each change is told exactly once. Also returns pickupReminders: delivered orders whose pickup is still unconfirmed 10+ minutes after delivery (re-remind every 15 minutes via acknowledgePickupReminder) so the meal is not forgotten — reminders stop once the user confirms pickup (confirmPickup) or rates satisfaction. Also returns active orders still awaiting execution so the executor can pick them up (one execution per code, never duplicate).",
    request: z.object({}),
    response: z.object({
      notifications: z.array(
        z.object({
          orderId: z.number(),
          code: z.string(),
          status: z.string(),
          message: z.string(),
          satisfactionPending: z.boolean(),
          deliveredAt: z.string().nullable(),
        }),
      ),
      pickupReminders: z.array(
        z.object({
          orderId: z.number(),
          code: z.string(),
          shopName: z.string().nullable(),
          itemsLabel: z.string(),
          deliveredAt: z.string().nullable(),
          deliveredMinutesAgo: z.number().nullable(),
          message: z.string(),
        }),
      ),
      awaitingExecution: z.array(
        z.object({
          orderId: z.number(),
          code: z.string(),
          shopName: z.string().nullable(),
          shopUrl: z.string().nullable(),
          itemsLabel: z.string(),
          customization: z.string(),
          estimatedTotalMin: z.number().nullable(),
          estimatedTotalMax: z.number().nullable(),
          // Delivery location from that order's locate （門牌/樓層
          // confirmed); null on older orders — re-locate at execution
          // time and confirm, never ask for a fixed address.
          deliveryAddress: z.string().nullable(),
          deliveryDetail: z.string(),
          deliveryLat: z.number().nullable(),
          deliveryLon: z.number().nullable(),
          executionNote: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx) {
      await mergeDuplicateOrders(ctx);
      const orders = await loadOrders(ctx);
      return {
        notifications: orders
          .filter((o) => o.notificationPending)
          .map((o) => ({
            orderId: o.id,
            code: o.code,
            status: o.status,
            message: o.statusMessage,
            satisfactionPending: o.satisfactionPending,
            deliveredAt: o.deliveredAt,
          })),
        pickupReminders: orders
          .filter((o) => o.pickupReminderDue)
          .map((o) => ({
            orderId: o.id,
            code: o.code,
            shopName: o.shopName,
            itemsLabel: o.items.map((i) => `${i.name} ×${i.qty}`).join("、"),
            deliveredAt: o.deliveredAt,
            deliveredMinutesAgo: o.deliveredMinutesAgo,
            message: `不好意思提醒你：餐點到了（${o.shopName ? `${o.shopName}｜` : ""}${o.items.map((i) => `${i.name} ×${i.qty}`).join("、")}），已送達約 ${o.deliveredMinutesAgo ?? "?"} 分鐘，還沒確認取餐，請記得拿餐點，謝謝。拿到後請回覆「我拿到餐點了」，我就不會再提醒；吃完再告訴我好吃嗎。`,
          })),
        awaitingExecution: orders
          .filter((o) => o.status === "confirmed" || o.status === "to_platform")
          .map((o) => ({
            orderId: o.id,
            code: o.code,
            shopName: o.shopName,
            shopUrl: o.shopUrl,
            itemsLabel: o.items.map((i) => `${i.name} ×${i.qty}`).join("、"),
            customization: o.customization,
            estimatedTotalMin: o.estimatedTotalMin,
            estimatedTotalMax: o.estimatedTotalMax,
            deliveryAddress: o.deliveryAddress,
            deliveryDetail: o.deliveryDetail,
            deliveryLat: o.deliveryLat,
            deliveryLon: o.deliveryLon,
            executionNote: o.executionNote,
            createdAt: o.createdAt,
          })),
      };
    },
  }),

  mergeDuplicateOrders: defineAction({
    description:
      "Merges duplicate active order requests (same shop/item/customization/qty, e.g. from double-pressing 確定）: keeps the earliest execution id and cancels the rest with a clear note, so only one ever executes and the user is never double-ordered.",
    request: z.object({}),
    response: z.object({
      mergedOrderIds: z.array(z.number()),
      orders: z.array(orderSchema),
    }),
    async handler(ctx) {
      const mergedOrderIds = await mergeDuplicateOrders(ctx);
      return { mergedOrderIds, orders: await loadOrders(ctx) };
    },
  }),

  acknowledgeOrderNotification: defineAction({
    description:
      "Marks one order status as already told to the user, so the periodic check relays each status change (including 餐點到了） exactly once.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.string().trim().min(1).max(30),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, args.id));
      const order = rows[0];
      if (!order) throw new Error("不好意思，找不到這筆訂餐請求。");
      if (order.status === args.status) {
        await db
          .update(schema.orders)
          .set({ notifiedStatus: args.status })
          .where(eq(schema.orders.id, args.id));
        ctx.invalidateQueries();
      }
      return { ok: true };
    },
  }),

  confirmPickup: defineAction({
    description:
      "User confirms they actually took the delivered meal （我拿到餐點了）: stops pickup reminders for that order and moves it to satisfaction. If the order was still delivering/preparing/submitted, confirming pickup also records it as delivered now. Status is never faked before this user confirmation.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      order: orderSchema,
      note: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, args.id));
      const order = rows[0];
      if (!order) throw new Error("不好意思，找不到這筆訂餐請求。");
      if (order.status === "cancelled")
        throw new Error("不好意思，這筆訂餐請求已取消。");
      const now = new Date();
      await db
        .update(schema.orders)
        .set({
          pickupConfirmedAt: order.pickupConfirmedAt ?? now,
          ...(order.status === "submitted" ||
          order.status === "preparing" ||
          order.status === "delivering"
            ? {
                status: "delivered" as const,
                statusUpdatedAt: now,
                deliveredAt: order.deliveredAt ?? now,
              }
            : {}),
        })
        .where(eq(schema.orders.id, args.id));
      ctx.invalidateQueries();
      const orders = await loadOrders(ctx);
      const updated = orders.find((o) => o.id === args.id);
      if (!updated) throw new Error("取餐確認後讀取失敗");
      return {
        order: updated,
        note: "謝謝你確認拿到餐點，我不會再提醒取餐了。吃完請告訴我好吃嗎？我會依回饋修正下一次推薦。",
      };
    },
  }),

  acknowledgePickupReminder: defineAction({
    description:
      "Marks a pickup reminder as relayed to the user, so the periodic check re-reminds at most every 15 minutes until pickup or satisfaction is confirmed.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.orders)
        .set({ pickupRemindedAt: new Date() })
        .where(eq(schema.orders.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addIntentToWishlist: defineAction({
    description:
      "Adds all items from a past order back into the cart, applying the same hard-limit and allergen gate as addToCart.",
    request: z.object({
      orderId: z.number().int().positive(),
      allergenConfirmed: z.boolean().default(false),
      hardLimitConfirmed: z.boolean().default(false),
    }),
    response: z.object({
      wishlist: z.object({
        items: z.array(cartItemSchema),
        count: z.number(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const items = await db
        .select()
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, args.orderId));
      if (items.length === 0) throw new Error("找不到這筆訂餐意圖的品項");
      const prefs = await loadPreferences(ctx);
      assertRestrictionGate(
        items
          .map((i) => dishById(i.dishId))
          .filter((d): d is Dish => d != null),
        prefs,
        {
          allergenConfirmed: args.allergenConfirmed,
          hardLimitConfirmed: args.hardLimitConfirmed,
        },
      );
      for (const item of items) {
        if (!dishById(item.dishId)) continue;
        const existing = await db
          .select()
          .from(schema.cartItems)
          .where(eq(schema.cartItems.dishId, item.dishId));
        const row = existing[0];
        if (row) {
          await db
            .update(schema.cartItems)
            .set({ qty: Math.min(99, row.qty + item.qty) })
            .where(eq(schema.cartItems.id, row.id));
        } else {
          await db
            .insert(schema.cartItems)
            .values({ dishId: item.dishId, qty: item.qty });
        }
      }
      ctx.invalidateQueries();
      return { wishlist: await loadCart(ctx) };
    },
  }),

  recordFeedback: defineAction({
    description:
      "Records accept / swap / reject feedback on a recommended dish (with an optional reason) for preference learning. One rejection is weak evidence only; 'today only' reasons never become long-term preferences.",
    request: z.object({
      dishId: z.string().min(1).max(60),
      action: z.enum(["accepted", "swapped", "rejected"]),
      reason: z
        .enum(["too_spicy", "portion_too_much", "too_expensive", "today_only", "avoid_cuisine"])
        .nullable()
        .default(null),
    }),
    response: z.object({
      learnedPreferences: z.array(learnedPreferenceSchema),
      note: z.string(),
    }),
    async handler(ctx, args) {
      const dish = dishById(args.dishId);
      if (!dish) throw new Error("找不到這道餐點");
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      let note = "";
      if (args.action === "accepted") {
        await learnPreference(ctx, "cuisine_like", dish.cuisine, "接受推薦", prefs);
        if (dish.spicy >= 2)
          await learnPreference(ctx, "flavor", "辣", "接受推薦", prefs);
        note = `我記下了：你接受了${dish.cuisine}料理的推薦，之後會多考慮這類。`;
      } else if (args.reason === "today_only") {
        note = "好，這只是今天的需求，我不會記成長期偏好。";
      } else if (args.reason === "too_spicy") {
        await learnPreference(ctx, "flavor", "清淡", "拒絕原因：太辣", prefs);
        note = "我記下了：你偏好清淡、不要太辣（可在偏好頁修改或刪除）。";
      } else if (args.reason === "portion_too_much") {
        await learnPreference(ctx, "portion", "小份", "拒絕原因：份量太多", prefs);
        note = "我記下了：你通常吃比較少，之後優先挑份量小一點的。";
      } else if (args.reason === "too_expensive") {
        await learnPreference(ctx, "budget", "平價優先", "拒絕原因：太貴", prefs);
        note = "我記下了：你偏好平價優先，之後在平台搜尋時會提醒你先看價格。";
      } else if (args.reason === "avoid_cuisine") {
        // Explicit long-term statement: count it as strong evidence.
        for (let i = 0; i < 3; i += 1) {
          await learnPreference(ctx, "cuisine_avoid", dish.cuisine, "明確表示少推薦這類", prefs);
        }
        note = `我記下了：之後少推薦${dish.cuisine}料理（軟限制，可在偏好頁刪除）。`;
      } else {
        await learnPreference(
          ctx,
          "cuisine_avoid",
          dish.cuisine,
          args.action === "swapped" ? "換掉推薦" : "拒絕推薦",
          prefs,
        );
        note =
          "先記下這次的選擇；只拒絕一次不會當成永久討厭，累積多次才會降低這類料理的推薦。";
      }
      ctx.invalidateQueries();
      return {
        learnedPreferences: (await loadLearned(ctx)).map(learnedOut),
        note,
      };
    },
  }),

  confirmMeal: defineAction({
    description:
      "Records the per-meal eaten confirmation: eaten （我吃過了） / ordered / declined （這一餐不要） stop asking for that meal; snoozed （晚點再問） pauses then re-reminds if still unconfirmed. 'Eaten' also teaches the usual meal time (saved-region timezone).",
    request: z.object({
      period: periodSchema,
      status: z.enum(["eaten", "ordered", "declined", "snoozed"]),
      snoozeMinutes: z.number().int().min(5).max(240).default(30),
      hour: z.number().int().min(0).max(23).default(12),
      minute: z.number().int().min(0).max(59).default(0),
    }),
    response: z.object({
      mealConfirmation: z.object({
        status: z.enum(["eaten", "ordered", "declined", "snoozed"]),
        source: z.string(),
        confirmedAt: z.string(),
        snoozeUntil: z.string().nullable(),
      }),
      note: z.string(),
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      const zoned = zonedNow(prefs, args.hour, args.minute);
      const row = await saveMealConfirmation(ctx, {
        dateKey: zoned.dateKey,
        period: args.period,
        status: args.status,
        source: "使用者在對話確認",
        snoozeMinutes: args.snoozeMinutes,
      });
      const label = PERIOD_LABELS[args.period];
      let note = "";
      if (args.status === "eaten") {
        const timeLabel = `${String(zoned.hour).padStart(2, "0")}:${String(zoned.minute).padStart(2, "0")}`;
        await learnPreference(
          ctx,
          "meal_time",
          `${args.period}|${timeLabel}`,
          "確認吃過了",
          prefs,
        );
        note = `好，記下你吃過${label}了（${timeLabel}，依${zoned.timezoneUsed}），這一餐不會再問；這個時間也會用來學習你的常用餐時間。`;
      } else if (args.status === "ordered") {
        note = `好，這一餐（${label}）已訂餐，不會再問你要不要叫外送。`;
      } else if (args.status === "declined") {
        note = `好，這一餐（${label}）先不打擾你。想吃的時候直接跟我說。`;
      } else {
        note = `好，${args.snoozeMinutes} 分鐘後再問你；若還沒確認吃過${label}，我會再提醒。`;
      }
      ctx.invalidateQueries();
      const out = mealConfirmationOut(row);
      if (!out) throw new Error("用餐確認儲存失敗");
      return { mealConfirmation: out, note };
    },
  }),

  submitSatisfaction: defineAction({
    description:
      "Post-meal satisfaction for a delivered/completed order: rating, 好吃/普通/不喜歡， portion, price, reorder intent and reason. Learning concretely changes the next recommendation:「太甜」lowers learned drink sweetness one step （半糖→微糖）, strong negative feedback （超難喝/1–2 stars) goes straight to 無糖， the shop is demoted (shop_avoid, another same-category shop leads next time) and the item adjusted; the note states what will change next time. Learned rows are transparent and editable/deletable in preferences. It never relaxes a hard limit; a possible new hard limit from the reason is only suggested and needs explicit user confirmation via addHardLimit. Re-submitting edited feedback re-applies learning so a correction takes effect.",
    request: z.object({
      orderId: z.number().int().positive(),
      rating: z.number().int().min(1).max(5),
      label: z.enum(["好吃", "普通", "不喜歡"]).nullable().default(null),
      portion: z.enum(["剛好", "太多", "太少"]).nullable().default(null),
      price: z.enum(["划算", "合理", "太貴"]).nullable().default(null),
      reorder: z.enum(["會", "看情況", "不會"]).nullable().default(null),
      reason: z.string().trim().max(200).default(""),
    }),
    response: z.object({
      orders: z.array(orderSchema),
      learnedChanges: z.array(z.string()),
      suggestedHardLimit: z.string().nullable(),
      note: z.string(),
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, args.orderId));
      const order = rows[0];
      if (!order) throw new Error("找不到這筆訂單");
      if (order.status !== "delivered" && order.status !== "completed") {
        throw new Error(
          "這筆訂單還沒標記已送達。吃完後先把狀態改成「已送達」，再告訴我滿意度。",
        );
      }
      const alreadyRated = order.satisfactionRating != null;
      await db
        .update(schema.orders)
        .set({
          satisfactionRating: args.rating,
          satisfactionLabel: args.label,
          portionFeedback: args.portion,
          priceFeedback: args.price,
          reorderIntent: args.reorder,
          satisfactionReason: args.reason,
          satisfactionAt: new Date(),
          pickupConfirmedAt: order.pickupConfirmedAt ?? new Date(),
          status: "completed",
          statusUpdatedAt: new Date(),
          notifiedStatus: "completed",
        })
        .where(eq(schema.orders.id, args.orderId));
      // Eating this order settles that meal's confirmation too.
      {
        const zoned = zonedNow(prefs, 12, 0);
        await saveMealConfirmation(ctx, {
          dateKey: zoned.dateKey,
          period: (PERIOD_ORDER.includes(order.mealPeriod as MealPeriod)
            ? order.mealPeriod
            : "dinner") as MealPeriod,
          status: "eaten",
          source: "滿意度回饋（已吃完）",
        });
      }
      const items = await db
        .select()
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, args.orderId));
      // Feedback learning always applies (also on edited feedback), so
      //「太甜超難喝」really changes the next drink recommendation:
      // sweetness down to 無糖， this shop demoted, another shop leads.
      const feedback = await applyFeedbackLearning(ctx, prefs, {
        text: args.reason,
        rating: args.rating,
        label: args.label,
        reorder: args.reorder,
        portion: args.portion,
        price: args.price,
        shopName: order.shopName,
        items: items.map((i) => ({ name: i.name, cuisine: i.cuisine })),
        customization: order.customization,
        source: "吃完滿意度回饋",
      });
      const learnedChanges = feedback.learnedChanges;
      const ingredientMatch = args.reason.match(
        /(?:有|含|吃到|不要再吃|以後不要|不想再吃)(牛|鴨|芋頭|菇類|香菇|香菜|花生|蝦|蟹|豬肉|雞肉|雞蛋|牛奶|麩質|海鮮)/,
      );
      if (ingredientMatch?.[1]) {
        const term =
          ingredientMatch[1] === "香菇" ? "菇類" : ingredientMatch[1];
        // Soft dislike now; hard limit only if the user confirms the
        // suggestion returned below.
        const row = await learnPreference(
          ctx,
          "soft_dislike",
          term,
          "滿意度原因提到食材",
          prefs,
        );
        if (row && !learnedChanges.includes(row.label))
          learnedChanges.push(row.label);
      }
      // A reason naming an ingredient only SUGGESTS a hard limit; adding
      // it always needs the user's explicit confirmation, and existing
      // hard limits are never relaxed by satisfaction feedback.
      let suggestedHardLimit: string | null = null;
      const hardMatch = args.reason.match(
        /(?:有|含|吃到|不要再吃|以後不要|不想再吃)(牛|鴨|芋頭|菇類|香菇|香菜|花生|蝦|蟹|豬肉|雞肉|雞蛋|牛奶|麩質|海鮮)/,
      );
      if (hardMatch?.[1]) {
        const term = hardMatch[1] === "香菇" ? "菇類" : hardMatch[1];
        if (!prefs.hardLimits.some((t) => hardTermMatches(t, term)))
          suggestedHardLimit = term;
      }
      ctx.invalidateQueries();
      return {
        orders: await loadOrders(ctx),
        learnedChanges,
        suggestedHardLimit,
        note:
          learnedChanges.length > 0
            ? `謝謝你告訴我${alreadyRated ? "，滿意度已更新" : ""}。我學到了：${learnedChanges.join("；")}。${feedback.nextTimeNote ?? ""}這些是軟偏好，可在偏好頁修改或刪除；硬限制不會被滿意度放寬。`
            : "謝謝你告訴我，這次沒有需要調整的偏好。硬限制不會被滿意度放寬。",
      };
    },
  }),

  applyPendingFeedbackLearning: defineAction({
    description:
      "One-time repair after the feedback-learning upgrade: applies satisfaction feedback the user already gave (e.g.「太甜超難喝」1 star) that the old logic recorded without learning from — lowering drink sweetness to 無糖 and demoting that shop so the next drink recommendation changes shop and sweetness. Idempotent: feedback already reflected in learned preferences is skipped (a sweetness overwritten back to 半糖 by a later order confirmation counts as not reflected and is repaired to 無糖）, and it never relaxes hard limits.",
    request: z.object({}),
    response: z.object({
      applied: z.number(),
      notes: z.array(z.string()),
    }),
    async handler(ctx) {
      const prefs = await loadPreferences(ctx);
      if (!prefs.onboardingCompleted) return { applied: 0, notes: [] };
      const db = ctx.db<typeof schema>();
      const orders = await db
        .select()
        .from(schema.orders)
        .orderBy(desc(schema.orders.id));
      const notes: string[] = [];
      let applied = 0;
      for (const order of orders) {
        if (order.satisfactionRating == null) continue;
        const text = order.satisfactionReason ?? "";
        const fb = analyzeTasteFeedback({
          text,
          rating: order.satisfactionRating,
          label: order.satisfactionLabel,
          reorder: order.reorderIntent,
        });
        if (!fb.negative && !fb.tooSweet && !fb.notSweetEnough) continue;
        const learned = await loadLearned(ctx);
        const shopAvoided =
          order.shopName != null &&
          learned.some(
            (r) =>
              r.kind === "shop_avoid" &&
              shopMatchesLearned(order.shopName ?? "", r.value),
          );
        let sweetnessReflected = true;
        if (fb.tooSweet || fb.notSweetEnough) {
          const current =
            parseSweetness(order.customization) ?? "半糖";
          const target = adjustSweetness(
            current,
            fb.tooSweet ? "down" : "up",
            fb.strongNegative,
          );
          sweetnessReflected =
            learned.find((r) => r.kind === "drink_sweetness")?.value ===
            target;
        }
        if (sweetnessReflected && (shopAvoided || !fb.negative || !order.shopName))
          continue;
        const items = await db
          .select()
          .from(schema.orderItems)
          .where(eq(schema.orderItems.orderId, order.id));
        const feedback = await applyFeedbackLearning(ctx, prefs, {
          text,
          rating: order.satisfactionRating,
          label: order.satisfactionLabel,
          reorder: order.reorderIntent,
          portion: order.portionFeedback,
          price: order.priceFeedback,
          shopName: order.shopName,
          items: items.map((i) => ({ name: i.name, cuisine: i.cuisine })),
          customization: order.customization,
          source: "吃完滿意度回饋",
        });
        applied += 1;
        if (feedback.nextTimeNote) notes.push(feedback.nextTimeNote);
      }
      if (applied > 0) ctx.invalidateQueries();
      return { applied, notes };
    },
  }),

  addHardLimit: defineAction({
    description:
      "Adds one hard limit after explicit user confirmation (e.g. accepting a satisfaction-feedback suggestion). Never called automatically by learning.",
    request: z.object({
      term: z.string().trim().min(1).max(20),
      confirmed: z.literal(true),
    }),
    response: z.object({
      preferences: preferencesSchema,
      note: z.string(),
    }),
    async handler(ctx, args) {
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      if (prefs.hardLimits.includes(args.term)) {
        return {
          preferences: prefs,
          note: `「${args.term}」已經在你的硬限制裡了。`,
        };
      }
      const db = ctx.db<typeof schema>();
      const hardLimits = [...prefs.hardLimits, args.term];
      await db
        .update(schema.preferences)
        .set({ hardLimits: JSON.stringify(hardLimits), updatedAt: new Date() })
        .where(eq(schema.preferences.id, 1));
      ctx.invalidateQueries();
      return {
        preferences: await loadPreferences(ctx),
        note: `已加入硬限制：「${args.term}」之後絕對排除、永不推薦。`,
      };
    },
  }),

  updateLearnedPreference: defineAction({
    description:
      "Edits a learned preference's value from the preferences page (e.g. portion, flavor, budget).",
    request: z.object({
      id: z.number().int().positive(),
      value: z.string().trim().min(1).max(40),
    }),
    response: z.object({
      learnedPreferences: z.array(learnedPreferenceSchema),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.learnedPreferences)
        .where(eq(schema.learnedPreferences.id, args.id));
      const row = rows[0];
      if (!row) throw new Error("找不到這筆學到的偏好");
      await db
        .update(schema.learnedPreferences)
        .set({
          value: args.value,
          label: learnedLabel(row.kind, args.value),
          source: "你手動修改",
          updatedAt: new Date(),
        })
        .where(eq(schema.learnedPreferences.id, args.id));
      ctx.invalidateQueries();
      return {
        learnedPreferences: (await loadLearned(ctx)).map(learnedOut),
      };
    },
  }),

  deleteLearnedPreference: defineAction({
    description:
      "Deletes a learned preference so it no longer affects recommendations.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      learnedPreferences: z.array(learnedPreferenceSchema),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.learnedPreferences)
        .where(eq(schema.learnedPreferences.id, args.id));
      ctx.invalidateQueries();
      return {
        learnedPreferences: (await loadLearned(ctx)).map(learnedOut),
      };
    },
  }),

  chat: defineAction({
    description:
      "Conversational ordering, customer-intent first: what the user wants outranks distance/rating/CP value. Compound asks （薯條和雞塊的套餐怎麼點便宜、最近有哪些優惠） are parsed as a whole — every sub-question answered: items together, cheapest ordering strategy (set/add-on/share split), estimated total vs the NT$200 meal budget, foodpanda vs Uber Eats vs official delivery comparison, and current deals only from a dated, sourced snapshot plus the live foodpanda discount flag (expired/unverified deals are never invented; honest no-deal answer with official entrances). Brand/item context carries over follow-ups （換一個/兩個人吃/自取呢/哪個便宜） as cart state: 加/再加/多一個/也想要 appends to the previous combination retaining its items （再加一個麥香雞 keeps 薯條＋雞塊）, 換成/改成 replaces, 不要X了 removes; every edit recomputes the full list, deal applicability for the whole combination, estimated total incl. delivery fee and the budget check, and deal follow-ups answer for the complete cart. A specified brand/item （麥當勞） is searched wide on foodpanda (480 shops), then Uber Eats official entrance and the brand's official delivery page; if not found the user chooses the next step and no unrelated shop is silently substituted (substitutes need agreement, same category only, labelled). Otherwise category/meal gates apply （紅茶 only drink shops, breakfast only breakfast). Composite drink names are one drink, never split into a set （波霸紅茶拿鐵/紅茶拿鐵/珍珠奶茶： the 拿鐵 is fresh-milk tea, not coffee; stated customization like 無糖微冰 overrides learned defaults for that order), and 哪間便宜 ranks shops strictly by estimated total incl. delivery fee, cheapest first, naming the cheapest shop outright. Over-budget never leads and needs explicit agreement. Replies use one fixed ranked bullet format (user correction 2026-12-17, previous replies were too complex to read): one-sentence conclusion, 第1名/第2名/第3名 shop comparison (shop/item/total/distance/one reason each), then same-combination cross-channel comparison （手機點餐自取/官方外送如歡樂送/foodpanda/Uber Eats — meal price, delivery fee, usable deal with expiry+eligibility, discounted estimated total, budget status per channel; unknown prices/deals stated as unknown, estimates labelled, never invented), channel ranking 第1/2/3名 with a cheapest-channel conclusion, deals limited to the 1–2 directly relevant, closing with 請問要訂第1名嗎. No long paragraphs. Replying 確定，就訂第1名 (or 訂第2名/訂第3名） first shows the final confirmation (items/customization/qty/shop/estimated total/payment method, editable/delete/add, unset payment method guided, never charged directly); only an explicit 確認無誤 with a chosen payment method creates the order request Muse executes into tracking, with continuous status notifications and pickup reminders until pickup/satisfaction is confirmed; platform links are secondary only. 防呆： typos/homophones/注音文 are corrected before intent detection （紅荼→紅茶， ㄏㄨㄥˊㄔㄚˊ→紅茶） with the guess stated out loud; gibberish, emoji-only, insults, off-topic questions and repeated spam get a witty polite deterministic reply guiding back to ordering with quick options — never a crash, random recommendation or 答非所問， and 聽不懂 is admitted honestly with examples. Taste feedback in chat （太甜超難喝/不好喝）is learned immediately against the last order/shop: sweetness drops （strong feedback straight to 無糖）, that shop is demoted so another same-category shop leads, and the next drink recommendation says「上次你說太甜，所以這次幫你改無糖、換一間」with the preselected customization updated.",
    request: z.object({
      message: z.string().trim().min(1).max(500),
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59).default(0),
    }),
    response: z.object({
      reply: z.string(),
      dishes: z.array(dishSchema),
      shops: z.array(shopSchema),
      shopData: shopDataSchema,
      quickReplies: z.array(z.string()),
      usedFallback: z.boolean(),
      learningNote: z.string().nullable(),
      links: z.array(chatLinkSchema).default([]),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const prefs = await loadPreferences(ctx);
      assertOnboarded(prefs);
      const zoned = zonedNow(prefs, args.hour, args.minute);
      const period = mealPeriodForTime(prefs, zoned.hour, zoned.minute);
      const { weather } =
        prefs.locationMode !== "off" && prefs.useLocation
          ? await fetchWeather(ctx, prefs, false)
          : { weather: null };
      const history = await db
        .select()
        .from(schema.chatMessages)
        .orderBy(asc(schema.chatMessages.id));
      const recent = history.slice(-12);
      // Shop-first: fetch real nearby foodpanda shops before replying.
      const { result: shopResult, shopData } = await loadNearbyShops(
        ctx,
        prefs,
        false,
      );

      // 防呆 layer 1: correct typos/注音文 before any intent detection
      // （紅荼→紅茶）, keeping the user's original words in history and
      // stating the guess out loud in the reply.
      const typo = correctChatTypos(args.message);
      await db.insert(schema.chatMessages).values({
        role: "user",
        content: args.message,
        dishIds: "[]",
      });
      args.message = typo.corrected;

      const chatLearningStatus = await loadLearningStatus(ctx);
      const finishChat = async (
        replyText: string,
        ids: string[],
        replies: string[],
        note: string | null,
        fallback = false,
        shops: ShopOut[] = [],
        links: ChatLink[] = [],
      ) => {
        if (
          chatLearningStatus.level === "insufficient" &&
          shops.length > 0 &&
          replyText.includes("第1名") &&
          !replyText.includes("紀錄還少") &&
          !replyText.includes("【最後確認】") &&
          !replyText.includes("訂餐請求已建立")
        ) {
          replyText = `${replyText}\n• ${chatLearningStatus.note}`;
        }
        if (typo.guessed) {
          replyText = `不好意思，我猜你想說「${typo.guessed}」，先這樣幫你找；如果猜錯，直接告訴我正確的就好，謝謝。\n${replyText}`;
        }
        replyText = scrubAssistantText(replyText);
        await db.insert(schema.chatMessages).values({
          role: "assistant",
          content: replyText,
          dishIds: JSON.stringify({ dishIds: ids, shops, links }),
        });
        ctx.invalidateQueries();
        return {
          reply: replyText,
          dishes: ids
            .map((id) => dishById(id))
            .filter((d): d is Dish => d != null)
            .filter((d) => isRecommendable(d, prefs))
            .map((d) => toDishOut(d, prefs)),
          shops,
          shopData,
          quickReplies: replies,
          usedFallback: fallback,
          learningNote: note,
          links,
        };
      };

      // Confirmed hard-limit addition from the previous prompt.
      const addHardMatch = args.message.match(/^加入硬限制[:：]\s*(.{1,20})$/);
      if (addHardMatch) {
        const term = cleanFoodWord(addHardMatch[1] ?? "");
        if (term && !prefs.hardLimits.includes(term)) {
          await savePreferenceValues(
            ctx,
            preferenceValues(prefs, {
              hardLimits: JSON.stringify([...prefs.hardLimits, term]),
            }),
          );
        }
        const fresh = await loadPreferences(ctx);
        const { scored } = await scoreDishes(ctx, fresh, period, weather);
        const shops = await rankShops(
          ctx,
          fresh,
          period,
          weather,
          scored,
          shopResult,
          2,
        );
        return finishChat(
          `好，已把「${term}」加入你的硬限制：含有它的餐點與以它為主打的店家絕對排除、永不推薦，食材不明的也會先警示。軟限制和學習都不會覆蓋它。`,
          shops
            .map((shop) => shop.matchedDish?.id)
            .filter((id): id is string => id != null),
          ["幫我推薦", "想吃清淡一點"],
          `已加入硬限制：${term}`,
          false,
          shops,
        );
      }

      // "只是今天": undo the most recent tentative chat learning.
      if (/只是今天|只有今天|這次而已/.test(args.message)) {
        const learnedRows = await loadLearned(ctx);
        const recentLearned = learnedRows.find((r) =>
          r.source.startsWith("對話"),
        );
        if (recentLearned) {
          if (recentLearned.evidenceCount <= 1) {
            await db
              .delete(schema.learnedPreferences)
              .where(eq(schema.learnedPreferences.id, recentLearned.id));
          } else {
            await db
              .update(schema.learnedPreferences)
              .set({
                evidenceCount: recentLearned.evidenceCount - 1,
                updatedAt: new Date(),
              })
              .where(eq(schema.learnedPreferences.id, recentLearned.id));
          }
          return finishChat(
            `了解，只是今天的需求。我已取消剛才記下的長期偏好（${recentLearned.label}），不會影響之後的推薦。`,
            [],
            ["幫我推薦今天想吃的"],
            "已取消剛才的長期學習",
          );
        }
        return finishChat(
          "了解，只是今天的需求，我不會記成長期偏好。",
          [],
          ["幫我推薦今天想吃的"],
          null,
        );
      }

      const learning = extractChatLearning(args.message);
      const learnedNotes: string[] = [];
      for (const item of learning.longTerm) {
        const row = await learnPreference(
          ctx,
          item.kind,
          item.value,
          "對話中的明確表達",
          prefs,
        );
        if (row) learnedNotes.push(row.label);
      }
      const learningNote =
        learnedNotes.length > 0
          ? `我記下了：${learnedNotes.join("；")}（可在偏好頁的「系統學到的偏好」查看、修改或刪除）`
          : learning.isOneTimeOnly
            ? "這是這一次的需求，我只用在這次推薦，不會記成長期偏好。"
            : null;


      // Context from the previous recommendation, so follow-ups
      // （換一家 / 你建議我喝什麼 / 總價多少 / 改無糖）are answered
      // directly instead of restarting a template.
      const assistantShopMsgs = recent
        .filter((m) => m.role === "assistant")
        .map((m) => parseChatPayload(m.dishIds).shops)
        .filter((s) => s.length > 0);
      const lastShops = assistantShopMsgs[assistantShopMsgs.length - 1] ?? [];
      const lastTop = lastShops[0] ?? null;
      const lastIntentInfo = lastTop?.intent ?? null;
      const rebuildIntent = (): CategoryIntent | null => {
        if (!lastIntentInfo) return null;
        const rule = INTENT_RULES.find((r) => r.label === lastIntentInfo.label);
        if (!rule) return null;
        return {
          id: rule.id,
          label: rule.label,
          item: lastIntentInfo.item,
          dishId: lastTop?.matchedDish?.id ?? null,
          cuisineKeywords: rule.cuisineKeywords,
          nameKeywords: rule.nameKeywords,
        };
      };
      const msg = args.message;
      const cheapAsk = /便宜|省錢|cp值|CP值|划算/.test(msg);
      const effPrefs: Preferences = {
        ...prefs,
        budget: learning.oneTime.budget ?? prefs.budget,
        portion: learning.oneTime.portionSmall
          ? "小份"
          : learning.oneTime.portionLarge
            ? "大份"
            : prefs.portion,
      };

      // Direct question: why 40 minutes when it's so close?
      if (/40\s*分鐘|為什麼.*(久|時間)|時間.*(久|長)|這麼近.*(久|慢)/.test(msg)) {
        return finishChat(
          [
            "好，我簡單說：",
            "• 「至少約40分鐘」是 foodpanda 統一最低顯示值，每家店都一樣。",
            "• 它不是這家店的精確時間，距離近也還要備餐和等外送員。",
            lastTop
              ? `• 第1名「${lastTop.name}」距離約 ${lastTop.distanceKm != null ? formatKm(lastTop.distanceKm) : "不遠"}，實際以結帳頁為準。`
              : "• 實際時間以結帳頁為準，謝謝。",
          ].join("\n"),
          [],
          lastIntentInfo?.label === "飲料"
            ? ["確定，就訂第1名", "訂第2名"]
            : ["確定，就訂第1名", "訂第2名"],
          null,
          false,
          lastShops,
        );
      }

      // Direct question: how much in total?
      if (/總價|多少錢|外送費多少|要多少錢|加外送費/.test(msg) && lastTop) {
        const isDrinkQ =
          lastIntentInfo?.label === "飲料" ||
          lastTop.matchedDish?.category === "drink";
        const range = estimatedTotalRange(lastTop, isDrinkQ);
        const itemQ =
          lastTop.priceEstimate?.itemName ??
          lastIntentInfo?.item ??
          lastTop.matchedDish?.name ??
          "餐點";
        return finishChat(
          range
            ? [
                `好，第1名「${lastTop.name}」${itemQ}這樣算：`,
                `• 餐點：約 NT$${lastTop.priceEstimate ? `${lastTop.priceEstimate.unitMin}–${lastTop.priceEstimate.unitMax}` : "未知"}（估算）`,
                `• 外送費：NT$${Math.round(lastTop.deliveryFee ?? 0)} 起${lastTop.minOrderAmount != null ? `｜低消 NT$${Math.round(lastTop.minOrderAmount)}` : ""}`,
                `• 總價：約 NT$${range[0]}–${range[1]}（估算，最終以結帳頁為準）`,
                "請問要訂第1名嗎？謝謝。",
              ].join("\n")
            : [
                `好，第1名「${lastTop.name}」這樣算：`,
                `• 外送費：NT$${Math.round(lastTop.deliveryFee ?? 0)} 起`,
                "• 餐點價：查不到，我不編造總價。",
                "請問要訂第1名嗎？謝謝。",
              ].join("\n"),
          [],
          ["確定，就訂第1名", "訂第2名"],
          null,
          false,
          lastShops,
        );
      }

      const rejectAsk =
        /不要這家|換一家|換一個|下一家|不喜歡這家|這家不要|太貴|太遠|找便宜/.test(
          msg,
        );
      const suggestAsk =
        /你建議我|建議我(喝|吃)|喝甚麼|喝什麼|喝啥|吃甚麼|吃什麼|吃啥|推薦我(喝|吃)|推薦什麼|有什麼推薦|建議.*喝|推薦.*喝/.test(
          msg,
        );
      const customOnly = detectDrinkCustomization(msg);
      const hasCustomOnly =
        (customOnly.sweetness != null ||
          customOnly.ice != null ||
          customOnly.size != null) &&
        lastIntentInfo?.label === "飲料" &&
        !detectCategoryIntent(msg);

      // Taste feedback in chat （太甜超難喝 / 不好喝 / 太辣了…) is learning
      // input, not small talk: apply it to the last order / last
      // recommended shop immediately, so the next recommendation really
      // changes （無糖、換一間）.「不要太甜」is a request, not feedback.
      let feedbackLead = "";
      const isTasteFeedback =
        /太甜|超難喝|難喝|不好喝|超難吃|難吃|不好吃|不夠甜|太辣了|太鹹|太油|踩雷/.test(
          msg,
        ) &&
        !/不要太甜|別太甜|不想.*太甜|不要太辣|別太辣/.test(msg) &&
        !/[?？]/.test(msg);
      if (isTasteFeedback) {
        const ordersNow = await loadOrders(ctx);
        const feedbackOrder =
          ordersNow.find((o) => o.satisfactionPending) ??
          ordersNow.find(
            (o) => o.status === "completed" || o.status === "delivered",
          ) ??
          null;
        const fbShopName = feedbackOrder?.shopName ?? lastTop?.name ?? null;
        const fbItems = feedbackOrder
          ? feedbackOrder.items.map((i) => ({
              name: i.name,
              cuisine: i.cuisine,
            }))
          : lastTop
            ? [
                {
                  name:
                    lastIntentInfo?.item ??
                    lastTop.matchedDish?.name ??
                    "餐點",
                  cuisine:
                    lastIntentInfo?.label === "飲料"
                      ? "飲料"
                      : (lastTop.matchedDish?.cuisine ?? ""),
                },
              ]
            : [];
        const fbCustomization =
          feedbackOrder?.customization ??
          (lastTop
            ? `${lastTop.orderDefaults.size}、${lastTop.orderDefaults.sweetness}、${lastTop.orderDefaults.ice}`
            : null);
        const feedback = await applyFeedbackLearning(ctx, prefs, {
          text: msg,
          shopName: fbShopName,
          items: fbItems,
          customization: fbCustomization,
          source: "對話回饋",
        });
        const fb = analyzeTasteFeedback({ text: msg });
        feedbackLead = fb.tooSweet
          ? `上次你說太甜，所以這次幫你改${feedback.sweetnessTo ?? "無糖"}${fbShopName ? "、換一間" : ""}。`
          : fbShopName
            ? `上次你不滿意「${fbShopName}」，這次優先推其他間。`
            : "";
        const alsoRequest =
          /想喝|想吃|推薦|幫我找|換一間|換一家|再來一|訂/.test(msg);
        if (!alsoRequest) {
          const isDrinkContext =
            fbItems.some((i) => i.cuisine === "飲料") ||
            lastIntentInfo?.label === "飲料";
          return finishChat(
            [
              "不好意思讓你喝到不滿意的，謝謝你告訴我。",
              feedback.learnedChanges.length > 0
                ? `• 我學到了：${feedback.learnedChanges.join("；")}`
                : "• 我記下你的回饋了。",
              feedback.nextTimeNote
                ? `• ${feedback.nextTimeNote}下一次推薦我會明說調整原因。`
                : "• 下一次推薦會依這個回饋調整。",
              "• 這些是軟偏好，可在偏好頁修改或刪除；硬限制不會被放寬。",
              isDrinkContext
                ? "請問要我現在幫你找其他間的飲料嗎？"
                : "請問要我幫你找其他間嗎？",
            ].join("\n"),
            [],
            isDrinkContext
              ? ["幫我找其他間紅茶", "想喝紅茶"]
              : ["幫我推薦附近的店"],
            feedback.learnedChanges.length > 0
              ? `我記下了：${feedback.learnedChanges.join("；")}（可在偏好頁查看、修改或刪除）`
              : null,
          );
        }
      }

      // ---- Customer intent first: specified brand / agreed substitute
      // / confirm-to-order. Deterministic: the model never gets to
      // answer「想吃麥當勞」with a noodle shop, and pressing 確定
      // creates the order request instead of dumping the user into
      // foodpanda. Budget cap (default NT$200) applies throughout.
      const budgetCap = effPrefs.budget ?? DEFAULT_MEAL_BUDGET;
      const loadWideShops = async (): Promise<{
        result: NearbyShopsResult | null;
        searched: number;
        wideFailed: boolean;
        noLocation: boolean;
      }> => {
        if (
          prefs.locationMode === "off" ||
          !prefs.useLocation ||
          prefs.regionLat == null ||
          prefs.regionLon == null
        ) {
          return { result: null, searched: 0, wideFailed: false, noLocation: true };
        }
        try {
          // Widen beyond the nearest 96: a specified brand branch can
          // sit just outside that list (verified: McDonald's 0.74 km
          // from Taipei 101 is outside the nearest 96, inside 480).
          const wide = await fetchNearbyShops(prefs.regionLat, prefs.regionLon, 480);
          const byCode = new Map(wide.shops.map((s) => [s.code, s]));
          for (const s of shopResult?.shops ?? []) {
            if (!byCode.has(s.code)) byCode.set(s.code, s);
          }
          const merged = [...byCode.values()].sort(
            (a, b) =>
              (a.distanceKm ?? Number.POSITIVE_INFINITY) -
              (b.distanceKm ?? Number.POSITIVE_INFINITY),
          );
          return {
            result: { ...wide, shops: merged },
            searched: merged.length,
            wideFailed: false,
            noLocation: false,
          };
        } catch {
          return {
            result: shopResult,
            searched: shopResult?.shops.length ?? 0,
            wideFailed: true,
            noLocation: false,
          };
        }
      };
      const brandLinks = (brand: BrandRule): ChatLink[] => {
        const links = platformLinks(brand.name, prefs.regionLat, prefs.regionLon);
        const out: ChatLink[] = [];
        if (brand.official) {
          out.push({
            label: brand.official.label,
            url: brand.official.url,
            note: "品牌官方外送入口（次要選項，由你決定）",
          });
        }
        out.push({
          label: `Uber Eats 搜尋「${brand.name}」`,
          url: links.ubereats,
          note: "官方即時搜尋入口；即時價格需輸入地址後看結帳頁，系統不編造 Uber 價格",
        });
        out.push({
          label: `foodpanda 搜尋「${brand.name}」`,
          url: links.foodpanda,
          note: "官方即時搜尋頁，可能有更遠分店或自取選項",
        });
        return out;
      };
      const pickBrandItem = (brand: BrandRule, item: string | null): string =>
        item ??
        brand.itemHints.find(
          (hint) =>
            !prefs.hardLimits.some((t) => hardTermInText(t, hint)) &&
            !prefs.allergens.some((t) => hardTermInText(t, hint)),
        ) ??
        `${brand.name}餐點`;
      const isDrinkItem = (brand: BrandRule, item: string) =>
        (brand.categoryId === "drink" || brand.categoryId === "coffee") &&
        /紅茶|綠茶|奶茶|咖啡|拿鐵|豆漿|果汁|烏龍|茶/.test(item);

      const runBrandSearch = async (
        brand: BrandRule,
        item: string | null,
        exclude: string[],
      ) => {
        const chosenItem = pickBrandItem(brand, item);
        const hardInItem = prefs.hardLimits.filter((term) =>
          hardTermInText(term, chosenItem),
        );
        if (item && hardInItem.length > 0) {
          return finishChat(
            `好，以你想吃的${brand.name}為主；不好意思，「${item}」含有你的硬限制（${hardInItem.join("、")}），絕對排除，我不會訂這個品項。請問要我找${brand.name}其他不含${hardInItem.join("、")}的品項嗎？謝謝。`,
            [],
            [`找${brand.name}其他品項`, "幫我推薦附近的店"],
            learningNote,
            false,
            [],
            brandLinks(brand),
          );
        }
        const wide = await loadWideShops();
        if (!wide.result) {
          return finishChat(
            wide.noLocation
              ? `好，以你想吃的${brand.name}為主。還沒取得你的位置，我無法查附近分店；定位或選區域後我立刻擴大範圍幫你找。下方是官方/Uber 入口（次要選項），我不會拿別家店替代${brand.name}。`
              : `好，以你想吃的${brand.name}為主。目前無法取得 foodpanda 即時店家資料，我不會拿別家店替代；下方是官方/Uber 入口（次要選項），或等一下再查。`,
            [],
            [`等一下再查${brand.name}`, "幫我推薦附近的店"],
            learningNote,
            false,
            [],
            brandLinks(brand),
          );
        }
        const { scored } = await scoreDishes(ctx, prefs, period, weather);
        const shops = await rankShops(
          ctx,
          effPrefs,
          period,
          weather,
          scored,
          wide.result,
          3,
          null,
          {
            id: "brand",
            label: brand.name,
            item: chosenItem,
            dishId: null,
            cuisineKeywords: [],
            nameKeywords: brand.aliases,
            brandAliases: brand.aliases,
            categoryId: brand.categoryId,
          },
          detectDrinkCustomization(msg),
          {
            excludeCodes: exclude,
            cheapBoost: cheapAsk || /太貴|找便宜/.test(msg),
            cheapestFirst: parseCompoundAsk(msg).compareAsk,
          },
        );
        const top = shops[0];
        if (top) {
          const lead =
            (feedbackLead ? `${feedbackLead}` : "") +
            (top.learnedAvoid
              ? `先提醒：你上次不滿意「${top.name}」，排名已降低；你這次指定${brand.name}，我照你的指定找，但先說清楚。`
              : "") +
            (exclude.length > 0
              ? `好，換一家${brand.name}分店。`
              : `好，以你想吃的${brand.name}${item ? `的${item}` : ""}為主。`);
          return finishChat(
            describeSuggestion({
              shop: top,
              runnerUp: shops[1] ?? null,
              shops,
              item: chosenItem,
              isDrink: isDrinkItem(brand, chosenItem),
              lead,
              budgetCap,
              officialLabel: brand.official?.label ?? null,
              officialNote: brand.official
                ? "領到 APP 券或自取可能更便宜"
                : null,
              deals: [
                ...activeDeals(zoned.dateKey, {
                  brandName: brand.name,
                  items: [chosenItem],
                  fastfood: brand.categoryId === "fastfood",
                }),
                ...activeDeals(zoned.dateKey, {
                  brandName: null,
                  items: [],
                  fastfood: false,
                }).filter((d) => /^(fp|ue)-/.test(d.id)),
              ],
              brandName: brand.name,
              cheapCompare: parseCompoundAsk(msg).compareAsk,
            }) + (learningNote ? `\n${learningNote}` : ""),
            [],
            top.overBudget
              ? ["可能超過預算也可以，就訂第1名", "訂第2名", "份量小一點"]
              : ["確定，就訂第1名", "訂第2名", "訂第3名"],
            learningNote,
            false,
            shops,
            brandLinks(brand),
          );
        }
        const catLabel =
          SUBSTITUTE_CATEGORIES[brand.categoryId]?.label ?? "同品類";
        return finishChat(
          `好，以你想吃的${brand.name}為主。我${wide.wideFailed ? `擴大查詢失敗，只查了附近 ${wide.searched} 家` : `擴大查了 foodpanda 附近 ${wide.searched} 家目前可外送的店`}，不好意思，沒有${brand.name}分店（可能超出外送範圍、暫停接單或還沒開）。我不會拿不相關的店替代。請你選下一步，謝謝：下方官方外送/Uber Eats 入口（次要連結）、等一下再查、自取，或同意我找同品類替代（${catLabel}，不是${brand.name}）。`,
          [],
          [
            `好，找同品類替代（${catLabel}，不是${brand.name}）`,
            `等一下再查${brand.name}`,
            "幫我推薦附近的店",
          ],
          learningNote,
          false,
          [],
          brandLinks(brand),
        );
      };

      const runSubstitute = async (
        brand: BrandRule,
        item: string | null,
        exclude: string[],
      ) => {
        const cat = SUBSTITUTE_CATEGORIES[brand.categoryId];
        const catLabel = cat?.label ?? "同品類";
        const chosenItem = pickBrandItem(brand, item);
        const wide = await loadWideShops();
        if (!wide.result) {
          return finishChat(
            `好，依你同意找同品類替代（${catLabel}，不是${brand.name}）。目前無法取得附近即時店家，我不會隨便推一家；下方是${brand.name}官方/Uber 入口，或等一下再查。`,
            [],
            [`等一下再查${brand.name}`, "幫我推薦附近的店"],
            learningNote,
            false,
            [],
            brandLinks(brand),
          );
        }
        const { scored } = await scoreDishes(ctx, prefs, period, weather);
        const shops = await rankShops(
          ctx,
          effPrefs,
          period,
          weather,
          scored,
          wide.result,
          3,
          null,
          {
            id: "brand-substitute",
            label: catLabel,
            item: chosenItem,
            dishId: null,
            cuisineKeywords: cat?.cuisineKeywords ?? [],
            nameKeywords: cat?.nameKeywords ?? [],
            brandAliases: brand.aliases,
            substituteFor: brand.name,
            categoryId: brand.categoryId,
          },
          detectDrinkCustomization(msg),
          { excludeCodes: exclude, cheapBoost: cheapAsk || /太貴|找便宜/.test(msg) },
        );
        const top = shops[0];
        if (!top) {
          return finishChat(`不好意思，附近沒有符合的同品類（${catLabel}）店，我不會再擴大到不相關的店充數。${brand.name}可走下方官方/Uber 入口，或等一下再查。`, [], [`等一下再查${brand.name}`, "幫我推薦附近的店"], learningNote, false, [], brandLinks(brand));
        }
        return finishChat(describeSuggestion({
          shop: top,
          runnerUp: shops[1] ?? null,
          shops,
          item: chosenItem,
          isDrink: isDrinkItem(brand, chosenItem),
          lead: `好，先說清楚：這不是${brand.name}，是同品類替代。`,
          budgetCap
        }) + (learningNote ? `
${learningNote}` : ""), [], top.overBudget ? ["可能超過預算也可以，就訂第1名", "訂第2名", `等一下再查${brand.name}`] : ["確定，就訂第1名", "訂第2名", "訂第3名"], learningNote, false, shops, brandLinks(brand));
      };
      const brandFromContext = (): BrandRule | null => {
        if (lastIntentInfo && brandByName(lastIntentInfo.label)) {
          return brandByName(lastIntentInfo.label);
        }
        const sub = lastTop?.fallbackNote?.match(/這不是(.+?)，/);
        if (sub?.[1] && brandByName(sub[1]))
          return brandByName(sub[1]);
        for (const m of [...recent].reverse()) {
          if (m.role !== "assistant")
            continue;
          const found = BRAND_RULES.find((b) => m.content.includes(b.name));
          if (found)
            return found;
        }
        return null;
      };
      const rankMatch = msg.match(/第\s*([123一二三])\s*名/);
      const rankIndex = rankMatch
        ? ({ "1": 0, "2": 1, "3": 2, "一": 0, "二": 1, "三": 2 }[
            rankMatch[1] ?? "1"
          ] ?? 0)
        : 0;
      const selectedTop = lastShops[rankIndex] ?? null;
      const confirmAsk = /^(確定|就訂這個|就這家|訂這個|訂第|第[123一二三]名|超過預算也可以|可能超過預算也可以|我了解)/.test(msg.trim()) && /確定|就訂|訂這個|就這家|訂第|第[123一二三]名/.test(msg) && !/不要|不訂|取消/.test(msg);
      // Final confirmation state: the previous assistant message was the
      // 【最後確認】 sheet. Only an explicit 確認無誤 (with a payment
      // method chosen or already set) creates the order request.
      const lastAssistantMsg =
        [...recent].reverse().find((m) => m.role === "assistant") ?? null;
      const pendingFinal = lastAssistantMsg?.content.includes("【最後確認】") ?? false;
      const finalShop = lastShops[0] ?? null;
      const buildFinalConfirmation = (
        shop: ShopOut,
        opts: { overBudgetAgreed: boolean; allergenAcked: boolean },
      ) => {
        const isDrinkTop =
          shop.intent?.label === "飲料" ||
          shop.matchedDish?.category === "drink" ||
          /紅茶|綠茶|奶茶|咖啡|拿鐵|豆漿|果汁/.test(
            shop.priceEstimate?.itemName ?? "",
          );
        const range = estimatedTotalRange(shop, isDrinkTop);
        const d = shop.orderDefaults;
        const itemName =
          shop.priceEstimate?.itemName ??
          shop.intent?.item ??
          shop.matchedDish?.name ??
          "餐點";
        const custom = isDrinkTop
          ? `${d.size}、${d.sweetness}、${d.ice}`
          : `${d.portion}份量、${d.spicy}`;
        const payment = concretePaymentMethod(prefs.paymentMethod);
        const needsAck =
          shop.matchedDish != null &&
          (shop.matchedDish.allergenWarning.length > 0 ||
            shop.matchedDish.hardLimitUnknown.length > 0);
        const lines = [
          "【最後確認】謝謝你，最後確認付款方式以及要點的品項有要修改嗎？",
          `• 店家：${shop.name}`,
          `• 品項：${itemName}（${custom}）×1`,
          range
            ? `• 預估總價：約 NT$${range[0]}–${range[1]}（含外送費估算，最終以平台結帳為準）${shop.overBudget ? `，可能超過一餐預算 NT$${shop.budgetCap}${opts.overBudgetAgreed ? "（你已同意可能超過預算）" : ""}` : `，在預算 NT$${shop.budgetCap} 內`}`
            : "• 預估總價：未知（最終以平台結帳為準）",
          payment
            ? `• 付款方式：${payment}（還沒扣款，平台結帳時需你授權；想換付款方式直接告訴我）`
            : "• 付款方式：尚未設定，我不會直接扣款。請先選一個：平台已綁定的付款方式／信用卡／行動支付／貨到付款（也可到「偏好」頁設定預設付款方式）",
          prefs.currentAddress
            ? `• 外送位置（依你當次定位，不用先設定固定地址）：${prefs.currentAddress}。定位看不出門牌/樓層，請確認；要補樓層或房號，回覆時一起告訴我（例如「3樓，品項不用改，確認無誤」）`
            : "• 外送位置：還沒定位到。外送依你每次的定位，不用先設定固定地址；請按下方卡片「確定，就訂這個」，最後確認畫面會重新定位並顯示地址請你確認門牌/樓層，定位失敗才手動輸入",
          needsAck && !opts.allergenAcked
            ? "• 提醒：這個品項食材或過敏原資料不明，確認時請加上「我了解」。"
            : null,
          "• 品項有要修改嗎？按下方卡片「確定，就訂這個」開啟最後確認畫面，可改數量/客製、刪除或加點；或直接告訴我想改什麼。",
          payment
            ? "請問品項不用改、付款方式也沒問題嗎？回覆「品項不用改，確認無誤」才建立訂餐請求。"
            : "請回覆付款方式並確認，例如「付款方式：平台已綁定的付款方式，品項不用改，確認無誤」。",
        ].filter(Boolean);
        return {
          text: lines.join("\n"),
          quickReplies: payment
            ? [
                needsAck && !opts.allergenAcked
                  ? "我了解，品項不用改，確認無誤"
                  : "品項不用改，確認無誤，建立訂餐請求",
                "我要修改品項",
                "取消這次訂購",
              ]
            : [
                "付款方式：平台已綁定的付款方式，品項不用改，確認無誤",
                "付款方式：貨到付款，品項不用改，確認無誤",
                "我要修改品項",
              ],
        };
      };
      // Pickup confirmation in chat stops the pickup reminders.
      if (/我拿到餐點了|拿到餐點了|取餐了|我收到餐點了|收到餐點了/.test(msg)) {
        const orderRows = await db
          .select()
          .from(schema.orders)
          .orderBy(desc(schema.orders.id));
        const target = orderRows.find(
          (o) =>
            o.pickupConfirmedAt == null &&
            ["delivered", "delivering", "preparing", "submitted"].includes(
              o.status,
            ),
        );
        if (target) {
          const now = new Date();
          await db
            .update(schema.orders)
            .set({
              pickupConfirmedAt: now,
              ...(target.status !== "delivered"
                ? {
                    status: "delivered" as const,
                    statusUpdatedAt: now,
                    deliveredAt: target.deliveredAt ?? now,
                  }
                : {}),
            })
            .where(eq(schema.orders.id, target.id));
          ctx.invalidateQueries();
          return finishChat(
            `謝謝你確認拿到餐點（${target.shopName ?? target.code}），我不會再提醒取餐了。\n• 吃完請告訴我好吃嗎？幾星、份量與價格如何，我會依回饋修正下一次推薦。`,
            [],
            ["好吃", "普通", "太甜超難喝"],
            learningNote,
          );
        }
        return finishChat(
          "好，謝謝你告訴我。目前沒有待確認取餐的訂單；如果餐點還沒到，狀態一變我會通知你。",
          [],
          ["幫我推薦附近的店"],
          learningNote,
        );
      }
      if (pendingFinal && /取消這次訂購|取消訂購|不要訂了/.test(msg)) {
        return finishChat(
          "好，已取消這次訂購，沒有建立訂餐請求，也沒有扣款。想吃別的再告訴我，謝謝。",
          [],
          ["幫我推薦附近的店", "換一家"],
          learningNote,
          false,
          lastShops,
        );
      }
      if (pendingFinal && /我要修改品項|修改品項/.test(msg) && finalShop) {
        return finishChat(
          [
            "好，請在下方卡片按「確定，就訂這個」開啟最後確認畫面修改，謝謝：",
            "• 可改數量、客製（甜度/冰塊/杯型或份量/辣度）",
            "• 可刪除品項、加點其他品項",
            "• 同一畫面確認付款方式，確認無誤才建立訂餐請求",
            "也可以直接告訴我想改什麼（例如「改無糖」「加一個薯條」），我再幫你整理。",
          ].join("\n"),
          [],
          ["品項不用改，確認無誤，建立訂餐請求", "取消這次訂購"],
          learningNote,
          false,
          [finalShop],
        );
      }
      if (
        pendingFinal &&
        finalShop &&
        /確認無誤|品項不用改|不用改.*確認|就這樣訂/.test(msg)
      ) {
        const payment =
          parsePaymentFromText(msg) ??
          concretePaymentMethod(prefs.paymentMethod);
        if (!payment) {
          const again = buildFinalConfirmation(finalShop, {
            overBudgetAgreed: /超過預算/.test(lastAssistantMsg?.content ?? ""),
            allergenAcked: /我了解/.test(msg),
          });
          return finishChat(
            `不好意思，付款方式還沒選，我不會直接扣款。\n${again.text}`,
            [],
            again.quickReplies,
            learningNote,
            false,
            [finalShop],
          );
        }
        const isDrinkTop =
          finalShop.intent?.label === "飲料" ||
          finalShop.matchedDish?.category === "drink" ||
          /紅茶|綠茶|奶茶|咖啡|拿鐵|豆漿|果汁/.test(
            finalShop.priceEstimate?.itemName ?? "",
          );
        const range = estimatedTotalRange(finalShop, isDrinkTop);
        const d = finalShop.orderDefaults;
        try {
          const res = await createOrderRequest(
            ctx,
            finalShop.budgetCap != null && finalShop.budgetCap > budgetCap
              ? { ...effPrefs, budget: finalShop.budgetCap }
              : effPrefs,
            {
              shopCode: finalShop.code,
              shopName: finalShop.name,
              shopUrl: finalShop.url,
              itemName:
                finalShop.priceEstimate?.itemName ??
                finalShop.intent?.item ??
                finalShop.matchedDish?.name ??
                "餐點",
              dishId: finalShop.matchedDish?.id ?? null,
              categoryLabel:
                finalShop.intent?.label ??
                finalShop.matchedDish?.cuisine ??
                "餐點",
              sweetness: isDrinkTop ? d.sweetness : null,
              ice: isDrinkTop ? d.ice : null,
              size: isDrinkTop ? d.size : null,
              portion: isDrinkTop ? null : d.portion,
              spicy: isDrinkTop ? null : d.spicy,
              qty: 1,
              note: "",
              estimatedTotalMin: range?.[0] ?? null,
              estimatedTotalMax: range?.[1] ?? null,
              hour: args.hour,
              minute: args.minute,
              allergenConfirmed: /我了解/.test(msg),
              hardLimitConfirmed: /我了解/.test(msg),
              overBudgetConfirmed:
                /超過預算/.test(lastAssistantMsg?.content ?? "") &&
                /已同意|同意可能超過/.test(lastAssistantMsg?.content ?? ""),
              finalConfirmed: true,
              paymentMethod: payment,
              extraItems: [],
              // Delivery from this session's locate; 門牌/樓層 detail
              // parsed from the confirm reply when the user adds it.
              deliveryAddress: prefs.currentAddress,
              deliveryDetail:
                msg.match(
                  /(\d+\s*號(?:\s*\d+\s*樓)?(?:\s*\d+\s*(?:室|房))?|\d+\s*樓(?:\s*\d+\s*(?:室|房))?)/,
                )?.[1]?.replace(/\s+/g, "") ?? "",
              deliveryLat: prefs.regionLat,
              deliveryLon: prefs.regionLon,
            },
          );
          return finishChat(
            `${res.summary}\n到「訂單追蹤」看狀態；狀態變更會持續通知你，送達會提醒取餐，吃完我會問你滿意度。`,
            [],
            [],
            learningNote,
          );
        } catch (e) {
          const message = e instanceof Error ? e.message : "建立訂餐請求失敗";
          return finishChat(
            message,
            [],
            /不明|過敏/.test(message)
              ? ["我了解，品項不用改，確認無誤", "我要修改品項"]
              : ["我要修改品項", "取消這次訂購"],
            learningNote,
            false,
            [finalShop],
          );
        }
      }
      if (confirmAsk && rankMatch && lastShops.length > 0 && !selectedTop) {
        return finishChat(
          [
            `不好意思，第${rankIndex + 1}名沒有符合的店，我不亂湊。`,
            "• 第1名還在，請問要訂第1名嗎？謝謝。",
          ].join("\n"),
          [],
          ["確定，就訂第1名", "幫我推薦附近的店"],
          null,
          false,
          lastShops,
        );
      }
      if (confirmAsk && selectedTop) {
        const overAgreeEarly = /超過預算也可以|可能超過預算也可以|同意超過預算|同意可能超過|超支也可以/.test(msg);
        if (selectedTop.overBudget && !overAgreeEarly && !/我了解/.test(msg)) {
          return finishChat(`不好意思，這個方案含外送費預估 NT$${selectedTop.platformComparison?.foodpandaTotalMin}–${selectedTop.platformComparison?.foodpandaTotalMax}，可能超過你一餐預算 NT$${selectedTop.budgetCap}，我不會默默超支。請你決定：改小份、換便宜一點的，或回覆「可能超過預算也可以，就訂這個」，謝謝。`, [], [`可能超過預算也可以，就訂第${rankIndex + 1}名`, "份量小一點", "訂第2名"], null, false, [selectedTop]);
        }
        // Last step is always the final confirmation — never create the
        // request straight from 「確定，就訂第N名」.
        const final = buildFinalConfirmation(selectedTop, {
          overBudgetAgreed: overAgreeEarly,
          allergenAcked: /我了解/.test(msg),
        });
        return finishChat(
          final.text,
          [],
          final.quickReplies,
          learningNote,
          false,
          [selectedTop],
        );
      }
      const substituteConsent = /找同品類替代|找替代|可以替代|替代方案|找同品類/.test(msg);
      if (substituteConsent) {
        const brand = detectBrandIntent(msg)?.brand ?? brandFromContext();
        if (brand) {
          return runSubstitute(brand, lastIntentInfo && brandByName(lastIntentInfo.label)?.name === brand.name ? lastIntentInfo.item : null, []);
        }
      }
      const compound = parseCompoundAsk(msg);
      const previousLabel = lastIntentInfo?.item ?? lastTop?.priceEstimate?.itemName ?? "";
      let previousCart = parseCartItems(previousLabel);
      if (previousCart.length === 0 && previousLabel.length >= 2 && !/^(套餐|餐點|飲料|速食|分享餐)$/.test(previousLabel)) {
        previousCart = [
          { name: previousLabel.replace(/套餐|全餐|分享餐/g, ""), qty: 1 }
        ];
      }
      const previousWantsSet = /套餐|全餐|分享餐|雙人餐/.test(previousLabel);
      const cartOp = detectCartOperation(msg, previousCart);
      const compoundTrigger = cartOp != null || compound.dealAsk || compound.compareAsk || compound.items.length >= 2 || compound.wantsSet && (compound.cheapAsk || compound.howAsk || compound.items.length >= 1) || compound.howAsk && compound.items.length >= 1 || compound.noMain && compound.items.length >= 1 || compound.people != null && lastTop != null || compound.pickupAsk && lastTop != null;
      if (compoundTrigger && !substituteConsent) {
        const categoryIntent = detectCategoryIntent(msg);
        const explicitBrand = detectBrandIntent(msg)?.brand ?? null;
        const contextBrand = brandFromContext();
        const conflictingCategory = categoryIntent != null && !compound.fastfood && categoryIntent.id !== "burger" && categoryIntent.id !== "fried";
        const brand = explicitBrand ?? (contextBrand && !conflictingCategory ? contextBrand : null);
        let cart: CartItem[];
        if (cartOp) {
          cart = applyCartOperation(previousCart, cartOp, msg);
        } else if (compound.items.length > 0) {
          cart = parseCartItems(msg);
        } else {
          cart = previousCart;
        }
        if (compound.people == null && /分享餐|雙人餐/.test(previousLabel)) {
          compound.people = 2;
        }
        const msgWantsSet = compound.wantsSet;
        const items = cart.map((i) => i.name);
        const cartFastfood = compound.fastfood || cart.some((i) => KNOWN_ITEMS.some((k) => k.name === i.name && k.fastfood));
        compound.fastfood = cartFastfood;
        // Only a fast-food combination is auto-labelled 套餐. A single
        // composite drink （波霸紅茶拿鐵） or several drinks are never
        // a set meal unless the user actually said 套餐.
        compound.wantsSet = !compound.noMain && (compound.wantsSet || cartOp != null && previousWantsSet || (cart.length >= 2 && cartFastfood));
        const isDrinkCombo =
          categoryIntent?.id === "drink" ||
          (cart.length > 0 && cart.every((i) => isDrinkItemName(i.name)));
        // This message's stated customization （無糖微冰） wins over
        // learned defaults （少冰） for this order; it is echoed back
        // so the user can see it was heard.
        const statedCustom = detectDrinkCustomization(msg);
        const statedCustomText = [
          statedCustom.size,
          statedCustom.sweetness,
          statedCustom.ice,
        ]
          .filter((x): x is string => x != null)
          .join("、");
        const comboLabel = cart.length > 0 ? formatCartLabel(cart, {
          wantsSet: compound.wantsSet,
          people: compound.people
        }) : lastIntentInfo?.item ?? "套餐";
        if (cartOp && cart.length === 0) {
          return finishChat(`好，已把${cartOp.outgoing.join("、")}拿掉，現在清單是空的。請問你想改吃什麼呢？告訴我品項或品牌，我立刻幫你找，謝謝。`, [], ["幫我推薦附近的店", "我想吃麥當勞"], learningNote, false, [], brand ? brandLinks(brand) : []);
        }
        const hardInCombo = prefs.hardLimits.filter((term) => hardTermInText(term, comboLabel));
        const deals = activeDeals(zoned.dateKey, {
          brandName: brand?.name ?? null,
          items,
          fastfood: cartFastfood || brand?.categoryId === "fastfood",
          wantsSet: compound.wantsSet
        });
        const dealPool = cartOp && cartOp.outgoing.length > 0 ? deals.filter((d) => !cartOp.outgoing.some((o) => d.tags.includes(o) && !items.includes(o))) : deals;
        // Only the 1–2 deals directly relevant to this combination.
        const shownDeals = dealPool.slice(0, 2);
        // Channel comparison also needs each platform's own deals
        // (Uber Eats / foodpanda), even when they don't match the items.
        const channelDeals = [
          ...deals,
          ...activeDeals(zoned.dateKey, {
            brandName: null,
            items: [],
            fastfood: false,
          }).filter(
            (d) =>
              /^(fp|ue)-/.test(d.id) && !deals.some((x) => x.id === d.id),
          ),
        ];
        const liveDiscountShops = (shopResult?.shops ?? []).filter((s) => s.hasDiscount).filter((s) => !brand || brand.aliases.some((a) => s.name.toLowerCase().includes(a.toLowerCase()))).slice(0, 3);
        const dealLinks: ChatLink[] = [];
        const seenUrls = new Set<string>();
        for (const deal of shownDeals) {
          if (seenUrls.has(deal.sourceUrl))
            continue;
          seenUrls.add(deal.sourceUrl);
          dealLinks.push({
            label: `優惠來源：${deal.sourceLabel}`,
            url: deal.sourceUrl,
            note: "優惠內容與期限以官方 APP/結帳頁為準"
          });
        }
        const links: ChatLink[] = [
          ...brand ? brandLinks(brand) : [],
          ...dealLinks
        ];
        const addOfficialLinks = (b: BrandRule | null) => {
          if (!b)
            return;
          for (const link of brandLinks(b)) {
            if (!links.some((l) => l.url === link.url))
              links.push(link);
          }
        };
        let showLiveDiscount = true;
        const dealSection = (): string => {
          const lines = dealBlockLines(shownDeals);
          if (showLiveDiscount && liveDiscountShops.length > 0) {
            lines.push("• foodpanda 顯示這家有優惠，金額未知、未扣除。");
          }
          return lines.join("\n");
        };
        if (hardInCombo.length > 0) {
          return finishChat(`好，我聽懂你要${comboLabel}；不好意思，它含有你的硬限制（${hardInCombo.join("、")}），絕對排除，我不會訂。請問要換成不含${hardInCombo.join("、")}的組合嗎？謝謝。`, [], ["幫我推薦附近的店"], learningNote, false, [], links);
        }
        if (!cartOp && compound.items.length === 0 && !msgWantsSet && (compound.dealAsk || compound.compareAsk || compound.pickupAsk)) {
          const parts: string[] = ["好，幫你整理好了。"];
          let followShops = lastShops;
          if (cart.length > 0) {
            parts.push(
              `• 你要的：${formatCartList(cart)}${compound.wantsSet ? "（套餐）" : ""}${isDrinkCombo && statedCustomText ? `（${statedCustomText}）` : ""}`,
            );
            const applicability = dealApplicability({
              cart,
              deals,
              brandName: brand?.name ?? null,
            });
            if (applicability && compound.dealAsk) parts.push(applicability);
          }
          if (lastTop) {
            // 哪間便宜 as a follow-up: re-rank the shops already shown
            // by estimated total incl. delivery fee, cheapest first,
            // and name the cheapest outright.
            followShops = compound.compareAsk
              ? [...lastShops].sort((a, b) => {
                  const ra = estimatedTotalRange(a, isDrinkCombo);
                  const rb = estimatedTotalRange(b, isDrinkCombo);
                  const ma = ra ? (ra[0] + ra[1]) / 2 : Number.POSITIVE_INFINITY;
                  const mb = rb ? (rb[0] + rb[1]) / 2 : Number.POSITIVE_INFINITY;
                  return (
                    ma - mb ||
                    Number(a.overBudget) - Number(b.overBudget) ||
                    Number(a.learnedAvoid) - Number(b.learnedAvoid) ||
                    b.score - a.score
                  );
                })
              : lastShops;
            const followTop = followShops[0] ?? lastTop;
            const followRange = estimatedTotalRange(followTop, isDrinkCombo);
            parts.push(
              compound.compareAsk && followRange
                ? `• 結論：第1名「${followTop.name}」含外送費預估最便宜，約 NT$${followRange[0]}–${followRange[1]}（估算，依預估總價由便宜到貴排）。${followTop.learnedAvoid ? "提醒：你上次不滿意這家，想換一間可訂第2名。" : ""}`
                : "• 結論：我最推薦第1名。",
              "推薦比較：",
            );
            parts.push(
              ...rankedShopLines({
                shops: followShops,
                itemForShop: (shop) =>
                  isDrinkCombo
                    ? `${comboLabel}（${shop.orderDefaults.size}、${statedCustom.sweetness ?? shop.orderDefaults.sweetness}、${statedCustom.ice ?? shop.orderDefaults.ice}）`
                    : `${comboLabel}（一般份量、不辣）`,
                isDrinkForShop: () => isDrinkCombo,
                reasonForShop: compound.compareAsk
                  ? (shop, i) =>
                      i === 0
                        ? shop.learnedAvoid
                          ? "含外送費預估總價最便宜（但你上次不滿意這家）"
                          : "含外送費預估總價最便宜"
                        : `依預估總價第${i + 1}便宜`
                  : undefined,
                budgetCap: budgetCap * (compound.people ?? 1),
              }),
            );
            if (compound.compareAsk || compound.pickupAsk) {
              parts.push(
                ...platformCompareLines(followTop, {
                  isDrink: isDrinkCombo,
                  officialLabel:
                    brand?.official?.label ??
                    (brand?.name === "麥當勞" ? "麥當勞歡樂送" : null),
                  officialNote: brand?.official
                    ? "領到 APP 券或自取可能更便宜"
                    : null,
                  deals: channelDeals,
                  brandName: brand?.name ?? null,
                  budgetCap: budgetCap * (compound.people ?? 1),
                  friesQty: cart.find((i) => i.name === "薯條")?.qty ?? 1,
                }),
              );
            }
          } else if (compound.compareAsk || compound.pickupAsk) {
            parts.push(
              "平台比價：",
              "• foodpanda：有即時外送費，可算預估總價",
              "• Uber Eats：即時價查不到，我不編造",
              "• 結論：自取省外送費，通常最便宜。",
            );
          }
          if (compound.pickupAsk) {
            parts.push("• 自取：省外送費，通常最便宜。");
          }
          if (compound.dealAsk && !compound.compareAsk) {
            parts.push(dealSection());
          } else if (compound.compareAsk && shownDeals.length > 0) {
            parts.push("• 優惠來源見下方連結，結帳前請確認有折。");
          }
          parts.push(
            lastTop
              ? `請問要訂第1名嗎？按「確定，就訂第1名」先建立訂餐請求（${ORDER_NOT_PLACED_NOTE}），謝謝。`
              : "請問你想吃什麼品項或品牌？我立刻幫你找，謝謝。",
          );
          return finishChat(parts.join(`
`) + (learningNote ? `
${learningNote}` : ""), [], lastTop ? [
            (followShops[0] ?? lastTop).overBudget ? "可能超過預算也可以，就訂第1名" : "確定，就訂第1名",
            "訂第2名",
            isDrinkCombo ? "換一家飲料店" : "只要薯條雞塊不要主餐"
          ] : ["我想吃麥當勞", "幫我推薦附近的店"], learningNote, false, followShops, links);
        }
        const wide = brand || compound.fastfood || isDrinkCombo ? await loadWideShops() : {
          result: shopResult,
          searched: shopResult?.shops.length ?? 0,
          wideFailed: false,
          noLocation: shopData.status === "no_location"
        };
        const comboIntent: CategoryIntent = brand ? {
          id: "brand",
          label: brand.name,
          item: comboLabel,
          dishId: null,
          cuisineKeywords: [],
          nameKeywords: brand.aliases,
          brandAliases: brand.aliases,
          categoryId: brand.categoryId
        } : compound.fastfood ? {
          id: "fastfood-combo",
          label: "速食",
          item: comboLabel,
          dishId: null,
          cuisineKeywords: SUBSTITUTE_CATEGORIES.fastfood?.cuisineKeywords ?? [],
          nameKeywords: SUBSTITUTE_CATEGORIES.fastfood?.nameKeywords ?? [],
          categoryId: "fastfood"
        } : categoryIntent ? { ...categoryIntent, item: comboLabel } : {
          id: "explicit-item",
          label: comboLabel,
          item: comboLabel,
          dishId: null,
          cuisineKeywords: [comboLabel],
          nameKeywords: [comboLabel]
        };
        let shops: ShopOut[] = [];
        const partySize = compound.people ?? 1;
        const rankPrefs: Preferences = partySize >= 2 ? { ...effPrefs, budget: budgetCap * partySize } : effPrefs;
        if (wide.result) {
          const { scored } = await scoreDishes(ctx, prefs, period, weather);
          shops = await rankShops(ctx, rankPrefs, period, weather, scored, wide.result, 3, null, comboIntent, detectDrinkCustomization(msg), {
            excludeCodes: rejectAsk ? assistantShopMsgs.slice(-3).map((s) => s[0]?.code).filter((c) => c != null) : [],
            cheapBoost: true,
            // 哪間便宜： strict cheapest-first by estimated total
            // incl. delivery fee.
            cheapestFirst: compound.compareAsk
          });
        }
        if (!brand && compound.fastfood && !compound.compareAsk && deals.some((d) => d.id === "mcd-set-nuggets")) {
          const mcdIndex = shops.findIndex((s) => s.name.includes("麥當勞"));
          if (mcdIndex > 0) {
            const [mcd] = shops.splice(mcdIndex, 1);
            if (mcd)
              shops.unshift(mcd);
          }
        }
        const top = shops[0] ?? null;
        const adviceBrand = brand?.name ?? (top?.name.includes("麥當勞") ? "麥當勞" : null);
        const advice = comboAdvice({
          compound: { ...compound, items },
          brandName: adviceBrand,
          deals,
          budgetCap
        });
        const heardCustom =
          isDrinkCombo && statedCustomText ? `（${statedCustomText}）` : "";
        const heard = cartOp
          ? cartOp.kind === "add"
            ? `好，我聽懂了。\n• 你要的：${formatCartList(cart)}${compound.wantsSet ? "（套餐）" : ""}${heardCustom}（保留原本的，再加${formatCartList(cartOp.incoming)}）`
            : cartOp.kind === "remove"
              ? `好，我聽懂了。\n• 你要的：${formatCartList(cart)}${compound.wantsSet ? "（套餐）" : ""}${heardCustom}（已拿掉${cartOp.outgoing.join("、")}）`
              : `好，我聽懂了。\n• 你要的：${formatCartList(cart)}${compound.wantsSet ? "（套餐）" : ""}${heardCustom}`
          : `好，我聽懂了。\n• 你要的：${formatCartList(cart)}${compound.wantsSet ? "（套餐）" : ""}${heardCustom}${brand ? `，以${brand.name}為主` : ""}`;
        if (!top) {
          return finishChat(
            [
              heard,
              ...advice.slice(0, 1),
              wide.noLocation
                ? "不好意思，還沒取得你的位置，無法查附近分店。"
                : `不好意思，附近沒有找到${brand ? `${brand.name}分店` : "符合的店"}，我不亂拿別家替代。`,
              "• 選項：下方官方入口、等一下再查，或同意找同品類替代。",
              ...(compound.dealAsk || compound.cheapAsk
                ? [dealSection()]
                : []),
              "請問你想選哪一個？謝謝。",
            ].join("\n") + (learningNote ? `\n${learningNote}` : ""),
            [],
            brand
              ? [
                  `好，找同品類替代（速食/漢堡/炸雞，不是${brand.name}）`,
                  `等一下再查${brand.name}`,
                ]
              : ["幫我推薦附近的店"],
            learningNote,
            false,
            [],
            links,
          );
        }
        // Live discount flag only when it belongs to the lead shop.
        showLiveDiscount = liveDiscountShops.some((s) => s.code === top.code);
        const range = estimatedTotalRange(top, isDrinkCombo);
        if (!brand && adviceBrand === "麥當勞") {
          addOfficialLinks(brandByName("麥當勞"));
        }
        const mainItem = items.find((n) =>
          ["麥香雞", "雞腿堡", "漢堡", "炸雞"].includes(n),
        );
        const couponCombo =
          adviceBrand === "麥當勞" &&
          deals.some((d) => d.id === "mcd-set-nuggets") &&
          items.includes("薯條") &&
          items.includes("雞塊");
        const itemForShop = (shop: ShopOut, index: number): string =>
          index === 0 && couponCombo && shop.name.includes("麥當勞")
            ? `${mainItem ? `${mainItem}套餐` : "超值全餐"}＋券送雞塊（一般份量、不辣）`
            : isDrinkCombo
              ? // Drink customization, this message's stated 無糖微冰
                // already folded into orderDefaults ahead of learned
                // defaults （少冰）.
                `${comboLabel}（${shop.orderDefaults.size}、${shop.orderDefaults.sweetness}、${shop.orderDefaults.ice}）`
              : `${comboLabel}（一般份量、不辣）`;
        const replyParts = [
          heard,
          compound.compareAsk && range
            ? `• 結論：第1名「${top.name}」含外送費預估最便宜，約 NT$${range[0]}–${range[1]}（估算，依預估總價由便宜到貴排）。${top.learnedAvoid ? "提醒：你上次不滿意這家，想換一間可訂第2名。" : ""}`
            : "• 結論：我最推薦第1名。",
          ...advice,
          "推薦比較：",
          ...rankedShopLines({
            shops,
            itemForShop,
            isDrinkForShop: () => isDrinkCombo,
            reasonForShop: compound.compareAsk
              ? (shop, index) =>
                  index === 0
                    ? shop.learnedAvoid
                      ? "含外送費預估總價最便宜（但你上次不滿意這家）"
                      : "含外送費預估總價最便宜"
                    : `依預估總價第${index + 1}便宜`
              : (_shop, index) =>
                  index === 0
                    ? `有${items.join("、") || comboLabel}，最符合`
                    : null,
            budgetCap: budgetCap * partySize,
          }),
          ...(range && range[1] > budgetCap * partySize
            ? [
                isDrinkCombo
                  ? `• 壓回預算 NT$${budgetCap * partySize} 內：改中杯、自取省外送費，或換外送費低一點的店。`
                  : `• 壓回預算 NT$${budgetCap * partySize} 內：領券用套餐、自取省外送費，或改小份。`,
              ]
            : []),
          ...(learning.oneTime.portionSmall &&
          (items.includes("薯條") || items.includes("雞塊"))
            ? ["• 你說不想吃太多：薯條選小份、雞塊選小盒。"]
            : []),
          ...platformCompareLines(top, {
            isDrink: isDrinkCombo,
            officialLabel:
              brand?.official?.label ??
              (adviceBrand === "麥當勞" ? "麥當勞歡樂送" : null),
            officialNote:
              brand?.official || adviceBrand === "麥當勞"
                ? "領到 APP 券或自取可能更便宜"
                : null,
            deals: channelDeals,
            brandName: adviceBrand,
            budgetCap: budgetCap * partySize,
            friesQty: cart.find((i) => i.name === "薯條")?.qty ?? 1,
          }),
          ...(shownDeals.length > 0
            ? ["• 優惠來源見下方連結，結帳前請確認有折。"]
            : []),
          top.overBudget
            ? `不好意思，第1名可能超過預算 NT$${budgetCap * partySize}，我不會默默超支。請問要${isDrinkCombo ? "改中杯" : "改小份"}、換便宜一點的，還是同意可能超過預算訂第1名？謝謝。`
            : `請問要訂第1名嗎？按「確定，就訂第1名」先建立訂餐請求（${ORDER_NOT_PLACED_NOTE}），謝謝。`,
        ].filter(Boolean);
        return finishChat(
          replyParts.join("\n") + (learningNote ? `\n${learningNote}` : ""),
          [],
          top.overBudget
            ? [
                "可能超過預算也可以，就訂第1名",
                "訂第2名",
                cartOp?.kind === "add" && cartOp.incoming[0]
                  ? `不要${cartOp.incoming[0].name}了`
                  : isDrinkCombo
                    ? "改中杯"
                    : "只要薯條雞塊不要主餐",
              ]
            : [
                "確定，就訂第1名",
                "訂第2名",
                cartOp?.kind === "add" && cartOp.incoming[0]
                  ? `不要${cartOp.incoming[0].name}了`
                  : isDrinkCombo
                    ? "換一家飲料店"
                    : "只要薯條雞塊不要主餐",
              ],
          learningNote,
          false,
          shops,
          links,
        );
      }

      let brandAsk = detectBrandIntent(msg);
      if (
        !brandAsk &&
        (/份量小一點|小份|便宜一點/.test(msg) || cheapAsk) &&
        !detectCategoryIntent(msg) &&
        parseCompoundAsk(msg).items.length === 0 &&
        lastIntentInfo &&
        brandByName(lastIntentInfo.label)
      ) {
        const ctxBrand = brandByName(lastIntentInfo.label);
        if (ctxBrand) brandAsk = { brand: ctxBrand, item: lastIntentInfo.item };
      }
      if (
        !brandAsk &&
        rejectAsk &&
        lastIntentInfo &&
        brandByName(lastIntentInfo.label)
      ) {
        const ctxBrand = brandByName(lastIntentInfo.label);
        if (ctxBrand) brandAsk = { brand: ctxBrand, item: lastIntentInfo.item };
      }
      if (brandAsk && !substituteConsent) {
        return runBrandSearch(
          brandAsk.brand,
          brandAsk.item,
          rejectAsk
            ? assistantShopMsgs
                .slice(-3)
                .map((s) => s[0]?.code)
                .filter((c): c is string => c != null)
            : [],
        );
      }
      if (rejectAsk && lastTop?.fallbackNote?.includes("替代方案")) {
        const brand = brandFromContext();
        if (brand) {
          return runSubstitute(
            brand,
            lastIntentInfo?.item ?? null,
            assistantShopMsgs
              .slice(-3)
              .map((s) => s[0]?.code)
              .filter((c): c is string => c != null),
          );
        }
      }

      // Category intent first: an explicit item request (紅茶, 火鍋, 拉麵…)
      // only ever sees shops of that category, ranked by distance +
      // rating + CP value. Deterministic on purpose: the model never
      // gets to answer a drink request with a hotpot shop.
      let intent = detectCategoryIntent(args.message);
      let intentLead = "";
      let excludeCodes: string[] = [];
      if (!intent && (rejectAsk || hasCustomOnly)) {
        intent = rebuildIntent();
        if (rejectAsk) {
          // Exclude every shop already put first in recent replies so
          // repeated「換一家」keeps moving instead of cycling back.
          excludeCodes = assistantShopMsgs
            .slice(-3)
            .map((s) => s[0]?.code)
            .filter((c): c is string => c != null);
          intentLead = /太貴|找便宜/.test(msg)
            ? "好，剛才那家先不推，改找更便宜的。"
            : /太遠/.test(msg)
              ? "好，剛才那家先不推，改找更近的。"
              : "好，不推剛才那家。";
        } else {
          intentLead = "好，客製改好了。";
        }
      }
      if (!intent && suggestAsk && (/喝/.test(msg) || lastIntentInfo?.label === "飲料")) {
        // 「你建議我喝什麼」needs a concrete item, not a category.
        // 紅茶 is the cheap, light default unless context says otherwise.
        intent = detectCategoryIntent(
          /咖啡|提神/.test(msg) ? "咖啡" : /珍珠|奶茶/.test(msg) ? "珍珠奶茶" : "紅茶",
        );
        intentLead = cheapAsk || /便宜/.test(recent.map((m) => m.content).join(""))
          ? "好，依你說的便宜優先。"
          : "好，幫你選好了。";
      }
      // A generic drink request still deserves a concrete item
      // suggestion （紅茶：便宜、清爽）, not just the category name.
      if (intent && intent.id === "drink" && intent.item === intent.label) {
        intent = { ...intent, item: "紅茶", dishId: "black-tea" };
        if (!intentLead)
          intentLead = cheapAsk
            ? "好，依你說的便宜優先。"
            : "好，幫你選一個具體的。";
      }
      if (intent) {
        const customization = detectDrinkCustomization(args.message);
        const longTermDrink =
          /通常|以後|記住|我都|習慣|每次/.test(args.message);
        const drinkNotes: string[] = [];
        if (longTermDrink) {
          if (customization.sweetness) {
            const row = await learnPreference(ctx, "drink_sweetness", customization.sweetness, "對話中的明確表達", prefs);
            if (row) drinkNotes.push(row.label);
          }
          if (customization.ice) {
            const row = await learnPreference(ctx, "drink_ice", customization.ice, "對話中的明確表達", prefs);
            if (row) drinkNotes.push(row.label);
          }
          if (customization.size) {
            const row = await learnPreference(ctx, "drink_size", customization.size, "對話中的明確表達", prefs);
            if (row) drinkNotes.push(row.label);
          }
        }
        const intentNote =
          drinkNotes.length > 0
            ? `我記下了：${drinkNotes.join("；")}（可在偏好頁查看、修改或刪除）`
            : learningNote;
        const hardInRequest = prefs.hardLimits.filter((term) =>
          hardTermInText(term, args.message),
        );
        const intentDish = intent.dishId ? dishById(intent.dishId) : undefined;
        if (
          hardInRequest.length > 0 ||
          (intentDish != null && !isRecommendable(intentDish, prefs))
        ) {
          const why =
            hardInRequest.length > 0
              ? `你說的「${intent.item}」可能含有你的硬限制（${hardInRequest.join("、")}），硬限制絕對排除，我不會推薦。`
              : `「${intent.item}」含有你的過敏原或食材不明、無法確認不含硬限制，我先不推薦。`;
          return finishChat(
            `${why}要不要換一個${intent.label}品項？我一樣先找${intent.label}店，再比距離、評分和CP值。`,
            [],
            intent.id === "drink"
              ? ["紅茶", "綠茶", "咖啡"]
              : ["幫我推薦附近的店"],
            intentNote,
          );
        }
        const { scored: intentScored } = await scoreDishes(
          ctx,
          prefs,
          period,
          weather,
        );
        // Drink intent searches wide first (user correction
        // 2026-12-17「我查明明就有飲料店」): the nearest-96 list can
        // miss open drink shops just beyond it — late at night only
        // ~137 shops around the user were deliverable and 44 of them
        // sat outside the nearest 96. A drink request must expand to
        // 480 shops before anyone may say no drink shop is open, and
        // the reply states how many deliverable shops were searched.
        const drinkWide =
          intent.id === "drink" ? await loadWideShops() : null;
        const drinkSearched = drinkWide
          ? drinkWide.searched
          : (shopResult?.shops.length ?? 0);
        const drinkScope = drinkWide
          ? drinkWide.wideFailed
            ? `擴大查詢失敗，只查了附近 ${drinkSearched} 家目前可外送的店`
            : `擴大查了附近 ${drinkSearched} 家目前可外送的店`
          : `查了附近 ${drinkSearched} 家目前可外送的店`;
        // 哪間便宜： strict cheapest-first by estimated total incl.
        // delivery fee, conclusion names the cheapest shop.
        const cheapCompareAsk = parseCompoundAsk(msg).compareAsk;
        const intentShops = await rankShops(
          ctx,
          effPrefs,
          period,
          weather,
          intentScored,
          drinkWide?.result ?? shopResult,
          3,
          null,
          intent,
          customization,
          {
            excludeCodes,
            cheapBoost: cheapAsk || /太貴|找便宜/.test(msg),
            cheapestFirst: cheapCompareAsk,
          },
        );
        if (intentShops.length === 0) {
          const verb = intent.id === "drink" ? "喝" : "吃";
          const noShopReply =
            shopData.status !== "ok"
              ? `你想${verb}${intent.item}，我會先找${intent.label}店，但目前無法取得附近 foodpanda 即時店家資料，我不會拿不相關的店充數。請點官方附近店家入口，或稍後再問我。`
              : intent.id === "drink"
                ? `不好意思，你想喝${intent.item}，我${drinkScope}，真的沒有營業中的飲料/茶飲/咖啡店，也沒有附帶賣飲料、又符合你硬限制的店可以退而求其次，我不會拿早餐店、火鍋店、宵夜店充數。可以點下方 foodpanda 搜尋「${intent.item}」看官方即時結果，或換個品項，謝謝。`
                : `你想吃${intent.item}，我先只找了${intent.label}店：附近目前可外送的${intent.label}店裡，沒有符合你硬限制與偏好的，我不會拿不相關的店充數。可以點下方 foodpanda 搜尋「${intent.item}」看官方即時結果，或換個品項。`;
          return finishChat(
            intentNote ? `${noShopReply}\n${intentNote}` : noShopReply,
            intent.dishId ? [intent.dishId] : [],
            intent.id === "drink"
              ? ["換一家飲料店", "綠茶", "咖啡"]
              : ["幫我推薦附近的店"],
            intentNote,
          );
        }
        const top = intentShops[0];
        if (!top) throw new Error("附近店家排序失敗");
        // Drink fallback must be stated up front, never passed off as a
        // drink shop: the user decides whether to accept it. The
        // searched scope is stated so「沒有飲料店」is checkable.
        if (intent.id === "drink" && top.fallbackNote) {
          intentLead = `先說清楚：我${drinkScope}，真的沒有營業中的飲料店，才退而求其次。${top.fallbackNote}`;
        } else if (top.fallbackNote) {
          intentLead = `先說清楚：${top.fallbackNote}${intentLead}`;
        } else if (intent.id === "drink") {
          // Echo the drink as ONE item with this message's stated
          // customization （波霸紅茶拿鐵、無糖微冰） so a split or
          // substituted item is visible immediately.
          const stated = [
            customization.size,
            customization.sweetness,
            customization.ice,
          ]
            .filter((x): x is string => x != null)
            .join("、");
          const heardItem = `你要的是${intent.item}${stated ? `（${stated}）` : ""}。`;
          const scopeLead = /渴|thirsty/i.test(msg)
            ? `好，你很渴。${heardItem}我${drinkScope}，先找飲料店。`
            : `好，${heardItem}我${drinkScope}，先找飲料店${cheapCompareAsk ? "，依含外送費預估總價由便宜到貴排" : ""}。`;
          intentLead = rejectAsk ? `${intentLead}${scopeLead}` : scopeLead;
        }
        // Say the learned adjustment out loud on the next recommendation:
        //「上次你說太甜，所以這次幫你改無糖、換一間。」Recent feedback
        // only (14 days), and only when the learned sweetness is really
        // the preselected one and the user didn't override it this time.
        if (!feedbackLead) {
          const learnedRows = await loadLearned(ctx);
          const sweetRow = learnedRows.find(
            (r) => r.kind === "drink_sweetness",
          );
          const avoidRow = learnedRows.find((r) => r.kind === "shop_avoid");
          const recent =
            sweetRow != null &&
            Date.now() - sweetRow.updatedAt.getTime() < 14 * 24 * 3600_000;
          if (
            intent.id === "drink" &&
            !customization.sweetness &&
            sweetRow &&
            recent &&
            /太甜/.test(sweetRow.source) &&
            top.orderDefaults.sweetness === sweetRow.value
          ) {
            feedbackLead =
              avoidRow && !shopMatchesLearned(top.name, avoidRow.value)
                ? `上次你說太甜，所以這次幫你改${sweetRow.value}、換一間（「${avoidRow.value}」排名已降低）。`
                : avoidRow
                  ? `上次你說太甜，所以這次幫你改${sweetRow.value}；「${avoidRow.value}」排名已降低，但附近目前只有這家符合，先說清楚。`
                  : `上次你說太甜，所以這次幫你改${sweetRow.value}。`;
          } else if (
            avoidRow &&
            intentShops.some((s) => s.learnedAvoid) &&
            !top.learnedAvoid
          ) {
            feedbackLead = `上次你不滿意「${avoidRow.value}」，所以這次優先推其他間，它排名已降低。`;
          }
        }
        if (feedbackLead) intentLead = `${feedbackLead}${intentLead}`;
        const replyText =
          describeSuggestion({
            shop: top,
            runnerUp: intentShops[1] ?? null,
            shops: intentShops,
            item:
              intent.item === intent.label && intent.id === "drink"
                ? "紅茶"
                : intent.item,
            isDrink: intent.id === "drink",
            lead: intentLead,
            budgetCap,
            cheapCompare: cheapCompareAsk,
          }) + (intentNote ? `\n${intentNote}` : "");
        return finishChat(
          replyText,
          intent.dishId ? [intent.dishId] : [],
          top.overBudget
            ? ["可能超過預算也可以，就訂第1名", "訂第2名", "份量小一點"]
            : intent.id === "drink"
              ? [
                  "確定，就訂第1名",
                  "訂第2名",
                  top.orderDefaults.sweetness === "無糖"
                    ? "改微糖"
                    : "改無糖去冰",
                ]
              : ["確定，就訂第1名", "訂第2名", "訂第3名"],
          intentNote,
          false,
          intentShops,
        );
      }

      // Specified item no category rule covers （想吃蔥油餅）: search
      // wide for shops actually matching that item; never substitute
      // an unrelated shop. Not found -> options, user decides.
      const explicitItem =
        detectExplicitItem(msg) ??
        (rejectAsk &&
        lastIntentInfo &&
        !INTENT_RULES.some((r) => r.label === lastIntentInfo.label) &&
        !brandByName(lastIntentInfo.label)
          ? lastIntentInfo.item
          : null);
      if (explicitItem) {
        const hardInItem = prefs.hardLimits.filter((term) =>
          hardTermInText(term, explicitItem),
        );
        const links = platformLinks(
          explicitItem,
          prefs.regionLat,
          prefs.regionLon,
        );
        const itemLinks: ChatLink[] = [
          {
            label: `Uber Eats 搜尋「${explicitItem}」`,
            url: links.ubereats,
            note: "官方即時搜尋入口；即時價格需輸入地址後看結帳頁",
          },
          {
            label: `foodpanda 搜尋「${explicitItem}」`,
            url: links.foodpanda,
            note: "官方即時搜尋頁，可能有更遠店家或自取選項",
          },
        ];
        if (hardInItem.length > 0) {
          return finishChat(
            `好，以你想吃的${explicitItem}為主；不好意思，它含有你的硬限制（${hardInItem.join("、")}），絕對排除，我不會訂。要換一個品項嗎？`,
            [],
            ["幫我推薦附近的店"],
            learningNote,
            false,
            [],
            itemLinks,
          );
        }
        const wide = await loadWideShops();
        if (wide.result) {
          const { scored } = await scoreDishes(ctx, prefs, period, weather);
          const shops = await rankShops(
            ctx,
            effPrefs,
            period,
            weather,
            scored,
            wide.result,
            3,
            null,
            {
              id: "explicit-item",
              label: explicitItem,
              item: explicitItem,
              dishId: null,
              cuisineKeywords: [explicitItem],
              nameKeywords: [explicitItem],
            },
            detectDrinkCustomization(msg),
            {
              excludeCodes: rejectAsk
                ? assistantShopMsgs
                    .slice(-3)
                    .map((s) => s[0]?.code)
                    .filter((c): c is string => c != null)
                : [],
              cheapBoost: cheapAsk || /太貴|找便宜/.test(msg),
            },
          );
          const top = shops[0];
          if (top) {
            return finishChat(
              describeSuggestion({
                shop: top,
                runnerUp: shops[1] ?? null,
                shops,
                item: explicitItem,
                isDrink: /茶|咖啡|豆漿|果汁/.test(explicitItem),
                lead: `好，以你想吃的${explicitItem}為主。`,
                budgetCap,
              }) + (learningNote ? `\n${learningNote}` : ""),
              [],
              top.overBudget
                ? ["可能超過預算也可以，就訂第1名", "訂第2名", "份量小一點"]
                : ["確定，就訂第1名", "訂第2名", "訂第3名"],
              learningNote,
              false,
              shops,
              itemLinks,
            );
          }
        }
        return finishChat(
          wide.noLocation
            ? `好，以你想吃的${explicitItem}為主。還沒取得你的位置，無法查附近店家；定位後我立刻擴大範圍幫你找，我不會拿不相關的店替代。`
            : `好，以你想吃的${explicitItem}為主。我擴大查了附近 ${wide.searched} 家目前可外送的店，不好意思，沒有主打${explicitItem}的店，我不會拿不相關的店替代。請你選下一步，謝謝：下方 Uber Eats/foodpanda 官方搜尋入口（次要連結）、等一下再查，或換個品項。`,
          [],
          [`等一下再查${explicitItem}`, "幫我推薦附近的店"],
          learningNote,
          false,
          [],
          itemLinks,
        );
      }

      // 防呆 layer 2: gibberish/emoji/insult/off-topic/spam that no
      // ordering branch claimed gets a witty, polite guide-back reply
      // with quick options — never a random recommendation.
      const noise = classifyChatNoise({
        message: msg,
        priorUserMessages: recent
          .filter((m) => m.role === "user")
          .map((m) => m.content),
        lastTopName: lastTop?.name ?? null,
        periodLabel: PERIOD_LABELS[period],
        weatherText: weather
          ? `${prefs.regionName ? `${prefs.regionName}` : "你附近"}現在${weather.description}，約 ${Math.round(weather.temp)}°C`
          : null,
      });
      if (noise) {
        return finishChat(noise.reply, [], noise.quickReplies, learningNote);
      }

      // Rank concrete nearby shops against the predicted dish types,
      // applying this message's one-time needs to the dish side.
      const { scored: scoredAll } = await scoreDishes(
        ctx,
        prefs,
        period,
        weather,
      );
      const otMain = learning.oneTime;
      const scoredForShops = scoredAll.filter((sc) => {
        if (otMain.portionSmall && sc.dish.portionSize === "large")
          return false;
        if (otMain.notSpicy && sc.dish.spicy >= 2) return false;
        if (
          otMain.avoidIngredient &&
          (sc.dish.name.includes(otMain.avoidIngredient) ||
            sc.dish.ingredients.some((i) =>
              i.includes(otMain.avoidIngredient ?? ""),
            ))
        )
          return false;
        return true;
      });
      const rankedShops = await rankShops(
        ctx,
        effPrefs,
        period,
        weather,
        scoredForShops,
        shopResult,
        12,
        null,
        null,
        null,
        {
          excludeCodes: rejectAsk
            ? assistantShopMsgs
                .slice(-3)
                .map((s) => s[0]?.code)
                .filter((c): c is string => c != null)
            : [],
          cheapBoost: cheapAsk || /太貴|找便宜/.test(msg),
        },
      );
      // Meal-period gate found nothing suitable (e.g. breakfast time but
      // no breakfast shop open nearby): say so honestly instead of
      // letting the model fill the gap with a hotpot/late-night shop.
      if (
        rankedShops.length === 0 &&
        shopData.status === "ok" &&
        /吃|餓|推薦|附近|餐|飯|麵|喝|早餐|午餐|晚餐|宵夜/.test(msg)
      ) {
        return finishChat(
          period === "breakfast"
            ? "現在是早餐時段（依你的常用餐時間判斷），我只找早餐類店家（早餐店/蛋餅/吐司/飯糰/粥/豆漿）：附近目前可外送的早餐類店家裡，沒有符合你硬限制與偏好的，我不會拿火鍋、晚餐或宵夜店充數。你可以直接告訴我想吃的品類（例如蛋餅、粥），我再依品類幫你找；或稍後再問我。"
            : `現在是${PERIOD_LABELS[period]}時段（依你的常用餐時間判斷），我只找${PERIOD_LABELS[period]}類店家：附近目前可外送的店家裡，沒有符合你硬限制與這次需求的，我不會拿其他餐別的店充數。你可以直接告訴我想吃的品類，我再依品類幫你找；或稍後再問我。`,
          [],
          period === "breakfast"
            ? ["蛋餅", "熱粥", "飯糰", "想喝豆漿"]
            : ["幫我推薦附近的店", "換一家"],
          learningNote,
        );
      }
      const shopsText = rankedShops
        .map((shop) => {
          const isDrinkShop = shop.matchedDish?.category === "drink";
          const range = estimatedTotalRange(shop, isDrinkShop);
          const d = shop.orderDefaults;
          return `${shop.code}｜${shop.name}｜距離${shop.distanceKm != null ? `${shop.distanceKm.toFixed(2)}公里` : "未知"}｜料理:${shop.cuisines.join("/") || "未標示"}${shop.rating != null ? `｜評分${shop.rating}（${shop.reviewNumber ?? "?"}則）` : ""}｜外送費NT$${shop.deliveryFee != null ? Math.round(shop.deliveryFee) : "?"}起｜低消NT$${shop.minOrderAmount != null ? Math.round(shop.minOrderAmount) : "?"}${range ? `｜含外送費預估總價約NT$${range[0]}–${range[1]}` : ""}${shop.hasDiscount ? "｜平台即時標示有優惠（金額未知）" : ""}｜建議品項方向:${shop.priceEstimate?.itemName ?? shop.matchedDish?.name ?? "無明確對應"}（${isDrinkShop ? `${d.size}、${d.sweetness}、${d.ice}` : `${d.portion}份量、${d.spicy}`}）｜理由:${shop.reasons.join("；")}`;
        })
        .join("\n");

      // Only recommendable, meal-period-appropriate dishes reach the
      // model: hard-limit matches, allergen matches, unknown hard-limit
      // ingredients and wrong-period items (e.g. hotpot at breakfast)
      // are removed before the prompt is built.
      const catalogText = DISHES.filter(
        (d) =>
          isRecommendable(d, prefs) &&
          d.category === "meal" &&
          d.mealPeriods.includes(period),
      )
        .map(
          (d) =>
            `${d.id}｜${d.name}｜${d.cuisine}｜辣度${d.spicy}｜份量:${d.portionSize}｜食材:${d.ingredients.join("/")}｜含有過敏原:${d.allergens.join("/") || "無"}｜過敏原資料不明:${d.allergenUnknown.join("/") || "無"}｜時段:${d.mealPeriods.join("/")}`,
        )
        .join("\n");
      const prefsText = [
        prefs.hardLimits.length
          ? `硬限制（絕對不要吃，已從菜單排除）:${prefs.hardLimits.join("、")}`
          : null,
        prefs.allergens.length ? `過敏原:${prefs.allergens.join("、")}` : null,
        prefs.dietary ? `飲食禁忌:${prefs.dietary}` : null,
        prefs.cuisines.length ? `喜歡料理（軟限制）:${prefs.cuisines.join("、")}` : null,
        prefs.flavorPreferences.length
          ? `喜歡口味（軟限制）:${prefs.flavorPreferences.join("、")}`
          : null,
        prefs.dislikes ? `不喜歡但可接受（軟限制）:${prefs.dislikes}` : null,
        prefs.budget != null ? `預算:NT$${prefs.budget}` : null,
        prefs.portion ? `份量偏好:${prefs.portion}` : null,
      ]
        .filter(Boolean)
        .join("；");
      const historyText = recent
        .map((m) => `${m.role === "user" ? "使用者" : "AI"}：${m.content}`)
        .join("\n");

      let reply = "";
      let dishIds: string[] = [];
      let chosenShops: ShopOut[] = [];
      let quickReplies: string[] = [];
      let usedFallback = false;
      try {
        const result = await ctx.inference.complete(
          [
            `你是 Predictive Food Agent 的 AI 飲食助理，用繁體中文自然對話，幫使用者決定吃什麼並點餐。`,
            `目前時段：${PERIOD_LABELS[period]}。${weather ? `天氣：${weather.description} ${Math.round(weather.temp)}°C。` : ""}${prefs.regionName ? `區域：${prefs.regionName}。` : ""}${prefs.contextLabel ? `使用者目前情境：${prefs.contextLabel}。` : ""}`,
            prefsText ? `使用者偏好：${prefsText}。` : "使用者尚未設定偏好。",
            `使用者這句話的需求訊號（先理解再回答，不要答非所問）：${JSON.stringify({ ...learning.oneTime, cheapAsk, rejectAsk, suggestAsk, compound: parseCompoundAsk(args.message) })}${effPrefs.budget != null ? `；預算上限約 NT$${effPrefs.budget}，優先挑含外送費預估總價在預算內的店，超預算要老實說` : ""}${learning.oneTime.portionSmall ? "；不想吃太多：推薦小份/份量偏小的品項並明說" : ""}${prefs.contextLabel ? `；情境：${prefs.contextLabel}` : ""}。一句話裡有多個需求或問題（品項組合、怎麼點便宜、優惠、比較、份量、預算）時逐一回答，不要只答一個。`,
            `已查證且還在期限內的優惠（${DEAL_CHECKED_AT} 查證，只能引用這些並註明期限與資格，絕不編造其他優惠、價格或期限；沒有適用優惠就老實說查不到）：\n${activeDeals(zoned.dateKey, { brandName: brandFromContext()?.name ?? null, items: parseCompoundAsk(args.message).items, fastfood: parseCompoundAsk(args.message).fastfood }).slice(0, 4).map(dealLine).join("\n") || "（目前無已查證優惠）"}`,
            learning.isOneTimeOnly
              ? `使用者這一次的需求（只限這次，不要當長期偏好）：${JSON.stringify(learning.oneTime)}`
              : "",
            learnedNotes.length > 0
              ? `系統剛學到並已記下：${learnedNotes.join("；")}。回覆時自然帶到即可，不要重複宣稱。`
              : "",
            shopData.status === "ok"
              ? `附近 foodpanda 即時店家（已依距離與你的偏好排序、目前可外送，查詢時間 ${shopData.fetchedAt ?? ""}），shopCodes 只能填這裡的店家 code，最多 3 家：\n${shopsText}`
              : `目前無法取得附近 foodpanda 即時店家資料：${shopData.error ?? ""}`,
            `可預測的餐點類型（用來對應店家料理方向，不是餐廳菜單），dishIds 填品項 id，最多 3 個：\n${catalogText}`,
            `回覆格式（必須完全照這個格式，列點、精簡、客氣，禁止長段落與重複解釋）：第一行一句結論。接著「推薦比較：」逐行列「• 第1名（最推薦）：店家｜品項（客製）｜約 NT$x–y（含外送費，預算內/可能超過）｜距離｜一句理由」「• 第2名：…」「• 第3名：…」，每名只寫這些，不多寫。接著「通路比價（同一個組合）：」逐通路列點（手機點餐自取/官方外送/foodpanda/Uber Eats，適用才列）：餐點價、外送費、可用優惠（附期限與資格）、折後預估總價、是否預算內；查不到寫未知，估算要標示，絕不編造價格或優惠。再列「通路排名：」第1/2/3名與一句結論哪個通路最便宜。優惠只列與目前組合直接相關的 1–2 個。最後一行問「請問要訂第1名嗎？謝謝。」以顧客想吃的為主，距離/評分/CP值只排同等選項；預算上限 NT$${budgetCap}，超預算不得首選、要明說。只能推薦清單裡的店，絕不編造店名/距離/評分/價格/時間/優惠；指定品牌不在清單時不擅自替代，明說找不到並給選項。餐別已過濾（${PERIOD_LABELS[period]}），飲料只推飲料店。承接前文，拒絕過的店不再推。「加」是保留既有組合再新增，「換成/不要X了」才替換或移除；增減後列完整清單並重算。絕不宣稱已下單；硬限制永遠優先。quickReplies 給「確定，就訂第1名」「訂第2名」「訂第3名」。防呆：使用者若亂打、打錯字、注音文、只有 emoji、罵人、重複刷屏或問跟食物無關的問題，不要亂推薦也不要答非所問——機智客氣地回應、誠實說聽不懂或超出點餐範圍，給範例（「我想喝紅茶」「我想吃麥當勞」）並引導回點餐，此時 shopCodes 與 dishIds 留空、quickReplies 給範例選項；打錯字先猜測意圖並明說猜測。`,
            historyText ? `對話紀錄：\n${historyText}` : "",
            `使用者：${args.message}`,
          ]
            .filter(Boolean)
            .join("\n\n"),
          {
            schema: z.object({
              reply: z.string(),
              dishIds: z.array(z.string()).max(3),
              shopCodes: z.array(z.string()).max(3),
              quickReplies: z.array(z.string()).max(4),
            }),
            timeout_secs: 60,
          },
        );
        reply = result.reply;
        // Hard gate: never surface a dish with a hard-limit/allergen match
        // or unknown hard-limit ingredients, even if the model suggested it.
        dishIds = result.dishIds.filter((id) => {
          const d = dishById(id);
          if (d == null || !isRecommendable(d, prefs)) return false;
          const ot = learning.oneTime;
          if (ot.portionSmall && d.portionSize === "large") return false;
          if (ot.notSpicy && d.spicy >= 2) return false;
          if (
            ot.avoidIngredient &&
            (d.name.includes(ot.avoidIngredient) ||
              d.ingredients.some((i) => i.includes(ot.avoidIngredient ?? "")))
          )
            return false;
          return true;
        });
        quickReplies = result.quickReplies.slice(0, 4);
        // Only shops from the live nearby list can surface, by code.
        chosenShops = result.shopCodes
          .map((code) => rankedShops.find((shop) => shop.code === code))
          .filter((shop): shop is ShopOut => shop != null);
        // Over-budget never leads, even if the model picked it first.
        chosenShops = [
          ...chosenShops.filter((shop) => !shop.overBudget),
          ...chosenShops.filter((shop) => shop.overBudget),
        ];
        if (chosenShops.length === 0 && dishIds.length > 0) {
          chosenShops = rankedShops
            .filter(
              (shop) =>
                shop.matchedDish != null &&
                dishIds.includes(shop.matchedDish.id),
            )
            .slice(0, 3);
          if (chosenShops.length === 0) chosenShops = rankedShops.slice(0, 3);
        }
        if (dishIds.length === 0 && chosenShops.length > 0) {
          dishIds = chosenShops
            .map((shop) => shop.matchedDish?.id)
            .filter((id): id is string => id != null);
        }
        // Format gate: a recommendation reply must be the ranked bullet
        // format. A long or unranked model reply is replaced with the
        // deterministic ranked comparison for the same shops.
        const topChosen = chosenShops[0];
        if (
          topChosen &&
          (!reply.includes("第1名") ||
            reply.length > 1100 ||
            reply.split("\n").some((line) => line.length > 180))
        ) {
          reply = describeSuggestion({
            shop: topChosen,
            runnerUp: chosenShops[1] ?? null,
            shops: chosenShops,
            item:
              topChosen.priceEstimate?.itemName ??
              topChosen.matchedDish?.name ??
              topChosen.cuisines[0] ??
              "餐點",
            itemForShop: (shop) =>
              shop.priceEstimate?.itemName ??
              shop.matchedDish?.name ??
              shop.cuisines[0] ??
              "餐點",
            isDrink: topChosen.matchedDish?.category === "drink",
            lead: "好，幫你整理好了。",
            budgetCap,
            deals: activeDeals(zoned.dateKey, {
              brandName: brandFromContext()?.name ?? null,
              items: parseCompoundAsk(args.message).items,
              fastfood: parseCompoundAsk(args.message).fastfood,
            }),
            brandName: brandFromContext()?.name ?? null,
          });
          quickReplies = ["確定，就訂第1名", "訂第2名", "訂第3名"];
        }
      } catch {
        usedFallback = true;
        const msg = args.message;
        const wantsSpicy = /辣/.test(msg);
        const wantsLight = /清淡|健康|輕食|沙拉/.test(msg);
        const { scored } = await scoreDishes(ctx, prefs, period, weather);
        const ot = learning.oneTime;
        const picks = scored
          .filter((s) => !wantsSpicy || ot.notSpicy || s.dish.spicy >= 2)
          .filter((s) => !wantsLight || s.dish.spicy === 0)
          .filter((s) => !ot.portionSmall || s.dish.portionSize !== "large")
          .filter((s) => !ot.notSpicy || s.dish.spicy < 2)
          .filter(
            (s) =>
              !ot.avoidIngredient ||
              (!s.dish.name.includes(ot.avoidIngredient) &&
                !s.dish.ingredients.some((i) =>
                  i.includes(ot.avoidIngredient ?? ""),
                )),
          )
          .slice(0, 3);
        const pickIds = new Set(picks.map((p) => p.dish.id));
        chosenShops = rankedShops
          .filter(
            (shop) =>
              shop.matchedDish != null && pickIds.has(shop.matchedDish.id),
          )
          .slice(0, 3);
        if (chosenShops.length === 0) chosenShops = rankedShops.slice(0, 3);
        dishIds = chosenShops
          .map((shop) => shop.matchedDish?.id)
          .filter((id): id is string => id != null);
        const fbTop = chosenShops[0];
        reply =
          fbTop != null
            ? describeSuggestion({
                shop: fbTop,
                runnerUp: chosenShops[1] ?? null,
                shops: chosenShops,
                item:
                  fbTop.priceEstimate?.itemName ??
                  fbTop.matchedDish?.name ??
                  fbTop.cuisines[0] ??
                  "餐點",
                itemForShop: (s) =>
                  s.priceEstimate?.itemName ??
                  s.matchedDish?.name ??
                  s.cuisines[0] ??
                  "餐點",
                isDrink: fbTop.matchedDish?.category === "drink",
                lead: learning.oneTime.portionSmall
                  ? "好，幫你挑份量小一點的。"
                  : rejectAsk
                    ? "好，不推剛才那家。"
                    : "好，幫你整理好了。",
                budgetCap,
              })
            : shopData.status !== "ok"
              ? `目前無法取得附近 foodpanda 即時店家資料，我不會隨便猜餐點。請點官方附近店家入口查看，或稍後再問我。`
              : "附近目前沒有符合你硬限制與這次需求的可外送店家。告訴我想吃的口味（辣/清淡）或預算，我再幫你縮小範圍。";
        quickReplies = ["確定，就訂第1名", "訂第2名", "訂第3名"];
      }

      if (learningNote) reply = `${reply}\n${learningNote}`;
      if (learning.hardLimitCandidate) {
        reply = `${reply}\n你說「${learning.hardLimitCandidate}」絕對不要吃，要加入硬限制嗎？加入後含有它的餐點會絕對排除、永不推薦。`;
        quickReplies = [
          `加入硬限制：${learning.hardLimitCandidate}`,
          "只是這次不要",
          ...quickReplies,
        ].slice(0, 4);
      } else if (learnedNotes.length > 0) {
        quickReplies = ["只是今天，不要記成長期偏好", ...quickReplies].slice(0, 4);
      }
      return finishChat(
        reply,
        dishIds,
        quickReplies,
        learningNote,
        usedFallback,
        chosenShops,
      );
    },
  }),

  clearChat: defineAction({
    description: "Clears the conversation history.",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.chatMessages);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getAnalytics: defineAction({
    description:
      "Computes eating-habit analytics from the user's own order-intent records: weekly meal times, top dish types, cuisine share, monthly intent counts, weather and location preferences. No prices: real prices live on the platforms.",
    request: z.object({
      tzOffsetMinutes: z.number().int().min(-840).max(840),
    }),
    response: z.object({
      totalOrders: z.number(),
      weeklyMealTimes: z.array(
        z.object({
          weekday: z.string(),
          breakfast: z.number(),
          lunch: z.number(),
          dinner: z.number(),
          lateNight: z.number(),
        }),
      ),
      topItems: z.array(
        z.object({ name: z.string(), cuisine: z.string(), count: z.number() }),
      ),
      cuisineShare: z.array(
        z.object({ cuisine: z.string(), count: z.number() }),
      ),
      monthlyIntents: z.array(
        z.object({ month: z.string(), orders: z.number() }),
      ),
      weatherPreference: z.array(
        z.object({
          condition: z.string(),
          orders: z.number(),
          topCuisine: z.string(),
        }),
      ),
      locationPreference: z.array(
        z.object({
          region: z.string(),
          orders: z.number(),
          topCuisine: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const orders = (await loadOrders(ctx)).filter(
        (o) => o.status !== "cancelled",
      );
      const local = (iso: string) =>
        new Date(new Date(iso).getTime() + args.tzOffsetMinutes * 60000);
      const weekdayLabels = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
      const weekly = weekdayLabels.map((weekday) => ({
        weekday,
        breakfast: 0,
        lunch: 0,
        dinner: 0,
        lateNight: 0,
      }));
      const itemCounts = new Map<string, { cuisine: string; count: number }>();
      const cuisineAgg = new Map<string, { count: number }>();
      const monthAgg = new Map<string, { orders: number }>();
      const weatherAgg = new Map<
        string,
        { orders: number; cuisines: Map<string, number> }
      >();
      const locationAgg = new Map<
        string,
        { orders: number; cuisines: Map<string, number> }
      >();

      for (const o of orders) {
        const d = local(o.createdAt);
        const bucket = weekly[d.getUTCDay()];
        if (bucket) {
          const p = o.mealPeriod as MealPeriod;
          if (p in bucket) bucket[p] += 1;
        }
        const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
        const m = monthAgg.get(monthKey) ?? { orders: 0 };
        m.orders += 1;
        monthAgg.set(monthKey, m);

        const condition =
          o.weatherDesc == null
            ? "未記錄天氣"
            : /雨|雷/.test(o.weatherDesc)
              ? "雨天"
              : o.weatherTemp != null && o.weatherTemp >= 28
                ? "炎熱（≥28°C）"
                : o.weatherTemp != null && o.weatherTemp <= 18
                  ? "偏冷（≤18°C）"
                  : "舒適";
        const w = weatherAgg.get(condition) ?? {
          orders: 0,
          cuisines: new Map<string, number>(),
        };
        w.orders += 1;
        weatherAgg.set(condition, w);

        const region = o.regionName ?? "未記錄區域";
        const l = locationAgg.get(region) ?? {
          orders: 0,
          cuisines: new Map<string, number>(),
        };
        l.orders += 1;
        locationAgg.set(region, l);

        for (const i of o.items) {
          const item = itemCounts.get(i.name) ?? { cuisine: i.cuisine, count: 0 };
          item.count += i.qty;
          itemCounts.set(i.name, item);
          const c = cuisineAgg.get(i.cuisine) ?? { count: 0 };
          c.count += i.qty;
          cuisineAgg.set(i.cuisine, c);
          w.cuisines.set(i.cuisine, (w.cuisines.get(i.cuisine) ?? 0) + i.qty);
          l.cuisines.set(i.cuisine, (l.cuisines.get(i.cuisine) ?? 0) + i.qty);
        }
      }

      const topCuisine = (map: Map<string, number>) =>
        [...map.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
      // Monday-first ordering for display.
      const weeklyOrdered = [
        weekly[1], weekly[2], weekly[3], weekly[4], weekly[5], weekly[6], weekly[0],
      ].filter((x): x is NonNullable<typeof x> => x != null);

      return {
        totalOrders: orders.length,
        weeklyMealTimes: weeklyOrdered,
        topItems: [...itemCounts.entries()]
          .map(([name, v]) => ({ name, cuisine: v.cuisine, count: v.count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 8),
        cuisineShare: [...cuisineAgg.entries()]
          .map(([cuisine, v]) => ({ cuisine, count: v.count }))
          .sort((a, b) => b.count - a.count),
        monthlyIntents: [...monthAgg.entries()]
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(-6)
          .map(([month, v]) => ({ month, orders: v.orders })),
        weatherPreference: [...weatherAgg.entries()]
          .map(([condition, v]) => ({
            condition,
            orders: v.orders,
            topCuisine: topCuisine(v.cuisines),
          }))
          .sort((a, b) => b.orders - a.orders),
        locationPreference: [...locationAgg.entries()]
          .map(([region, v]) => ({
            region,
            orders: v.orders,
            topCuisine: topCuisine(v.cuisines),
          }))
          .sort((a, b) => b.orders - a.orders),
      };
    },
  }),
} satisfies ActionsModule;
