import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
AlertTriangle,
Ban,
Flame,
LocateFixed,
ExternalLink,
Plus,
Minus,
Check, ShoppingBag,
Search,
X,
MapPin,
Star, RefreshCw
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { DISH_IMAGES, ORDER_NOT_PLACED_NOTE, ORDER_STATUS_FLOW, STATUS_LABELS, estimateTotal, formatDateTime, formatFetchedAt, formatKm, formatTotalRange, type Dish, type Order, type Shop, type ShopData, type TotalEstimate, type View } from "./lib";

const FIELDS = actionFields<typeof Actions>();

export function RealDataBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200">
      附近店家即時資料 · 距離優先
    </span>
  );
}

/**
 * Official live search links. Real restaurants, menus, prices, ratings
 * and delivery times exist only on these platform pages; this system
 * never invents them. foodpanda carries the located coordinates;
 * Uber Eats keeps the keyword and asks for a delivery address first
 * time on its official site.
 */
export function PlatformLinks({
  dish,
  compact = false,
}: {
  dish: Dish;
  compact?: boolean;
}) {
  const cls = compact
    ? "inline-flex items-center gap-1 rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
    : "flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]";
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={dish.platformLinks.foodpanda}
        target="_blank"
        rel="noreferrer"
        aria-label={`在 foodpanda 即時搜尋${dish.searchKeyword}（真實餐廳、價格與送達時間）`}
        className={cls}
      >
        <ExternalLink size={compact ? 12 : 14} />
        foodpanda 搜尋「{dish.searchKeyword}」
      </a>
      <a
        href={dish.platformLinks.ubereats}
        target="_blank"
        rel="noreferrer"
        aria-label={`在 Uber Eats 即時搜尋${dish.searchKeyword}（真實餐廳、價格與送達時間）`}
        className={cls}
      >
        <ExternalLink size={compact ? 12 : 14} />
        Uber Eats 搜尋「{dish.searchKeyword}」
      </a>
    </div>
  );
}

/**
 * Consistent restriction notice on every dish surface (chat, recommend,
 * cart, order confirm). Hard limits first: confirmed match = absolutely
 * excluded; unknown ingredient = not recommended by default, explicit
 * confirmation required. Then the allergen three states.
 */
export function RestrictionNotice({ dish }: { dish: Dish }) {
  return (
    <div className="space-y-1">
      {dish.hardLimitHits.length > 0 && (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-lg bg-red-100 px-2.5 py-2 text-xs font-bold leading-relaxed text-red-900 dark:bg-red-900/40 dark:text-red-100"
        >
          <Ban size={14} className="mt-0.5 shrink-0" />
          含有你的硬限制：{dish.hardLimitHits.join("、")}，絕對排除，不能加入想吃清單。
        </p>
      )}
      {dish.hardLimitUnknown.length > 0 && (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-lg bg-amber-100 px-2.5 py-2 text-xs font-bold leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          食材不明，無法確認不含你的硬限制：{dish.hardLimitUnknown.join("、")}
          。預設不推薦，需你明確確認後才能加入想吃清單。
        </p>
      )}
      {dish.allergens.length > 0 && (
        <p className="text-xs text-[var(--dim)]">
          這類餐點通常含有過敏原：{dish.allergens.join("、")}（實際以餐廳菜單為準）
        </p>
      )}
      {dish.allergenWarning.length > 0 ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-lg bg-amber-100 px-2.5 py-2 text-xs font-bold leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          過敏原資料不明：{dish.allergenWarning.join("、")}
          。無法確認是否含有，需你確認後才能繼續。
        </p>
      ) : dish.allergenUnknown.length > 0 ? (
        <p className="text-xs text-[var(--dim)]">
          過敏原資料不明：{dish.allergenUnknown.join("、")}（實際以餐廳菜單為準）
        </p>
      ) : null}
      {dish.allergenSafeForUser && dish.hardLimitUnknown.length === 0 && (
        <p className="text-xs text-[var(--accent-strong)]">
          依餐點類型資料，確認不含你的過敏原（實際以餐廳菜單為準）
        </p>
      )}
    </div>
  );
}

export function ChipGroup({
  label,
  description,
  options,
  selected,
  onToggle,
}: {
  label: string;
  description?: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-bold text-[var(--text)]">{label}</legend>
      {description && (
        <p className="mb-2 text-xs leading-relaxed text-[var(--dim)]">{description}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(opt)}
              className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                active
                  ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                  : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Hard-limit editor: preset chips plus free-form additions. Selected items
 * are listed first so a pre-filled list is easy to confirm or remove.
 */
export function HardLimitEditor({
  options,
  selected,
  onChange,
}: {
  options: string[];
  selected: string[];
  onChange: (value: string[]) => void;
}) {
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const toggle = (value: string) =>
    onChange(
      selected.includes(value)
        ? selected.filter((x) => x !== value)
        : [...selected, value],
    );
  const addCustom = () => {
    const value = custom.trim();
    if (!value) {
      setError("請先輸入一定不要吃的食物或食材。");
      return;
    }
    if (value.length > 20) {
      setError("名稱太長，請用 20 個字以內的食材名稱。");
      return;
    }
    if (selected.includes(value)) {
      setError(`「${value}」已經在硬限制清單裡了。`);
      return;
    }
    setError("");
    setCustom("");
    onChange([...selected, value]);
  };
  return (
    <div className="space-y-3">
      {selected.length > 0 ? (
        <div>
          <p className="mb-2 text-sm font-bold text-[var(--text)]">
            目前的硬限制（點 × 移除）
          </p>
          <div className="flex flex-wrap gap-2">
            {selected.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 rounded-full bg-red-100 py-1 pl-3 pr-1.5 text-sm font-bold text-red-900 dark:bg-red-900/40 dark:text-red-100"
              >
                {item}
                <button
                  type="button"
                  onClick={() => toggle(item)}
                  aria-label={`移除硬限制 ${item}`}
                  className="flex h-6 w-6 items-center justify-center rounded-full"
                >
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-[var(--dim)]">
          目前沒有設定硬限制。從下方選擇，或自己輸入一定不要吃的食物。
        </p>
      )}
      <ChipGroup
        label="常見食材（點選加入硬限制）"
        options={options}
        selected={selected}
        onToggle={toggle}
      />
      <div>
        <label
          htmlFor="hard-limit-custom"
          className="mb-1.5 block text-sm font-bold text-[var(--text)]"
        >
          自己輸入
        </label>
        <div className="flex gap-2">
          <input
            id="hard-limit-custom"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder="例如：某種你一定不要吃的食材"
            className="min-w-0 flex-1 rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          />
          <button
            type="button"
            onClick={addCustom}
            className="shrink-0 rounded-xl bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            加入硬限制
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-1.5 text-sm text-[var(--coral)]">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export function Spicy({ level }: { level: number }) {
  if (level === 0) return <span className="text-xs text-[var(--dim)]">不辣</span>;
  return (
    <span
      className="inline-flex items-center text-[var(--coral)]"
      aria-label={`辣度 ${level}`}
    >
      {Array.from({ length: level }).map((_, i) => (
        <Flame key={i} size={13} fill="currentColor" />
      ))}
    </span>
  );
}

export function DishCard({
  dish,
  onAdd,
  adding,
  showReasons = true,
}: {
  dish: Dish;
  onAdd: (dish: Dish) => void;
  adding: boolean;
  showReasons?: boolean;
}) {
  const img = DISH_IMAGES[dish.id];
  return (
    <article className="overflow-hidden rounded-[var(--radius)] bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]">
      {img && (
        <img
          src={img}
          alt={dish.name}
          className="h-40 w-full object-cover"
          loading="lazy"
        />
      )}
      <div className="space-y-2 p-4">
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">{dish.name}</h3>
          <p className="mt-0.5 text-xs text-[var(--dim)]">
            預測想吃的餐點類型 · {dish.cuisine}
          </p>
        </div>
        <p className="text-sm text-[var(--dim)]">{dish.description}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--dim)]">
          <Spicy level={dish.spicy} />
          <span>
            份量：
            {dish.portionSize === "small"
              ? "偏小"
              : dish.portionSize === "large"
                ? "偏大"
                : "一般"}
          </span>
          <span>真實餐廳、價格與送達時間見平台即時頁</span>
        </div>
        <PlatformLinks dish={dish} />
        <RestrictionNotice dish={dish} />
        {showReasons && dish.reasons.length > 0 && (
          <ul className="space-y-0.5 pt-1">
            {dish.reasons.map((r) => (
              <li key={r} className="text-xs text-[var(--accent-strong)]">
                ✓ {r}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => onAdd(dish)}
          disabled={adding || dish.hardLimitHits.length > 0}
          aria-label={`將${dish.name}加入想吃清單`}
          className="mt-1 flex w-full items-center justify-center gap-1 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-medium text-[var(--on-accent)] disabled:opacity-50"
        >
          <Plus size={16} />
          {dish.hardLimitHits.length > 0
            ? "含硬限制，不可加入"
            : dish.hardLimitUnknown.length > 0 || dish.allergenWarning.length > 0
              ? "確認警示後加入想吃清單"
              : "加入想吃清單"}
        </button>
      </div>
    </article>
  );
}

export function SectionTitle({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-lg font-bold text-[var(--text)]">{title}</h2>
      {action}
    </div>
  );
}

export function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-2">
      <span>
        <span className="block text-sm font-medium text-[var(--text)]">{label}</span>
        {description && (
          <span className="block text-xs text-[var(--dim)]">{description}</span>
        )}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
        className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--border)] transition-colors checked:bg-[var(--accent)]"
      />
    </label>
  );
}

const PRESET_REGIONS = [
  { name: "台北市", lat: 25.033, lon: 121.5654 },
  { name: "新北市", lat: 25.012, lon: 121.465 },
  { name: "桃園市", lat: 24.993, lon: 121.301 },
  { name: "新竹市", lat: 24.804, lon: 120.971 },
  { name: "台中市", lat: 24.137, lon: 120.687 },
  { name: "台南市", lat: 22.999, lon: 120.227 },
  { name: "高雄市", lat: 22.627, lon: 120.301 },
];

/**
 * Manual region selection, the fallback when auto-locating on open is
 * denied/fails (and the override in location management). The
 * "使用目前位置" retry button only appears with allowDeviceLocation.
 */
export function RegionPicker({
  onDone,
  allowDeviceLocation = false,
}: {
  onDone?: () => void;
  allowDeviceLocation?: boolean;
}) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<
    Array<{ name: string; detail: string; lat: number; lon: number; tz: string | null }>
  >([]);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    queryClient.invalidateQueries({ queryKey: ["weather"] });
    queryClient.invalidateQueries({ queryKey: ["prediction"] });
    queryClient.invalidateQueries({ queryKey: ["recommendations"] });
  };

  const setRegion = useMutation({
    mutationFn: (args: {
      name: string;
      lat: number;
      lon: number;
      tz: string | null;
      mode: "manual" | "granted";
    }) => api.setRegion(args),
    onSuccess: () => {
      invalidate();
      onDone?.();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "儲存失敗"),
  });

  const search = useMutation({
    mutationFn: (q: string) => api.searchPlaces({ query: q }),
    onSuccess: (data) => {
      setPlaces(data.places);
      setError(data.error ?? (data.places.length === 0 ? "找不到這個地點，換個關鍵字試試。" : ""));
    },
    onError: (e) => setError(e instanceof Error ? e.message : "搜尋失敗"),
  });

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("這個裝置不支援定位，請手動選擇區域。");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setRegion.mutate({
          name: "目前位置",
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
          mode: "granted",
        });
      },
      () => {
        setLocating(false);
        setError("無法取得定位（可能未授權），請手動選擇區域。");
      },
      { timeout: 10000 },
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {PRESET_REGIONS.map((r) => (
          <button
            key={r.name}
            type="button"
            disabled={setRegion.isPending}
            onClick={() =>
              setRegion.mutate({
                name: r.name,
                lat: r.lat,
                lon: r.lon,
                tz: "Asia/Taipei",
                mode: "manual",
              })
            }
            className="rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            {r.name}
          </button>
        ))}
        {allowDeviceLocation && (
          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating || setRegion.isPending}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50"
          >
            <LocateFixed size={14} /> {locating ? "定位中…" : "使用目前位置"}
          </button>
        )}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) search.mutate(query.trim());
        }}
      >
        <label className="sr-only" htmlFor="region-search">
          搜尋區域
        </label>
        <input
          {...FIELDS.searchPlaces.query}
          id="region-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜尋城市或地區，例如：板橋"
          className="min-w-0 flex-1 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
        />
        <button
          type="submit"
          disabled={search.isPending || !query.trim()}
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-sm font-medium text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
        >
          <Search size={14} /> 搜尋
        </button>
      </form>
      {places.length > 0 && (
        <ul className="divide-y divide-[var(--border)] rounded-xl ring-1 ring-[var(--border)]">
          {places.map((p, i) => (
            <li key={`${p.name}-${i}`}>
              <button
                type="button"
                disabled={setRegion.isPending}
                onClick={() =>
                  setRegion.mutate({
                    name: p.name,
                    lat: p.lat,
                    lon: p.lon,
                    tz: p.tz,
                    mode: "manual",
                  })
                }
                className="w-full px-3 py-2.5 text-left"
                aria-label={`選擇區域 ${p.name}`}
              >
                <span className="block text-sm font-medium text-[var(--text)]">
                  {p.name}
                </span>
                {p.detail && (
                  <span className="block text-xs text-[var(--dim)]">{p.detail}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-[var(--coral)]">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Automatic total-price estimate incl. delivery fee, with breakdown.
 * Item price is a labelled range (real menu prices cannot be fetched)
 * unless the user entered the real platform price; delivery/service/
 * packaging fees count only when the platform returned them; unknown
 * fees and discounts are stated as not included, never guessed.
 */
export function EstimateBreakdown({
  shop,
  estimate,
  itemLabel,
  qty,
  compact = false,
}: {
  shop: Shop;
  estimate: TotalEstimate;
  itemLabel: string;
  qty: number;
  compact?: boolean;
}) {
  const range = (lo: number, hi: number) =>
    lo === hi ? `NT$${Math.round(lo)}` : `NT$${Math.round(lo)}–${Math.round(hi)}`;
  return (
    <div className="rounded-2xl bg-[var(--surface-2)] px-4 py-3">
      <p className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-bold text-[var(--text)]">
          預估總價（含外送費）
        </span>
        <span className="text-xl font-black text-[var(--accent-strong)]">
          {formatTotalRange(estimate)}
          {estimate.exact && estimate.deliveryFee != null ? " 起" : ""}
        </span>
      </p>
      <dl className="mt-2 space-y-1 text-sm leading-relaxed text-[var(--text)]">
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--dim)]">
            {itemLabel} ×{qty}
            {estimate.exact
              ? "（你輸入的平台價格）"
              : `（單價行情估算 ${range(estimate.unitMin, estimate.unitMax)}）`}
          </dt>
          <dd className="shrink-0 font-bold">
            {range(estimate.subtotalMin, estimate.subtotalMax)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--dim)]">外送費（平台即時回傳）</dt>
          <dd className="shrink-0 font-bold">
            {estimate.deliveryFee != null
              ? `NT$${Math.round(estimate.deliveryFee)} 起`
              : "平台未回傳，未含"}
          </dd>
        </div>
        {estimate.packagingFee != null && (
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--dim)]">包材費（店家於平台標示）</dt>
            <dd className="shrink-0 font-bold">
              NT${Math.round(estimate.packagingFee)}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--dim)]">
            服務費
            {shop.serviceFeePercent != null && shop.serviceFeePercent > 0
              ? `（平台回傳 ${shop.serviceFeePercent}%）`
              : ""}
          </dt>
          <dd className="shrink-0 font-bold">
            {shop.serviceFeePercent == null
              ? "未知，未含"
              : shop.serviceFeePercent === 0
                ? "平台顯示無服務費"
                : range(
                    estimate.serviceFeeMin ?? 0,
                    estimate.serviceFeeMax ?? 0,
                  )}
          </dd>
        </div>
        {estimate.packagingFee == null && (
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--dim)]">包材費</dt>
            <dd className="shrink-0 font-bold">未知，未含</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--dim)]">折扣</dt>
          <dd className="shrink-0 font-bold">
            {shop.hasDiscount
              ? "平台顯示有優惠，金額未知未扣除"
              : "未知，未扣除"}
          </dd>
        </div>
        {estimate.minOrderAmount != null && (
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--dim)]">
              低消 NT${Math.round(estimate.minOrderAmount)}
            </dt>
            <dd
              className={`shrink-0 font-bold ${
                estimate.minOrderStatus === "met"
                  ? "text-[var(--accent-strong)]"
                  : "text-[var(--amber)]"
              }`}
            >
              {estimate.minOrderStatus === "met"
                ? "已達成"
                : estimate.minOrderStatus === "maybe"
                  ? `視實際價格，可能還差最多 NT$${estimate.shortByMax}`
                  : `未達成，還差 NT$${estimate.shortByMin}${estimate.shortByMax !== estimate.shortByMin ? `–${estimate.shortByMax}` : ""}`}
            </dd>
          </div>
        )}
      </dl>
      {!compact && shop.priceEstimate && !estimate.exact && (
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
          估算假設：{shop.priceEstimate.basis}
          甜度、冰塊、辣度假設不加價；大杯 +NT$10–20、大份 +NT$30–60、小份
          −NT$10–20。
        </p>
      )}
      <p className="mt-1 text-xs font-bold text-[var(--dim)]">
        最終金額以 foodpanda 結帳頁為準。
      </p>
    </div>
  );
}

/**
 * Thin-record recommendation basis: soft limits are learned from orders,
 * so while the record is still small the ranking comes from AI network
 * analysis over live nearby-shop data — stated out loud, never hidden.
 */
export function LearningAnalysisNotice({
  learningStatus,
  aiAnalysis,
}: {
  learningStatus?: {
    level: string;
    basis: string;
    note: string;
  } | null;
  aiAnalysis?: {
    summary: string;
    trendNote: string;
    basis: string;
  } | null;
}) {
  if (!learningStatus || learningStatus.level === "enough") return null;
  return (
    <section
      aria-label="推薦依據與學習狀態"
      className="space-y-1 rounded-[var(--radius)] bg-[var(--surface-2)] px-4 py-3 text-sm leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]"
    >
      <p className="font-bold">{learningStatus.note}</p>
      {aiAnalysis && (
        <>
          <p>
            <span className="font-bold">AI 網路分析：</span>
            {aiAnalysis.summary}
          </p>
          <p>{aiAnalysis.trendNote}</p>
          <p className="text-xs text-[var(--dim)]">
            分析依據：{aiAnalysis.basis}。店家價格未編造，預估總價為標示估算，最終以平台結帳為準；硬限制永遠優先排除。
          </p>
        </>
      )}
      {!aiAnalysis && (
        <p className="text-xs text-[var(--dim)]">
          目前紀錄：{learningStatus.basis}。
        </p>
      )}
    </section>
  );
}

/**
 * Compact recommendation card (user correction, 2026-12-17): conclusion
 * only — shop, item, total vs budget, one-line why, platform price
 * comparison, and a 確定 button that creates the order request right
 * here. Platform links are secondary source-viewing inside the
 * collapsed details, never the main order button.
 */
export function ShopCard({
  shop,
  onAdd,
  adding,
  onViewOrders,
  rank,
}: {
  shop: Shop;
  onAdd: (dish: Dish) => void;
  adding: boolean;
  onViewOrders?: () => void;
  rank?: number;
}) {
  const dish = shop.matchedDish;
  const [orderOpen, setOrderOpen] = useState(false);
  const [uberTotalText, setUberTotalText] = useState("");
  const isDrinkCard =
    shop.intent?.label === "飲料" ||
    dish?.category === "drink" ||
    /紅茶|綠茶|奶茶|咖啡|拿鐵|豆漿|果汁|烏龍/.test(
      shop.intent?.item ?? shop.priceEstimate?.itemName ?? "",
    );
  const itemName =
    shop.priceEstimate?.itemName ?? shop.intent?.item ?? dish?.name ?? "餐點";
  const d = shop.orderDefaults;
  const customText = isDrinkCard
    ? `${d.size}、${d.sweetness}、${d.ice}`
    : `${d.portion}份量、${d.spicy}`;
  const estimate = estimateTotal(shop, {
    qty: 1,
    isDrink: isDrinkCard,
    size: d.size,
    portion: d.portion,
    userUnitPrice: null,
  });
  const cap = shop.budgetCap ?? 200;
  const blocked = dish != null && dish.hardLimitHits.length > 0;

  const uberTotal = Number(uberTotalText);
  const uberCompare =
    uberTotalText.trim() !== "" && Number.isFinite(uberTotal) && uberTotal > 0 && estimate
      ? uberTotal < estimate.totalMin
        ? `Uber Eats NT$${Math.round(uberTotal)} 比 foodpanda 預估下限便宜至少 NT$${estimate.totalMin - Math.round(uberTotal)}${uberTotal > cap ? `，但超過預算 NT$${cap}` : `，且在預算 NT$${cap} 內`}。`
        : uberTotal > estimate.totalMax
          ? `foodpanda 預估 NT$${estimate.totalMin}–${estimate.totalMax}，比 Uber Eats NT$${Math.round(uberTotal)} 便宜至少 NT$${Math.round(uberTotal) - estimate.totalMax}，用 foodpanda 訂。`
          : `Uber Eats NT$${Math.round(uberTotal)} 落在 foodpanda 預估區間 NT$${estimate.totalMin}–${estimate.totalMax} 內，差距在估算誤差內；${uberTotal <= cap ? `兩邊都在預算 NT$${cap} 內` : `Uber 超過預算 NT$${cap}`}。`
      : null;

  return (
    <article className="overflow-hidden rounded-[var(--radius)] bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]">
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-base font-bold leading-snug text-[var(--text)]">
            {rank != null && (
              <span className="mr-1.5 rounded-full bg-[var(--accent)] px-2 py-0.5 align-middle text-xs font-black text-[var(--on-accent)]">
                第{rank}名{rank === 1 ? "（最推薦）" : ""}
              </span>
            )}
            {shop.name}
          </h3>
          <p className="flex shrink-0 items-center gap-1 text-sm font-black text-[var(--accent-strong)]">
            <MapPin size={14} />
            {formatKm(shop.distanceKm)}
          </p>
        </div>
        <p className="text-sm text-[var(--text)]">
          就訂 <span className="font-bold">{itemName}</span>（{customText}）
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {estimate && (
            <span className="font-black text-[var(--text)]">
              含外送費預估 {formatTotalRange(estimate)}
            </span>
          )}
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              shop.overBudget
                ? "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200"
                : "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200"
            }`}
          >
            {shop.overBudget ? (estimate && estimate.totalMin > cap ? `超過預算 NT$${cap}` : `可能超過預算 NT$${cap}`) : `預算 NT$${cap} 內`}
          </span>
          {shop.rating != null && (
            <span className="inline-flex items-center gap-1 text-xs text-[var(--dim)]">
              <Star size={12} className="text-[var(--amber)]" fill="currentColor" />
              {shop.rating.toFixed(1)}
              {shop.reviewNumber != null && `（${shop.reviewNumber}）`}
            </span>
          )}
          {shop.hasDiscount && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
              平台有優惠標示
            </span>
          )}
          <span className="text-xs text-[var(--dim)]">目前可外送</span>
        </p>
        {shop.reasons[0] && (
          <p className="text-xs leading-relaxed text-[var(--accent-strong)]">
            ✓ {shop.reasons[0]}
          </p>
        )}
        {shop.platformComparison && (
          <p className="text-xs leading-relaxed text-[var(--dim)]">
            比價：{shop.platformComparison.conclusion}
          </p>
        )}
        {shop.fallbackNote && (
          <p
            role="note"
            className="rounded-xl bg-amber-100 px-3 py-2 text-xs font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
          >
            {shop.fallbackNote}
          </p>
        )}
        {dish && <RestrictionNotice dish={dish} />}
        <div className="flex gap-2">
            <button
              type="button"
              disabled={blocked}
              aria-label={`確定，就訂這個：${shop.name}的${itemName}（先跳最後確認付款方式與品項）`}
              onClick={() => setOrderOpen(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              <ShoppingBag size={16} />
              {blocked ? "含硬限制，無法訂購" : "確定，就訂這個"}
            </button>
            <button
              type="button"
              onClick={() => setOrderOpen(true)}
              aria-label={`調整${shop.name}的客製與數量`}
              className="rounded-xl bg-[var(--surface-2)] px-3.5 py-3 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)]"
            >
              調整
            </button>
        </div>
        {!blocked && (
          <p className="text-xs leading-relaxed text-[var(--dim)]">
            按「確定」會先跳最後確認：確認付款方式以及要點的品項有要修改嗎（可改數量/客製、刪除或加點），確認無誤才建立訂餐請求，{ORDER_NOT_PLACED_NOTE}
          </p>
        )}
        {orderOpen && (
          <DirectOrderSheet
            shop={shop}
            onClose={() => setOrderOpen(false)}
            onViewOrders={onViewOrders}
          />
        )}

        <details className="text-xs text-[var(--dim)]">
          <summary className="cursor-pointer py-1 font-bold text-[var(--accent-strong)]">
            明細與平台比價
          </summary>
          <div className="space-y-2 pt-1 leading-relaxed">
            <p>
              {shop.cuisines.join(" · ") || "foodpanda 店家"}
              {shop.address ? `｜${shop.address}` : ""}｜查詢時間{" "}
              {formatFetchedAt(shop.fetchedAt)}
              {shop.minDeliveryTime != null &&
                `｜平台顯示至少約 ${Math.round(shop.minDeliveryTime)} 分鐘（平台統一最低值，非這家精確預估）`}
            </p>
            {estimate && (
              <EstimateBreakdown
                shop={shop}
                estimate={estimate}
                itemLabel={`${itemName}（${customText}）`}
                qty={1}
                compact
              />
            )}
            {shop.platformComparison && (
              <div className="rounded-xl bg-[var(--surface-2)] px-3 py-2">
                <p className="font-bold text-[var(--text)]">foodpanda vs Uber Eats</p>
                <p>
                  foodpanda：預估 NT${shop.platformComparison.foodpandaTotalMin}–
                  {shop.platformComparison.foodpandaTotalMax}
                  {shop.platformComparison.deliveryFee != null &&
                    `，外送費 NT$${Math.round(shop.platformComparison.deliveryFee)} 起`}
                  {shop.platformComparison.minOrderAmount != null &&
                    `，低消 NT$${Math.round(shop.platformComparison.minOrderAmount)}`}
                  {shop.platformComparison.serviceFeePercent != null &&
                    `，服務費 ${shop.platformComparison.serviceFeePercent}%`}
                  ，距離 {formatKm(shop.platformComparison.distanceKm)}。
                </p>
                <p>
                  Uber Eats：即時價格/外送費無法取得（無正式 API、需輸入地址），
                  系統不編造；結帳總價低於 NT${shop.platformComparison.uberCheaperBelow}{" "}
                  才比 foodpanda 便宜。預算 NT${cap} 同時套用兩平台。
                </p>
                <label
                  htmlFor={`uber-total-${shop.code}`}
                  className="mt-1.5 block font-bold text-[var(--text)]"
                >
                  輸入 Uber Eats 結帳總價，立刻比哪個便宜
                </label>
                <input
                  id={`uber-total-${shop.code}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={uberTotalText}
                  onChange={(e) => setUberTotalText(e.target.value)}
                  placeholder="例如 180"
                  aria-label="Uber Eats 結帳總價，輸入後比較哪個平台便宜"
                  className="mt-1 w-full rounded-lg bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
                />
                {uberCompare && (
                  <p className="mt-1 font-bold text-[var(--accent-strong)]">
                    {uberCompare}
                  </p>
                )}
              </div>
            )}
            {shop.reasons.length > 1 && (
              <ul className="space-y-0.5">
                {shop.reasons.slice(1).map((r) => (
                  <li key={r}>✓ {r}</li>
                ))}
              </ul>
            )}
            <p>實際菜單、價格與食材以店家頁為準；品項是否販售請在菜單確認。</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <a
                href={shop.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`查看${shop.name}的 foodpanda 菜單（次要來源）`}
                className="inline-flex items-center gap-1 font-bold text-[var(--accent-strong)]"
              >
                <ExternalLink size={12} /> 查看 foodpanda 菜單
              </a>
              <a
                href={
                  shop.uberEatsUrl ||
                  `https://www.ubereats.com/tw/search?q=${encodeURIComponent(itemName)}`
                }
                target="_blank"
                rel="noreferrer"
                aria-label={`在 Uber Eats 搜尋${itemName}比價（次要來源）`}
                className="inline-flex items-center gap-1 font-bold text-[var(--accent-strong)]"
              >
                <ExternalLink size={12} /> Uber Eats 比價入口
              </a>
              {dish && (
                <button
                  type="button"
                  onClick={() => onAdd(dish)}
                  disabled={adding || dish.hardLimitHits.length > 0}
                  aria-label={`將${dish.name}加入想吃清單`}
                  className="inline-flex items-center gap-1 font-bold text-[var(--dim)] disabled:opacity-50"
                >
                  <Plus size={12} /> 加入想吃清單
                </button>
              )}
            </div>
          </div>
        </details>
      </div>
    </article>
  );
}

const SWEETNESS_OPTIONS = ["無糖", "微糖", "半糖", "少糖", "全糖"];
const ICE_OPTIONS = ["去冰", "微冰", "少冰", "正常冰", "熱"];
const SIZE_OPTIONS = ["中杯", "大杯"];
const PORTION_OPTIONS_UI = ["小份", "一般", "大份"];
const SPICY_OPTIONS = ["不辣", "微辣", "小辣", "中辣", "大辣"];
export const PAYMENT_METHOD_OPTIONS = [
  "平台已綁定的付款方式",
  "信用卡（平台結帳時確認）",
  "行動支付（平台結帳時確認）",
  "貨到付款（平台有提供才可用）",
];

function OptionGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold text-[var(--text)]">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            aria-pressed={value === opt}
            aria-label={`${label} ${opt}`}
            onClick={() => onChange(opt)}
            className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
              value === opt
                ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Delivery location from THIS order's locate (user clarification,
 * 2026-12-18:「我是說根據我每次的定位」): opening the final
 * confirmation re-locates the device and shows the located address for
 * the user to confirm 門牌/樓層. There is no fixed delivery address to
 * pre-set; manual entry appears only when locating fails.
 */
export function useDeliveryLocation(enabled: boolean) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<
    "idle" | "locating" | "located" | "manual"
  >("idle");
  const [address, setAddress] = useState("");
  const [detail, setDetail] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    null,
  );
  const startedRef = useRef(false);

  const locate = () => {
    if (!navigator.geolocation) {
      setState("manual");
      return;
    }
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setCoords({ lat, lon });
        api
          .locateRegion({
            lat,
            lon,
            tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
          })
          .then((res) => {
            queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
            if (res.address) {
              setAddress(res.address);
              setState("located");
            } else {
              // Located, but no street address came back: keep the
              // coordinates and ask for the address manually.
              setState("manual");
            }
          })
          .catch(() => setState("manual"));
      },
      () => setState("manual"),
      { timeout: 10000, maximumAge: 0 },
    );
  };

  useEffect(() => {
    if (!enabled) {
      // Next order re-locates from scratch; never reuse the last
      // order's address as a fixed delivery address.
      startedRef.current = false;
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;
    setAddress("");
    setDetail("");
    setCoords(null);
    locate();
    // Locate once when the final confirmation opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return {
    state,
    address,
    setAddress,
    detail,
    setDetail,
    lat: coords?.lat ?? null,
    lon: coords?.lon ?? null,
    retry: locate,
    ready: state !== "locating" && address.trim() !== "",
    label: address.trim()
      ? `${address.trim()}${detail.trim() ? `（${detail.trim()}）` : ""}`
      : "",
  };
}
export type DeliveryLocation = ReturnType<typeof useDeliveryLocation>;

export function DeliveryLocationField({
  delivery,
  idPrefix,
}: {
  delivery: DeliveryLocation;
  idPrefix: string;
}) {
  return (
    <fieldset className="space-y-2 rounded-2xl bg-[var(--surface-2)] px-4 py-3">
      <legend className="px-1 text-sm font-bold text-[var(--text)]">
        外送位置（依你當次定位）
      </legend>
      <p className="text-xs leading-relaxed text-[var(--dim)]">
        外送依你每次的定位，不用先設定固定地址。
        {delivery.state === "locating"
          ? "正在定位你現在的位置…"
          : delivery.state === "located"
            ? "這是剛定位到的地址，請確認門牌，並補上樓層/房號（定位看不出來）。"
            : delivery.state === "manual"
              ? "定位沒有成功（可能未授權），這時才需要手動輸入外送位置。"
              : ""}
      </p>
      <div>
        <label
          htmlFor={`${idPrefix}-delivery-address`}
          className="mb-1.5 block text-sm font-bold text-[var(--text)]"
        >
          {delivery.state === "manual" ? "外送位置（手動輸入）" : "定位到的地址"}
        </label>
        <input
          id={`${idPrefix}-delivery-address`}
          value={delivery.address}
          onChange={(e) => delivery.setAddress(e.target.value)}
          placeholder={
            delivery.state === "locating"
              ? "定位中…"
              : "例如：○○市○○區○○路○○號"
          }
          disabled={delivery.state === "locating"}
          {...FIELDS.createDirectOrder.deliveryAddress}
          className="w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
        />
      </div>
      <div>
        <label
          htmlFor={`${idPrefix}-delivery-detail`}
          className="mb-1.5 block text-sm font-bold text-[var(--text)]"
        >
          門牌/樓層/房號（請確認）
        </label>
        <input
          id={`${idPrefix}-delivery-detail`}
          value={delivery.detail}
          onChange={(e) => delivery.setDetail(e.target.value)}
          placeholder="例如：3樓、302室（沒有就留空）"
          {...FIELDS.createDirectOrder.deliveryDetail}
          className="w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
        />
      </div>
      <button
        type="button"
        onClick={delivery.retry}
        disabled={delivery.state === "locating"}
        aria-label="重新定位外送位置"
        className="inline-flex items-center gap-1 text-sm font-bold text-[var(--accent-strong)] disabled:opacity-50"
      >
        <LocateFixed size={14} />
        {delivery.state === "locating" ? "定位中…" : "重新定位"}
      </button>
    </fieldset>
  );
}

/**
 * Final-confirmation sheet (user decision, 2026-12-18:「最後要確認付款
 * 方式以及要點的品項有要修改嗎」): items/customization/qty/shop/
 * estimated total/payment method are listed, qty/customization are
 * editable, items can be deleted or added, and only an explicit
 * 確認無誤 with a chosen payment method creates the order request.
 * Unset payment method is stated and guided; never charged directly.
 */
export function DirectOrderSheet({
  shop,
  onClose,
  onViewOrders,
}: {
  shop: Shop;
  onClose: () => void;
  onViewOrders?: () => void;
}) {
  const queryClient = useQueryClient();
  const dish = shop.matchedDish;
  const isDrink =
    shop.intent?.label === "飲料" ||
    dish?.category === "drink" ||
    /紅茶|綠茶|奶茶|咖啡|拿鐵|豆漿|果汁|烏龍/.test(
      shop.intent?.item ?? shop.priceEstimate?.itemName ?? "",
    );
  const [itemName, setItemName] = useState(
    shop.intent?.item && shop.intent.item !== "飲料"
      ? shop.intent.item
      : (dish?.name ?? shop.cuisines[0] ?? ""),
  );
  const [sweetness, setSweetness] = useState(shop.orderDefaults.sweetness);
  const [ice, setIce] = useState(shop.orderDefaults.ice);
  const [size, setSize] = useState(shop.orderDefaults.size);
  const [portion, setPortion] = useState(shop.orderDefaults.portion);
  const [spicy, setSpicy] = useState(shop.orderDefaults.spicy);
  const [qty, setQty] = useState(1);
  const [userPriceText, setUserPriceText] = useState("");
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [overAck, setOverAck] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>(
    shop.orderDefaults.paymentMethod ?? "",
  );
  const [finalAck, setFinalAck] = useState(false);
  const [mainRemoved, setMainRemoved] = useState(false);
  const [extraItems, setExtraItems] = useState<
    Array<{ name: string; qty: number }>
  >([]);
  const [extraName, setExtraName] = useState("");
  const [extraQty, setExtraQty] = useState(1);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{
    code: string;
    shopUrl: string;
    summary: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  // Re-locate on open: this order's delivery location comes from the
  // device's position right now, confirmed below （門牌/樓層）.
  const delivery = useDeliveryLocation(true);

  const needsAck =
    dish != null &&
    (dish.allergenWarning.length > 0 || dish.hardLimitUnknown.length > 0);
  const blocked = dish != null && dish.hardLimitHits.length > 0;

  // Automatic total estimate, recalculated live as qty / size / portion
  // / sweetness / ice change, or when the user enters the real platform
  // price they see on foodpanda.
  const parsedUserPrice = Number(userPriceText);
  const userUnitPrice =
    userPriceText.trim() !== "" &&
    Number.isFinite(parsedUserPrice) &&
    parsedUserPrice > 0
      ? Math.round(parsedUserPrice)
      : null;
  const estimate = estimateTotal(shop, {
    qty,
    isDrink,
    size,
    portion,
    userUnitPrice,
  });

  const confirm = useMutation({
    mutationFn: () => {
      const promoted = mainRemoved ? extraItems[0] : undefined;
      return api.createDirectOrder({
        shopCode: shop.code,
        shopName: shop.name,
        shopUrl: shop.url,
        itemName: promoted ? promoted.name : itemName.trim(),
        dishId: promoted ? null : (dish?.id ?? null),
        categoryLabel: shop.intent?.label ?? dish?.cuisine ?? "餐點",
        sweetness: promoted ? null : isDrink ? sweetness : null,
        ice: promoted ? null : isDrink ? ice : null,
        size: promoted ? null : isDrink ? size : null,
        portion: promoted ? null : isDrink ? null : portion,
        spicy: promoted ? null : isDrink ? null : spicy,
        qty: promoted ? promoted.qty : qty,
        note: note.trim(),
        estimatedTotalMin: promoted ? null : (estimate?.totalMin ?? null),
        estimatedTotalMax: promoted ? null : (estimate?.totalMax ?? null),
        hour: new Date().getHours(),
        minute: new Date().getMinutes(),
        confirmed: true,
        allergenConfirmed: ack,
        hardLimitConfirmed: ack,
        overBudgetConfirmed: overAck,
        finalConfirmed: finalAck,
        paymentMethod: paymentMethod || null,
        deliveryAddress: delivery.address.trim() || null,
        deliveryDetail: delivery.detail.trim(),
        deliveryLat: delivery.lat,
        deliveryLon: delivery.lon,
        extraItems: promoted ? extraItems.slice(1) : extraItems,
      });
    },
    onSuccess: (res) => {
      setDone({
        code: res.order.code,
        shopUrl: res.shopUrl,
        summary: res.summary,
      });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "不好意思，建立訂餐請求失敗，請再試一次，謝謝"),
  });

  const customText = isDrink
    ? `${size}、${sweetness}、${ice}`
    : `${portion}份量、${spicy}`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      role="dialog"
      aria-label={`最後確認付款方式與品項：${shop.name}`}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 pb-safe shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className="text-base font-black text-[var(--text)]">
              {done ? "訂餐請求已建立" : "最後確認：付款方式與品項有要修改嗎？"}
            </p>
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              {shop.name}（距離你約 {formatKm(shop.distanceKm)}
              {shop.rating != null ? `，評分 ${shop.rating.toFixed(1)}` : ""}
              ，目前可外送）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉確定訂購"
            className="rounded-full p-2 text-[var(--dim)]"
          >
            <X size={18} />
          </button>
        </div>

        {shop.fallbackNote && !done && (
          <p
            role="note"
            className="mb-3 rounded-xl bg-amber-100 px-3 py-2 text-xs font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
          >
            {shop.fallbackNote}
          </p>
        )}

        {done ? (
          <div className="space-y-3">
            <p className="flex items-start gap-2 rounded-2xl bg-[var(--surface-2)] px-4 py-3 text-sm leading-relaxed text-[var(--text)]">
              <Check size={18} className="mt-0.5 shrink-0 text-[var(--accent-strong)]" />
              <span>
                {done.summary}
                <span className="block text-xs text-[var(--dim)]">
                  請求編號 {done.code}。{ORDER_NOT_PLACED_NOTE}
                  狀態在訂單追蹤更新，卡住會明說卡在哪一步。
                </span>
              </span>
            </p>
            {onViewOrders ? (
              <button
                type="button"
                onClick={onViewOrders}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)]"
              >
                查看訂單追蹤
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)]"
              >
                好
              </button>
            )}
            <a
              href={done.shopUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`查看${shop.name}的 foodpanda 菜單（次要來源）`}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--dim)]"
            >
              <ExternalLink size={12} /> 查看平台菜單（次要來源）
            </a>
            {error && (
              <p role="alert" className="text-sm text-[var(--coral)]">
                {error}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--dim)]">
              請確認要點的品項有要修改嗎（可改數量/客製、刪除或加點），並確認付款方式；確認無誤才建立訂餐請求，不會直接扣款。
            </p>
            {!mainRemoved ? (
              <>
            <div>
              <label
                htmlFor="direct-item"
                className="mb-1.5 block text-sm font-bold text-[var(--text)]"
              >
                品項（已幫你選好，可修改）
              </label>
              <input
                id="direct-item"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                {...FIELDS.createDirectOrder.itemName}
                className="w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
              />
            </div>
            <p className="-mt-2 text-xs text-[var(--dim)]">
              客製預選：{customText}（{shop.orderDefaults.source}）
            </p>
            {isDrink ? (
              <>
                <OptionGroup label="甜度" options={SWEETNESS_OPTIONS} value={sweetness} onChange={setSweetness} />
                <OptionGroup label="冰塊" options={ICE_OPTIONS} value={ice} onChange={setIce} />
                <OptionGroup label="杯型" options={SIZE_OPTIONS} value={size} onChange={setSize} />
              </>
            ) : (
              <>
                <OptionGroup label="份量" options={PORTION_OPTIONS_UI} value={portion} onChange={setPortion} />
                <OptionGroup label="辣度" options={SPICY_OPTIONS} value={spicy} onChange={setSpicy} />
              </>
            )}
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-[var(--text)]">數量</span>
              <button
                type="button"
                aria-label="減少數量"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-2)] ring-1 ring-[var(--border)]"
              >
                <Minus size={14} />
              </button>
              <span className="w-6 text-center font-bold">{qty}</span>
              <button
                type="button"
                aria-label="增加數量"
                onClick={() => setQty((q) => Math.min(20, q + 1))}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-2)] ring-1 ring-[var(--border)]"
              >
                <Plus size={14} />
              </button>
              <button
                type="button"
                aria-label={`刪除品項 ${itemName}`}
                onClick={() => setMainRemoved(true)}
                className="ml-auto rounded-lg px-2.5 py-2 text-sm font-bold text-[var(--coral)] ring-1 ring-[var(--border)]"
              >
                刪除此品項
              </button>
            </div>
              </>
            ) : (
              <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm text-[var(--text)]">
                已刪除「{itemName}」。
                <button
                  type="button"
                  onClick={() => setMainRemoved(false)}
                  className="ml-2 font-bold text-[var(--accent-strong)] underline underline-offset-2"
                >
                  復原
                </button>
                {extraItems.length === 0 && "請加點品項，或取消這次訂購。"}
              </p>
            )}
            <div className="space-y-2">
              <p className="text-sm font-bold text-[var(--text)]">
                加點品項（可選，價格未知、預估總價未含）
              </p>
              {extraItems.map((extra, idx) => (
                <div key={`${extra.name}-${idx}`} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text)]">
                    {extra.name} ×{extra.qty}
                  </span>
                  <button
                    type="button"
                    aria-label={`減少加點 ${extra.name} 數量`}
                    onClick={() =>
                      setExtraItems((list) =>
                        list
                          .map((x, i) =>
                            i === idx ? { ...x, qty: x.qty - 1 } : x,
                          )
                          .filter((x) => x.qty > 0),
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] ring-1 ring-[var(--border)]"
                  >
                    <Minus size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`增加加點 ${extra.name} 數量`}
                    onClick={() =>
                      setExtraItems((list) =>
                        list.map((x, i) =>
                          i === idx
                            ? { ...x, qty: Math.min(20, x.qty + 1) }
                            : x,
                        ),
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] ring-1 ring-[var(--border)]"
                  >
                    <Plus size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`刪除加點 ${extra.name}`}
                    onClick={() =>
                      setExtraItems((list) => list.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg px-2 py-1.5 text-sm font-bold text-[var(--coral)] ring-1 ring-[var(--border)]"
                  >
                    刪除
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <label className="sr-only" htmlFor="direct-extra-name">
                  加點品項名稱
                </label>
                <input
                  id="direct-extra-name"
                  value={extraName}
                  onChange={(e) => setExtraName(e.target.value)}
                  placeholder="例如：薯條"
                  maxLength={40}
                  className="min-w-0 flex-1 rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
                />
                <label className="sr-only" htmlFor="direct-extra-qty">
                  加點數量
                </label>
                <input
                  id="direct-extra-qty"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={extraQty}
                  onChange={(e) =>
                    setExtraQty(
                      Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                    )
                  }
                  className="w-16 rounded-xl bg-[var(--surface)] px-2 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
                />
                <button
                  type="button"
                  disabled={!extraName.trim() || extraItems.length >= 10}
                  onClick={() => {
                    setExtraItems((list) => [
                      ...list,
                      { name: extraName.trim(), qty: extraQty },
                    ]);
                    setExtraName("");
                    setExtraQty(1);
                  }}
                  className="shrink-0 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                >
                  加點
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="direct-note"
                className="mb-1.5 block text-sm font-bold text-[var(--text)]"
              >
                備註（可留空）
              </label>
              <input
                id="direct-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isDrink ? "例如：不要吸管" : "例如：不要香菜"}
                {...FIELDS.createDirectOrder.note}
                className="w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
              />
            </div>

            <dl className="space-y-1.5 rounded-2xl bg-[var(--surface-2)] px-4 py-3 text-sm leading-relaxed text-[var(--text)]">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--dim)]">店家</dt>
                <dd className="text-right font-bold">{shop.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--dim)]">品項</dt>
                <dd className="text-right font-bold">
                  {mainRemoved
                    ? extraItems.length > 0
                      ? extraItems.map((x) => `${x.name} ×${x.qty}`).join("、")
                      : "（尚無品項）"
                    : `${itemName || "（請輸入品項）"}（${customText}）×${qty}${extraItems.length ? `、${extraItems.map((x) => `${x.name} ×${x.qty}`).join("、")}` : ""}`}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--dim)]">付款方式</dt>
                <dd className="text-right font-bold">
                  {paymentMethod || "尚未設定（請在下方選擇）"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--dim)]">外送位置</dt>
                <dd className="text-right font-bold">
                  {delivery.state === "locating"
                    ? "定位中…"
                    : delivery.label || "尚未確認（見下方）"}
                </dd>
              </div>
              {shop.minDeliveryTime != null && (
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--dim)]">外送時間</dt>
                  <dd className="text-right">
                    平台顯示至少約 {Math.round(shop.minDeliveryTime)}{" "}
                    分鐘（平台統一最低值，非這家店的精確預估；含備餐與外送員媒合）
                  </dd>
                </div>
              )}
            </dl>

            {estimate && !mainRemoved && (
              <EstimateBreakdown
                shop={shop}
                estimate={estimate}
                itemLabel={`${itemName || shop.priceEstimate?.itemName || "品項"}（${customText}）`}
                qty={qty}
              />
            )}
            {extraItems.length > 0 && (
              <p className="text-xs leading-relaxed text-[var(--dim)]">
                加點品項（{extraItems.map((x) => `${x.name} ×${x.qty}`).join("、")}）價格未知，預估總價未含加點，最終以平台結帳為準。
              </p>
            )}
            <div>
              <label
                htmlFor="direct-platform-price"
                className="mb-1.5 block text-sm font-bold text-[var(--text)]"
              >
                平台實際單價（可選，輸入後重算總價）
              </label>
              <div className="flex gap-2">
                <input
                  id="direct-platform-price"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100000}
                  value={userPriceText}
                  onChange={(e) => setUserPriceText(e.target.value)}
                  placeholder={
                    shop.priceEstimate
                      ? `例如 ${Math.round((shop.priceEstimate.unitMin + shop.priceEstimate.unitMax) / 2)}`
                      : "例如 55"
                  }
                  aria-label="foodpanda 實際單價，輸入後重算預估總價"
                  className="min-w-0 flex-1 rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
                />
                {userPriceText.trim() !== "" && (
                  <button
                    type="button"
                    onClick={() => setUserPriceText("")}
                    className="shrink-0 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)]"
                  >
                    清除，改用估算
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                數量、杯型、份量改變時預估總價會即時重算；甜度、冰塊、辣度假設不加價。
              </p>
            </div>
            <DeliveryLocationField delivery={delivery} idPrefix="direct" />
            <fieldset>
              <legend className="mb-2 text-sm font-bold text-[var(--text)]">
                付款方式（請確認）
              </legend>
              {!paymentMethod && (
                <p
                  role="alert"
                  className="mb-2 rounded-xl bg-amber-100 px-3 py-2.5 text-sm font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
                >
                  付款方式尚未設定，我不會直接扣款。請先選一個付款方式；也可以到「偏好」頁設定預設付款方式，之後最後確認會自動帶入。
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={paymentMethod === opt}
                    aria-label={`付款方式 ${opt}`}
                    onClick={() => setPaymentMethod(opt)}
                    className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                      paymentMethod === opt
                        ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                        : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                只記錄付款方式名稱，不收集卡號、不直接扣款；實際付款在平台結帳時需你授權。
              </p>
            </fieldset>
            <p className="rounded-xl bg-amber-100 px-3 py-2.5 text-xs font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
              先說清楚：確認無誤後只是建立訂餐請求並進入追蹤，
              {ORDER_NOT_PLACED_NOTE}
              預估總價最終以平台結帳頁為準，謝謝你。
            </p>
            {estimate && estimate.totalMax > (shop.budgetCap ?? 200) && (
              <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-red-100 px-3 py-2.5 text-sm font-medium leading-relaxed text-red-900 dark:bg-red-900/40 dark:text-red-100">
                <input
                  type="checkbox"
                  aria-label="同意超過一餐預算仍要訂購"
                  checked={overAck}
                  onChange={(e) => setOverAck(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0"
                />
                含外送費預估 NT${estimate.totalMin}–{estimate.totalMax}，超過你一餐預算
                NT${shop.budgetCap ?? 200}，可能超過預算。我同意可能超過預算，仍要訂。
              </label>
            )}
            {dish && <RestrictionNotice dish={dish} />}
            {needsAck && !blocked && (
              <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-amber-100 px-3 py-2.5 text-sm font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                <input
                  type="checkbox"
                  aria-label="確認了解食材或過敏原資料不明"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0"
                />
                我了解這個品項食材或過敏原資料不明，確認仍要訂。
              </label>
            )}
            <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm font-medium leading-relaxed text-[var(--text)]">
              <input
                type="checkbox"
                aria-label="我確認品項、付款方式與外送位置無誤"
                checked={finalAck}
                onChange={(e) => setFinalAck(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
              />
              我確認品項（數量/客製/加點）、付款方式與外送位置（依當次定位，門牌/樓層已確認）無誤，建立訂餐請求。
            </label>
            {error && (
              <p role="alert" className="text-sm text-[var(--coral)]">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={
                confirm.isPending ||
                blocked ||
                !finalAck ||
                !paymentMethod ||
                !delivery.ready ||
                (mainRemoved
                  ? extraItems.length === 0
                  : !itemName.trim()) ||
                (needsAck && !ack) ||
                (!mainRemoved &&
                  estimate != null &&
                  estimate.totalMax > (shop.budgetCap ?? 200) &&
                  !overAck)
              }
              onClick={() => {
                setError("");
                confirm.mutate();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              <ShoppingBag size={16} />
              {blocked
                ? "含硬限制，無法訂購"
                : confirm.isPending
                  ? "建立中…"
                  : "確認無誤，建立訂餐請求"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Honest shop-data state: source + query time when live, or a clear
 * "cannot fetch" message with the official nearby-shops entrance and a
 * retry. Never replaced with virtual shops or estimated distances.
 */
export function ShopDataNotice({
  shopData,
  onRefresh,
  refreshing = false,
}: {
  shopData: ShopData;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  if (shopData.status === "ok") {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed text-[var(--dim)]">
        <span>
          {shopData.source}，依你位置距離排序
          {shopData.fetchedAt &&
            `，查詢時間 ${formatFetchedAt(shopData.fetchedAt)}`}
          {shopData.nearbyCount != null &&
            `，周邊共 ${shopData.nearbyCount} 家`}
          {shopData.stale ? "（更新失敗，顯示上次查詢結果）" : ""}
        </span>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="重新查詢附近 foodpanda 店家"
            className="inline-flex items-center gap-0.5 font-bold text-[var(--accent-strong)] disabled:opacity-50"
          >
            <RefreshCw size={12} /> {refreshing ? "查詢中…" : "重新查詢"}
          </button>
        )}
      </p>
    );
  }
  return (
    <div
      role="alert"
      className="space-y-2 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]"
    >
      <p className="flex items-start gap-1.5 text-sm font-bold leading-relaxed text-[var(--text)]">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--amber)]" />
        {shopData.status === "no_location"
          ? "還沒有你的位置，無法查附近店家"
          : "目前無法取得 foodpanda 即時店家"}
      </p>
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        {shopData.error ??
          "我不會用虛擬店家或估算距離填充，也不會先隨便猜餐點再叫你去找有沒有開。"}
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={shopData.officialNearbyUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="開啟 foodpanda 官方附近店家頁"
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-sm font-bold text-[var(--on-accent)]"
        >
          <ExternalLink size={14} /> foodpanda 官方附近店家
        </a>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="重新查詢附近 foodpanda 店家"
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface-2)] px-3.5 py-2 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            <RefreshCw size={14} /> {refreshing ? "查詢中…" : "重新查詢"}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Post-meal satisfaction: asked once an order is delivered. Feedback
 * transparently adjusts soft preferences; a suggested new hard limit is
 * only added after the user explicitly confirms it here.
 */

/**
 * First-screen execution card: one order request, its execution id,
 * current status and next step (or exactly where it is blocked).
 * Delivered orders announce 「餐點到了」; the satisfaction card below
 * then asks 好吃嗎. Buttons let the user report delivery or cancel a
 * not-yet-submitted request — status is never faked.
 */
export function OrderStatusCard({
  order,
  navigate,
}: {
  order: Order;
  navigate?: (v: View) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const update = useMutation({
    mutationFn: (status: Order["status"]) =>
      api.updateIntentStatus({ id: order.id, status }),
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "狀態更新失敗，請再試一次"),
  });
  const confirmPickup = useMutation({
    mutationFn: () => api.confirmPickup({ id: order.id }),
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "取餐確認失敗，請再試一次"),
  });
  const delivered = order.status === "delivered";
  const pickupPending =
    delivered && !order.pickupConfirmedAt && !order.satisfaction;
  const currentIdx = ORDER_STATUS_FLOW.indexOf(order.status);
  return (
    <section
      aria-label={`訂餐請求 ${order.code} 執行狀態`}
      className={`space-y-2 rounded-2xl bg-[var(--surface)] px-4 py-3 ring-1 ${delivered ? "ring-[var(--accent)]" : "ring-[var(--border)]"}`}
    >
      <p className="text-sm font-black text-[var(--text)]">
        {pickupPending
          ? `餐點到了，請記得拿餐點，謝謝你。${order.deliveredMinutesAgo != null && order.deliveredMinutesAgo >= 1 ? `（已送達約 ${order.deliveredMinutesAgo} 分鐘，還沒確認取餐）` : ""}`
          : delivered
            ? "餐點到了，已確認取餐，請趁熱吃，謝謝你。"
            : `訂餐${STATUS_LABELS[order.status]}，謝謝你稍等。`}
      </p>
      <p className="text-xs text-[var(--dim)]">
        訂單狀態會持續更新，狀態一變就通知你；送達後未確認取餐前會再提醒，避免忘記拿餐點。
      </p>
      <ul className="space-y-0.5 text-sm leading-relaxed text-[var(--text)]">
        <li>
          - 執行編號：{order.code}
          <span className="text-[var(--dim)]">（只執行一次，重複按不會重複訂）</span>
        </li>
        <li>
          - 餐點：{order.shopName ? `${order.shopName}｜` : ""}
          {order.items.map((i) => `${i.name} ×${i.qty}`).join("、")}
          {order.customization &&
          !order.items.some((i) => i.name.includes(order.customization))
            ? `（${order.customization}）`
            : ""}
        </li>
        {order.estimatedTotalMin != null && (
          <li>
            - 含外送費預估：NT${order.estimatedTotalMin}
            {order.estimatedTotalMax != null &&
            order.estimatedTotalMax !== order.estimatedTotalMin
              ? `–${order.estimatedTotalMax}`
              : ""}
            <span className="text-[var(--dim)]">（最終以平台結帳為準）</span>
          </li>
        )}
        {order.platformOrderCode && (
          <li>- 平台訂單編號：{order.platformOrderCode}</li>
        )}
        {order.paymentMethod && <li>- 付款方式：{order.paymentMethod}</li>}
        {order.deliveryAddress && (
          <li>
            - 外送位置（依當次定位）：{order.deliveryAddress}
            {order.deliveryDetail ? `（${order.deliveryDetail}）` : ""}
          </li>
        )}
        <li>- 目前狀態：{STATUS_LABELS[order.status]}
          {order.statusUpdatedAt && (
            <span className="text-[var(--dim)]">
              （{formatDateTime(order.statusUpdatedAt)} 更新）
            </span>
          )}
        </li>
        <li className={order.executionNote ? "font-bold text-[var(--amber)]" : "text-[var(--dim)]"}>
          - {order.nextStep}
        </li>
        {(order.status === "confirmed" || order.status === "to_platform") && (
          <li className="font-bold text-[var(--amber)]">
            - 還沒真的下單、未扣款（正式 API/付款未核准，待 Muse
            瀏覽器執行；需平台登入、依當次定位的外送位置、確認總價與付款授權）
          </li>
        )}
        {pickupPending && (
          <li className="font-bold text-[var(--amber)]">
            - 請確認取餐：拿到後按「我拿到餐點了」，我就不會再提醒；未確認前會適時再提醒，避免忘記拿。
          </li>
        )}
        {delivered && order.satisfactionPending && (
          <li>- 吃完請告訴我好吃嗎？我會依回饋修正偏好。</li>
        )}
      </ul>
      <ol className="flex flex-wrap items-center gap-1" aria-label="訂單追蹤進度">
        {ORDER_STATUS_FLOW.map((st, idx) => (
          <li key={st} className="flex items-center gap-1">
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                idx <= currentIdx
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface-2)] text-[var(--dim)]"
              }`}
            >
              {STATUS_LABELS[st]}
            </span>
            {idx < ORDER_STATUS_FLOW.length - 1 && (
              <span aria-hidden="true" className="text-[var(--dim)]">→</span>
            )}
          </li>
        ))}
      </ol>
      {error && (
        <p role="alert" className="text-sm text-[var(--coral)]">{error}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {(order.status === "submitted" ||
          order.status === "preparing" ||
          order.status === "delivering" ||
          pickupPending) && (
          <button
            type="button"
            disabled={confirmPickup.isPending}
            onClick={() => confirmPickup.mutate()}
            className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            我拿到餐點了
          </button>
        )}
        {(order.status === "confirmed" || order.status === "to_platform") && (
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => update.mutate("cancelled")}
            className="rounded-full bg-[var(--surface-2)] px-3.5 py-1.5 text-sm font-bold text-[var(--coral)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            取消這筆請求
          </button>
        )}
        {navigate && (
          <button
            type="button"
            onClick={() => navigate("orders")}
            className="rounded-full bg-[var(--surface-2)] px-3.5 py-1.5 text-sm font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
          >
            看訂單追蹤
          </button>
        )}
      </div>
    </section>
  );
}

export function SatisfactionCard({ order }: { order: Order }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(0);
  const [label, setLabel] = useState<"好吃" | "普通" | "不喜歡" | null>(null);
  const [portion, setPortion] = useState<"剛好" | "太多" | "太少" | null>(null);
  const [price, setPrice] = useState<"划算" | "合理" | "太貴" | null>(null);
  const [reorder, setReorder] = useState<"會" | "看情況" | "不會" | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    note: string;
    suggestedHardLimit: string | null;
  } | null>(null);
  const [hardNote, setHardNote] = useState("");

  const submit = useMutation({
    mutationFn: () =>
      api.submitSatisfaction({
        orderId: order.id,
        rating,
        label,
        portion,
        price,
        reorder,
        reason: reason.trim(),
      }),
    onSuccess: (res) => {
      setResult({ note: res.note, suggestedHardLimit: res.suggestedHardLimit });
      setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "滿意度送出失敗，請再試一次"),
  });
  const addHard = useMutation({
    mutationFn: (term: string) =>
      api.addHardLimit({ term, confirmed: true }),
    onSuccess: (res) => {
      setHardNote(res.note);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "加入硬限制失敗"),
  });

  if (result) {
    return (
      <div className="space-y-2 rounded-2xl bg-[var(--surface-2)] px-4 py-3 text-sm leading-relaxed text-[var(--text)]">
        <p>{result.note}</p>
        {result.suggestedHardLimit && !hardNote && (
          <div className="space-y-2">
            <p>
              你提到「{result.suggestedHardLimit}」。要把它加入硬限制（之後絕對排除、永不推薦）嗎？不確認就不會加入。
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={addHard.isPending}
                onClick={() => addHard.mutate(result.suggestedHardLimit!)}
                className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                確認加入硬限制
              </button>
              <button
                type="button"
                onClick={() => setHardNote("好，先不加入硬限制。")}
                className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]"
              >
                先不要
              </button>
            </div>
          </div>
        )}
        {hardNote && <p className="font-medium">{hardNote}</p>}
        {error && (
          <p role="alert" className="text-[var(--coral)]">
            {error}
          </p>
        )}
      </div>
    );
  }

  const chip = <T extends string>(
    group: string,
    options: T[],
    value: T | null,
    set: (v: T) => void,
  ) => (
    <fieldset>
      <legend className="mb-1 text-xs font-bold text-[var(--dim)]">{group}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            aria-pressed={value === opt}
            aria-label={`${group} ${opt}`}
            onClick={() => set(opt)}
            className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
              value === opt
                ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="space-y-3 rounded-2xl bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--accent)]">
      <p className="text-sm font-bold text-[var(--text)]">
        吃完了嗎？好吃嗎？請告訴我滿意度，謝謝你。
        {order.shopName ? `（${order.shopName}）` : ""}
      </p>
      <p className="text-xs leading-relaxed text-[var(--dim)]">
        {order.items.map((i) => i.name).join("、")}。你的回饋會真的改變下一次推薦：例如說「太甜超難喝」，下次飲料會改無糖、換一間，並明說原因。學到的偏好可在偏好頁修改刪除；硬限制不會被放寬，新增硬限制一定先問你。
      </p>
      <div className="flex items-center gap-1" role="group" aria-label="滿意度評分">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`滿意度 ${n} 星`}
            aria-pressed={rating === n}
            onClick={() => setRating(n)}
            className="rounded-full p-1.5"
          >
            <Star
              size={24}
              className={n <= rating ? "text-[var(--amber)]" : "text-[var(--border)]"}
              fill={n <= rating ? "currentColor" : "none"}
            />
          </button>
        ))}
        {rating > 0 && (
          <span className="ml-1 text-sm font-bold text-[var(--text)]">{rating} 星</span>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {chip("好吃程度", ["好吃", "普通", "不喜歡"], label, setLabel)}
        {chip("份量", ["剛好", "太多", "太少"], portion, setPortion)}
        {chip("價格", ["划算", "合理", "太貴"], price, setPrice)}
        {chip("會不會再點", ["會", "看情況", "不會"], reorder, setReorder)}
      </div>
      <div>
        <p className="mb-1 text-xs font-bold text-[var(--dim)]">
          快速原因（點了會填入下方，可再修改）
        </p>
        <div className="flex flex-wrap gap-1.5">
          {["太甜超難喝", "太甜", "不夠甜", "太辣", "太鹹", "太油", "很好吃"].map(
            (quick) => (
              <button
                key={quick}
                type="button"
                aria-label={`滿意度原因 ${quick}`}
                aria-pressed={reason === quick}
                onClick={() => {
                  setReason(quick);
                  if (quick === "太甜超難喝") {
                    setLabel("不喜歡");
                    setReorder("不會");
                    if (rating === 0) setRating(1);
                  } else if (quick === "很好吃") {
                    setLabel("好吃");
                    setReorder("會");
                    if (rating === 0) setRating(5);
                  }
                }}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                  reason === quick
                    ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
                }`}
              >
                {quick}
              </button>
            ),
          )}
        </div>
      </div>
      <div>
        <label htmlFor={`sat-reason-${order.id}`} className="mb-1 block text-xs font-bold text-[var(--dim)]">
          原因（選填，例如：太甜超難喝、太辣、有香菜）
        </label>
        <input
          id={`sat-reason-${order.id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="例如：太甜超難喝（下次改無糖、換一間）"
          {...FIELDS.submitSatisfaction.reason}
          className="w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-[var(--coral)]">
          {error}
        </p>
      )}
      {rating === 0 && (
        <p className="text-xs text-[var(--dim)]">先點星星評分，再送出。</p>
      )}
      <button
        type="button"
        disabled={rating === 0 || submit.isPending}
        onClick={() => submit.mutate()}
        className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
      >
        {submit.isPending ? "送出中…" : "送出滿意度，修正我的偏好"}
      </button>
    </div>
  );
}
