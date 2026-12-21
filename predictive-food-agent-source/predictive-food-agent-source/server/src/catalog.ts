// Predicted meal concepts (dish types), NOT restaurant/menu data.
//
// User decision (2026-12-16, revised): no virtual restaurants, menus,
// prices, distances or ETAs. The system predicts which dish/cuisine type
// the user likely wants (hard/soft limits, learned preferences, time,
// weather, located region), then links to the real official platforms:
// - foodpanda Taiwan: https://www.foodpanda.com.tw/?query={keyword}&lat={lat}&lng={lng}
//   (verified live 2026-12-16: keyword + coordinates open real results)
// - Uber Eats Taiwan: https://www.ubereats.com/tw/search?q={keyword}
//   (verified live 2026-12-16: keyword preserved; first visit asks for a
//   delivery address on the official site, then shows real results)
// Real restaurants, menus, prices, ratings and delivery times exist only
// on those official pages. Official foodpanda / Uber Eats API access
// still needs platform approval; until then these official live pages are
// the real-data source. Ingredient/allergen fields below describe the
// generic dish type (e.g. beef noodle soup contains beef) for hard-limit
// and allergen screening; the actual restaurant's ingredients must be
// confirmed on the platform page.

export type MealPeriod = "breakfast" | "lunch" | "dinner" | "lateNight";
export type Channel = "foodpanda" | "ubereats";
export type WeatherAffinity = "hot" | "cold" | "rainy" | "any";

export interface Dish {
  id: string;
  name: string;
  cuisine: string;
  /** Category intent gate: a drink request only ever matches drink shops,
   *  never a hotpot shop; meal prediction never guesses a drink as a meal. */
  category: "meal" | "drink";
  /** Keyword sent to the official platform search pages. */
  searchKeyword: string;
  tags: string[];
  /** Allergens this dish definitely contains. */
  allergens: string[];
  /** Allergens whose presence is unknown (sauces, cross-contact, options).
   *  Anything in neither list is confirmed-free for this dish type. */
  allergenUnknown: string[];
  /** Main ingredients this dish definitely contains . Used for
   *  hard-limit matching: a match excludes the dish everywhere. */
  ingredients: string[];
  /** Ingredients whose presence cannot be confirmed either way (自選料,
   *  unspecified side dishes...). If one matches a user hard limit, the
   *  dish is not recommended by default and needs explicit confirmation
   *  before entering the cart. In neither list = confirmed-free. */
  ingredientsUnknown: string[];
  /** Suits eating at home (hot, filling, delivery-friendly). */
  homeFriendly: boolean;
  mealPeriods: MealPeriod[];
  weatherAffinity: WeatherAffinity;
  spicy: 0 | 1 | 2 | 3;
  /** Typical portion size of this dish type (qualitative). */
  portionSize: "small" | "regular" | "large";
  description: string;
}

export const CUISINES = [
  "台式",
  "日式",
  "韓式",
  "泰式",
  "越式",
  "川菜",
  "美式",
  "義式",
  "健康輕食",
  "早餐",
  "飲料",
] as const;

// Generic preset options for the hard-limit step (absolutely-will-not-eat
// foods/ingredients). Users can also add their own; the personal list lives
// only in their preference data, never in docs or examples.
export const HARD_LIMIT_OPTIONS = [
  "牛肉",
  "豬肉",
  "鴨肉",
  "羊肉",
  "雞肉",
  "海鮮",
  "蝦",
  "芋頭",
  "菇類",
  "花生",
  "牛奶",
  "雞蛋",
  "麩質",
  "大豆",
  "香菜",
  "內臟",
] as const;

// Soft-limit options: taste/portion preferences that only affect ranking.
export const FLAVOR_OPTIONS = [
  "辣",
  "清淡",
  "重口味",
  "酸",
  "湯湯水水",
  "清爽",
] as const;

export const PORTION_OPTIONS = ["小份", "一般", "大份"] as const;

export const ALLERGENS = [
  "花生",
  "海鮮",
  "蝦",
  "牛奶",
  "雞蛋",
  "麩質",
  "大豆",
  "牛肉",
  "豬肉",
] as const;

export const CHANNEL_LABELS: Record<Channel, string> = {
  foodpanda: "foodpanda",
  ubereats: "Uber Eats",
};

// Official live search links (verified 2026-12-16, see header). Real
// restaurant/menu/price/ETA data lives on these pages only.
export function platformLinks(
  keyword: string,
  lat: number | null,
  lon: number | null,
): { foodpanda: string; ubereats: string } {
  const q = encodeURIComponent(keyword);
  const coords =
    lat != null && lon != null ? `&lat=${lat}&lng=${lon}` : "";
  return {
    foodpanda: `https://www.foodpanda.com.tw/?query=${q}${coords}`,
    ubereats: `https://www.ubereats.com/tw/search?q=${q}`,
  };
}

export const PERIOD_LABELS: Record<MealPeriod, string> = {
  breakfast: "早餐",
  lunch: "午餐",
  dinner: "晚餐",
  lateNight: "宵夜",
};

export const DISHES: Dish[] = [
  {
    id: "beef-noodle",
    name: "紅燒牛肉麵",
    cuisine: "台式",
    category: "meal",
    searchKeyword: "紅燒牛肉麵",
    tags: ["湯麵", "熱湯", "飽足"],
    allergens: ["牛肉", "麩質", "大豆"],
    allergenUnknown: ["花生"],
    ingredients: ["牛肉", "麵條", "青江菜"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["lunch", "dinner"],
    weatherAffinity: "cold",
    spicy: 1,
    portionSize: "large",
    description: "慢燉牛腱與紅燒湯頭，搭配手工麵條與青江菜。",
  },
  {
    id: "salmon-sushi",
    name: "鮭魚壽司拼盤",
    cuisine: "日式",
    category: "meal",
    searchKeyword: "鮭魚壽司拼盤",
    tags: ["生食", "清爽", "海鮮"],
    allergens: ["海鮮", "大豆"],
    allergenUnknown: ["蝦", "雞蛋"],
    ingredients: ["鮭魚", "米飯"],
    ingredientsUnknown: [],
    homeFriendly: false,
    mealPeriods: ["lunch", "dinner"],
    weatherAffinity: "hot",
    spicy: 0,
    portionSize: "small",
    description: "鮭魚握壽司與鮭魚捲組合，適合想吃清爽的時候。",
  },
  {
    id: "mala",
    name: "川味麻辣燙",
    cuisine: "川菜",
    category: "meal",
    searchKeyword: "川味麻辣燙",
    tags: ["麻辣", "熱湯", "自選料"],
    allergens: ["花生", "大豆"],
    allergenUnknown: ["海鮮", "蝦", "麩質", "牛肉", "豬肉"],
    ingredients: ["辣椒", "花椒", "蔬菜"],
    ingredientsUnknown: ["牛肉", "豬肉", "鴨肉", "芋頭", "菇類", "海鮮", "蝦"],
    homeFriendly: true,
    mealPeriods: ["lunch", "dinner", "lateNight"],
    weatherAffinity: "rainy",
    spicy: 3,
    portionSize: "large",
    description: "花椒與乾辣椒熬製的麻辣湯底，可自選蔬菜與肉片。",
  },
  {
    id: "chicken-salad",
    name: "舒肥雞胸沙拉",
    cuisine: "健康輕食",
    category: "meal",
    searchKeyword: "舒肥雞胸沙拉",
    tags: ["高蛋白", "低卡", "清爽"],
    allergens: ["雞蛋"],
    allergenUnknown: ["牛奶", "大豆"],
    ingredients: ["雞肉", "雞蛋", "生菜", "藜麥"],
    ingredientsUnknown: [],
    homeFriendly: false,
    mealPeriods: ["breakfast", "lunch", "dinner"],
    weatherAffinity: "hot",
    spicy: 0,
    portionSize: "small",
    description: "舒肥雞胸、生菜、藜麥與溏心蛋，附油醋醬。",
  },
  {
    id: "burger",
    name: "經典牛肉漢堡",
    cuisine: "美式",
    category: "meal",
    searchKeyword: "經典牛肉漢堡",
    tags: ["漢堡", "薯條", "飽足"],
    allergens: ["牛肉", "麩質", "牛奶"],
    allergenUnknown: ["雞蛋", "大豆"],
    ingredients: ["牛肉", "麵包", "起司", "生菜", "番茄", "馬鈴薯"],
    ingredientsUnknown: [],
    homeFriendly: false,
    mealPeriods: ["lunch", "dinner", "lateNight"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "large",
    description: "手打牛肉排、切達起司與生菜番茄，附薯條。",
  },
  {
    id: "pasta",
    name: "番茄海鮮義大利麵",
    cuisine: "義式",
    category: "meal",
    searchKeyword: "番茄海鮮義大利麵",
    tags: ["義大利麵", "海鮮", "番茄"],
    allergens: ["海鮮", "蝦", "麩質"],
    allergenUnknown: ["牛奶", "大豆"],
    ingredients: ["蝦", "蛤蜊", "番茄", "義大利麵"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["lunch", "dinner"],
    weatherAffinity: "any",
    spicy: 1,
    portionSize: "regular",
    description: "鮮蝦、蛤蜊與番茄醬汁，灑上羅勒與起司粉。",
  },
  {
    id: "braised-pork-rice",
    name: "滷肉飯套餐",
    cuisine: "台式",
    category: "meal",
    searchKeyword: "滷肉飯套餐",
    tags: ["小吃", "平價", "快速"],
    allergens: ["豬肉", "大豆", "雞蛋"],
    allergenUnknown: ["花生", "麩質"],
    ingredients: ["豬肉", "雞蛋", "青菜", "米飯"],
    ingredientsUnknown: ["菇類"],
    homeFriendly: true,
    mealPeriods: ["lunch", "dinner", "lateNight"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "regular",
    description: "手切滷肉、滷蛋與燙青菜的經典組合。",
  },
  {
    id: "bibimbap",
    name: "韓式石鍋拌飯",
    cuisine: "韓式",
    category: "meal",
    searchKeyword: "韓式石鍋拌飯",
    tags: ["拌飯", "鍋巴", "蔬菜"],
    allergens: ["牛肉", "雞蛋", "大豆"],
    allergenUnknown: ["花生", "海鮮"],
    ingredients: ["牛肉", "雞蛋", "蔬菜", "米飯"],
    ingredientsUnknown: ["菇類"],
    homeFriendly: true,
    mealPeriods: ["lunch", "dinner"],
    weatherAffinity: "cold",
    spicy: 2,
    portionSize: "large",
    description: "石鍋鍋巴、五色蔬菜與韓式辣醬，附半熟蛋。",
  },
  {
    id: "pho",
    name: "越南牛肉河粉",
    cuisine: "越式",
    category: "meal",
    searchKeyword: "越南牛肉河粉",
    tags: ["湯麵", "清爽", "香草"],
    allergens: ["牛肉"],
    allergenUnknown: ["海鮮", "蝦", "花生"],
    ingredients: ["牛肉", "河粉", "九層塔", "檸檬"],
    ingredientsUnknown: [],
    homeFriendly: false,
    mealPeriods: ["lunch", "dinner"],
    weatherAffinity: "rainy",
    spicy: 1,
    portionSize: "small",
    description: "清燉牛骨湯、河粉與九層塔、檸檬，酸香開胃。",
  },
  {
    id: "egg-pancake",
    name: "蔥抓餅加蛋",
    cuisine: "早餐",
    category: "meal",
    searchKeyword: "蔥抓餅加蛋",
    tags: ["早餐", "平價", "快速"],
    allergens: ["雞蛋", "麩質"],
    allergenUnknown: ["大豆", "牛奶"],
    ingredients: ["雞蛋", "麵粉", "蔥"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lateNight"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "small",
    description: "酥香蔥抓餅包蛋，可加辣醬或胡椒鹽。",
  },
  {
    id: "danbing",
    name: "蛋餅",
    cuisine: "早餐",
    category: "meal",
    searchKeyword: "蛋餅",
    tags: ["早餐", "平價", "快速"],
    allergens: ["雞蛋", "麩質"],
    allergenUnknown: ["大豆", "牛奶"],
    ingredients: ["雞蛋", "麵粉", "蔥"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lateNight"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "small",
    description: "早餐店現煎蛋餅，可選原味、起司或玉米等口味。",
  },
  {
    id: "toast-sandwich",
    name: "肉鬆蛋吐司",
    cuisine: "早餐",
    category: "meal",
    searchKeyword: "肉鬆蛋吐司",
    tags: ["早餐", "吐司", "三明治"],
    allergens: ["雞蛋", "麩質"],
    allergenUnknown: ["牛奶", "大豆"],
    ingredients: ["麵包", "雞蛋", "肉鬆"],
    ingredientsUnknown: ["豬肉"],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "regular",
    description: "炭烤吐司夾煎蛋與肉鬆，早餐店與吐司專賣店常見品項。",
  },
  {
    id: "rice-ball",
    name: "飯糰",
    cuisine: "早餐",
    category: "meal",
    searchKeyword: "飯糰",
    tags: ["早餐", "平價", "飽足"],
    allergens: ["麩質", "雞蛋"],
    allergenUnknown: ["花生", "大豆"],
    ingredients: ["米飯", "油條", "菜脯", "雞蛋"],
    ingredientsUnknown: ["豬肉"],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "regular",
    description: "糯米包油條、菜脯與滷蛋的台式飯糰，早餐常見。",
  },
  {
    id: "congee",
    name: "熱粥",
    cuisine: "早餐",
    category: "meal",
    searchKeyword: "粥",
    tags: ["早餐", "熱湯", "清淡"],
    allergens: [],
    allergenUnknown: ["海鮮", "蝦", "雞蛋"],
    ingredients: ["米飯", "蔥"],
    ingredientsUnknown: ["豬肉", "雞蛋", "海鮮"],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch", "dinner", "lateNight"],
    weatherAffinity: "rainy",
    spicy: 0,
    portionSize: "small",
    description: "熱呼呼的粥品，清淡好入口，早餐與宵夜都適合；實際配料以店家菜單為準。",
  },
  {
    id: "ramen",
    name: "豚骨拉麵",
    cuisine: "日式",
    category: "meal",
    searchKeyword: "豚骨拉麵",
    tags: ["湯麵", "濃厚", "叉燒"],
    allergens: ["豬肉", "雞蛋", "麩質"],
    allergenUnknown: ["大豆", "海鮮"],
    ingredients: ["豬肉", "雞蛋", "麵條", "蔥"],
    ingredientsUnknown: ["菇類"],
    homeFriendly: true,
    mealPeriods: ["lunch", "dinner", "lateNight"],
    weatherAffinity: "cold",
    spicy: 0,
    portionSize: "large",
    description: "濃厚豚骨湯、叉燒與溏心蛋，麵條可選硬度。",
  },
  {
    id: "pad-krapao",
    name: "泰式打拋豬飯",
    cuisine: "泰式",
    category: "meal",
    searchKeyword: "泰式打拋豬飯",
    tags: ["打拋", "下飯", "香辣"],
    allergens: ["豬肉", "雞蛋", "海鮮"],
    allergenUnknown: ["蝦", "花生", "大豆"],
    ingredients: ["豬肉", "雞蛋", "打拋葉", "米飯"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["lunch", "dinner"],
    weatherAffinity: "hot",
    spicy: 2,
    portionSize: "regular",
    description: "打拋葉與豬絞肉大火快炒，附半熟荷包蛋。",
  },
  {
    id: "black-tea",
    name: "紅茶",
    cuisine: "飲料",
    category: "drink",
    searchKeyword: "紅茶",
    tags: ["茶飲", "手搖", "飲料"],
    allergens: [],
    allergenUnknown: [],
    ingredients: ["紅茶"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch", "dinner", "lateNight"],
    weatherAffinity: "hot",
    spicy: 0,
    portionSize: "small",
    description: "茶飲店的紅茶，可選甜度、冰塊與杯型。",
  },
  {
    id: "green-tea",
    name: "綠茶",
    cuisine: "飲料",
    category: "drink",
    searchKeyword: "綠茶",
    tags: ["茶飲", "手搖", "飲料"],
    allergens: [],
    allergenUnknown: [],
    ingredients: ["綠茶"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch", "dinner", "lateNight"],
    weatherAffinity: "hot",
    spicy: 0,
    portionSize: "small",
    description: "茶飲店的綠茶，可選甜度、冰塊與杯型。",
  },
  {
    id: "milk-tea",
    name: "珍珠奶茶",
    cuisine: "飲料",
    category: "drink",
    searchKeyword: "珍珠奶茶",
    tags: ["茶飲", "手搖", "飲料", "珍珠"],
    allergens: ["牛奶"],
    allergenUnknown: [],
    ingredients: ["牛奶", "珍珠", "紅茶"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch", "dinner", "lateNight"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "small",
    description: "奶茶加珍珠，可選甜度、冰塊與杯型。",
  },
  {
    id: "coffee",
    name: "咖啡",
    cuisine: "飲料",
    category: "drink",
    searchKeyword: "咖啡",
    tags: ["咖啡", "飲料"],
    allergens: [],
    allergenUnknown: ["牛奶"],
    ingredients: ["咖啡"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch", "dinner", "lateNight"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "small",
    description: "咖啡店的咖啡，可選冰熱、甜度與杯型（拿鐵含牛奶）。",
  },
  {
    id: "soy-milk",
    name: "豆漿",
    cuisine: "飲料",
    category: "drink",
    searchKeyword: "豆漿",
    tags: ["豆漿", "早餐", "飲料"],
    allergens: ["大豆"],
    allergenUnknown: [],
    ingredients: ["大豆"],
    ingredientsUnknown: [],
    homeFriendly: true,
    mealPeriods: ["breakfast", "lunch", "dinner", "lateNight"],
    weatherAffinity: "any",
    spicy: 0,
    portionSize: "small",
    description: "豆漿店或飲料店的豆漿，可選甜度與冰熱。",
  },
];

export function dishById(id: string): Dish | undefined {
  return DISHES.find((d) => d.id === id);
}

export function periodForHour(hour: number): MealPeriod {
  if (hour >= 5 && hour < 10) return "breakfast";
  if (hour >= 10 && hour < 15) return "lunch";
  if (hour >= 15 && hour < 22) return "dinner";
  return "lateNight";
}
