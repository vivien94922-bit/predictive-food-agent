// Real nearby foodpanda Taiwan shops, shop-first.
//
// Verified live 2026-12-16: the official foodpanda Taiwan web vendor list
// is served by Delivery Hero's public listing endpoint
//   GET https://disco.deliveryhero.io/listing/api/v1/pandora/vendors
//     ?country=tw&language_id=6&opening_type=delivery
//     &vertical_type=restaurants&limit=96&offset=0
//     &configuration=Variant1&latitude={lat}&longitude={lng}
//     &customer_type=regular&sort=distance_asc
//   header: x-disco-client-id: web
// It returns real shops around the coordinates sorted by distance, each
// with name, distance (km), cuisines, rating/review count,
// minimum_delivery_fee, minimum_delivery_time, minimum_order_amount,
// metadata.is_delivery_available / is_temporary_closed and the shop's
// official foodpanda page URL (redirection_url). Sample (25.033,121.5654):
// 麵屋 千雲 (台北信義101店) 0.237km, rating 4.8, fee 29, time 40.
//
// The per-shop menu API on www.foodpanda.com.tw is bot-protected
// (PerimeterX 403, verified 2026-12-16, re-verified for the price
// estimate feature; the disco search endpoint returns shops only, no
// item prices), so menu items/prices are NOT fetched or invented here:
// the shop card links to that concrete shop's official page where the
// real menu lives. Total-price estimates therefore use a labelled
// typical-price range for the item plus the platform-returned delivery
// fee / service fee / stated packaging fee, and the user can type the
// real platform price to recalculate exactly.
//
// If this endpoint fails or is blocked, callers must show an honest
// "cannot fetch live shops" state with the official nearby-shops link.
// Never fill the gap with virtual shops or estimated distances.

export interface NearbyShop {
  code: string;
  name: string;
  cuisines: string[];
  /** km from the user's coordinates, as returned by foodpanda. */
  distanceKm: number | null;
  rating: number | null;
  reviewNumber: number | null;
  /** Only when foodpanda returned a positive figure. */
  deliveryFee: number | null;
  /** Platform minimum delivery time (minimum_delivery_time), minutes.
   *  Verified 2026-12-16: uniformly 40 for essentially every shop in
   *  Taipei/Taichung/Kaohsiung regardless of distance — a platform-wide
   *  floor/default, NOT a per-shop ETA, and no delivery-time range is
   *  returned. Display as「平台顯示至少約40分鐘」, never as this shop's
   *  precise estimate, and do not rank shops by it. */
  minDeliveryTime: number | null;
  minOrderAmount: number | null;
  /** Service fee % as returned: 0 = platform says none, null = unknown. */
  serviceFeePercent: number | null;
  /** Packaging/bag fee parsed from the shop's own platform description
   *  (e.g.「每筆訂單酌收提袋/包材費1元」); null when not stated. */
  packagingFee: number | null;
  /** Platform price tier (budget field, 1=cheapest); null if absent. */
  priceTier: number | null;
  /** Platform reports an active discount; amount unknown, never deducted
   *  from estimates. */
  hasDiscount: boolean;
  isDeliveryAvailable: boolean;
  isTemporaryClosed: boolean;
  /** The concrete shop's official foodpanda page. */
  url: string;
  address: string | null;
}

export interface NearbyShopsResult {
  shops: NearbyShop[];
  /** Total shops foodpanda reports around the coordinates. */
  availableCount: number | null;
  fetchedAt: string;
}

interface RawVendor {
  code?: unknown;
  name?: unknown;
  distance?: unknown;
  rating?: unknown;
  review_number?: unknown;
  minimum_delivery_fee?: unknown;
  minimum_delivery_time?: unknown;
  minimum_order_amount?: unknown;
  redirection_url?: unknown;
  web_path?: unknown;
  address?: unknown;
  description?: unknown;
  budget?: unknown;
  service_fee_percentage_amount?: unknown;
  is_service_fee_enabled?: unknown;
  discounts_info?: unknown;
  is_active?: unknown;
  vertical_segment?: unknown;
  cuisines?: Array<{ name?: unknown }>;
  metadata?: {
    is_delivery_available?: unknown;
    is_temporary_closed?: unknown;
    has_discount?: unknown;
  };
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
function positive(v: unknown): number | null {
  const n = num(v);
  return n != null && n > 0 ? n : null;
}
function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

/** Official nearby-shops entrance (no keyword): shops around the user. */
export function officialNearbyUrl(
  lat: number | null,
  lon: number | null,
): string {
  return lat != null && lon != null
    ? `https://www.foodpanda.com.tw/?lat=${lat}&lng=${lon}`
    : "https://www.foodpanda.com.tw/";
}

/**
 * Foodpanda's keyword search is separate from its distance-sorted listing.
 * A missing endpoint is an error, never an empty successful search.
 */
export async function fetchFoodpandaSearch(
  lat: number, lon: number, query: string, request: typeof fetch = fetch,
): Promise<NearbyShopsResult> {
  const q = query.trim().slice(0, 100);
  if (!q) throw new Error("缺少搜尋關鍵字");
  const response = await request("https://disco.deliveryhero.io/search/api/v1/feed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      q, location: { point: { longitude: lon, latitude: lat } },
      config: "Variant17", vertical_types: ["restaurants"],
      include_component_types: ["vendors"], include_fields: ["feed"],
      language_id: "6", opening_type: "delivery", platform: "web",
      language_code: "zh", customer_type: "regular", limit: 48, offset: 0,
      dynamic_pricing: 0, brand: "foodpanda", country_code: "tw",
      use_free_delivery_label: false,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Foodpanda 關鍵字搜尋暫時無法使用");
  const data = await response.json() as { feed?: { items?: Array<{ items?: RawVendor[] }> } };
  if (!Array.isArray(data.feed?.items)) throw new Error("Foodpanda 搜尋格式異常");
  const shops = data.feed.items.flatMap(group => Array.isArray(group.items) ? group.items : [])
    .map(parseVendor).filter((s): s is NearbyShop => s != null && s.isDeliveryAvailable && !s.isTemporaryClosed);
  return { shops, availableCount: null, fetchedAt: new Date().toISOString() };
}

function parseVendor(raw: RawVendor): NearbyShop | null {
  const code = str(raw.code);
  const name = str(raw.name);
  if (!code || !name) return null;
  // Restaurants only: the distance-sorted list also mixes in convenience
  // stores, supermarkets and pet shops, which are not meal recommendations.
  const segment = str(raw.vertical_segment);
  if (segment !== "restaurants" && segment !== "home_based_kitchen") {
    return null;
  }
  if (raw.is_active === false) return null;
  const url = str(raw.redirection_url) ?? str(raw.web_path);
  // Only link to the shop's official foodpanda Taiwan page.
  if (!url || !/^https:\/\/(www\.)?foodpanda\.com\.tw\/restaurant\//.test(url)) {
    return null;
  }
  const rating = positive(raw.rating);
  const reviews = positive(raw.review_number);
  // Packaging fee only when the shop states it in its platform
  // description; otherwise unknown and excluded from estimates.
  const desc = str(raw.description) ?? "";
  const packMatch = desc.match(
    /(?:提袋|包材|包裝)費\s*(?:NT\$|\$)?\s*(\d+(?:\.\d+)?)\s*元/,
  );
  const packagingFee = packMatch ? Number(packMatch[1]) : null;
  const serviceFeePercent =
    raw.is_service_fee_enabled === true
      ? num(raw.service_fee_percentage_amount)
      : raw.is_service_fee_enabled === false
        ? 0
        : null;
  return {
    code,
    name,
    cuisines: (raw.cuisines ?? [])
      .map((c) => str(c?.name))
      .filter((c): c is string => c != null),
    distanceKm: num(raw.distance),
    rating: reviews != null ? rating : null,
    reviewNumber: reviews,
    deliveryFee: positive(raw.minimum_delivery_fee),
    minDeliveryTime: positive(raw.minimum_delivery_time),
    minOrderAmount: positive(raw.minimum_order_amount),
    serviceFeePercent,
    packagingFee:
      packagingFee != null && Number.isFinite(packagingFee)
        ? packagingFee
        : null,
    priceTier: positive(raw.budget),
    hasDiscount:
      raw.metadata?.has_discount === true ||
      (Array.isArray(raw.discounts_info) && raw.discounts_info.length > 0),
    isDeliveryAvailable: raw.metadata?.is_delivery_available === true,
    isTemporaryClosed: raw.metadata?.is_temporary_closed === true,
    url,
    // foodpanda prefixes some addresses with internal markers like (△)/(O).
    address: str(raw.address)?.replace(/^\([^)]{1,3}\)\s*/, "") ?? null,
  };
}

/**
 * Fetches the nearest real foodpanda shops around the coordinates,
 * distance-ascending (foodpanda's own sort), restaurants only.
 * Throws on network/HTTP/shape failure so callers can show the honest
 * unavailable state instead of inventing shops.
 *
 * `limit` widens the search radius: the default 96 nearest shops can
 * miss a brand the user explicitly asked for (verified 2026-12-17:
 * at Taipei 101 the nearest McDonald's is 0.74 km away but outside
 * the nearest 96; limit=480 in one request finds it). A specified
 * brand/item is searched wide first — distance only ranks branches
 * of what the user wants, it never substitutes another shop.
 */
export async function fetchNearbyShops(
  lat: number,
  lon: number,
  limit = 96,
): Promise<NearbyShopsResult> {
  const params = new URLSearchParams({
    country: "tw",
    language_id: "6",
    opening_type: "delivery",
    vertical_type: "restaurants",
    limit: String(limit),
    offset: "0",
    configuration: "Variant1",
    latitude: String(lat),
    longitude: String(lon),
    customer_type: "regular",
    sort: "distance_asc",
  });
  const url = `https://disco.deliveryhero.io/listing/api/v1/pandora/vendors?${params}`;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "x-disco-client-id": "web",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) throw new Error(`foodpanda 店家資料回應 HTTP ${res.status}`);
      const data = (await res.json()) as {
        data?: { items?: RawVendor[]; available_count?: unknown };
      };
      const items = data.data?.items;
      if (!Array.isArray(items)) {
        throw new Error("foodpanda 店家資料格式異常");
      }
      const shops = items
        .map(parseVendor)
        .filter((s): s is NearbyShop => s != null)
        // Shop-first means actually orderable now: delivery available and
        // not temporarily closed, per foodpanda's own metadata.
        .filter((s) => s.isDeliveryAvailable && !s.isTemporaryClosed)
        .sort(
          (a, b) =>
            (a.distanceKm ?? Number.POSITIVE_INFINITY) -
            (b.distanceKm ?? Number.POSITIVE_INFINITY),
        );
      return {
        shops,
        availableCount: num(data.data?.available_count),
        fetchedAt: new Date().toISOString(),
      };
    } catch (e) {
      lastError = e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 600));
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("foodpanda 即時店家取得失敗");
}
