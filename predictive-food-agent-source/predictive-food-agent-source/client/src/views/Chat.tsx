import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Bot,
Cloud,
CloudFog,
CloudLightning,
CloudRain,
CloudSnow,
MapPin,
Plus,
RefreshCw,
Send,
Sun,
Trash2,
User,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";
import { api } from "../api";
import {
PlatformLinks,
RealDataBadge,
RegionPicker,
RestrictionNotice,
LearningAnalysisNotice,
OrderStatusCard,
SatisfactionCard,
ShopCard,
ShopDataNotice,
} from "../components";
import {
DISH_IMAGES,
formatClock,
formatKm,
formatDate,
useNow,
type Bootstrap,
type Dish,
type View,
} from "../lib";

const FIELDS = actionFields<typeof Actions>();

// First open of this session refreshes weather immediately (bypassing the
// server cache) so rain that just started triggers the proactive ask right
// away instead of waiting for the cache to expire.
let weatherForcedThisSession = false;
let proactiveWeatherForcedThisSession = false;

const STARTERS = [
  "我想吃麥當勞",
  "我想要有薯條和雞塊的套餐，怎麼點便宜？最近有哪些優惠",
  "我想喝紅茶",
  "附近有什麼好吃的？距離近一點",
  "我不知道要吃什麼，幫我推薦",
  "想吃辣的，預算 200 元",
  "今天想吃清淡健康一點",
  "下雨天適合吃什麼？",
];

function WeatherIcon({ category }: { category: string }) {
  const props = { size: 18, className: "text-[var(--amber)]" };
  switch (category) {
    case "clear":
      return <Sun {...props} />;
    case "rain":
      return <CloudRain {...props} />;
    case "thunder":
      return <CloudLightning {...props} />;
    case "snow":
      return <CloudSnow {...props} />;
    case "fog":
      return <CloudFog {...props} />;
    default:
      return <Cloud {...props} />;
  }
}

/**
 * Conversation-first opening: what used to be the home page (time, weather,
 * region, today's predicted meal, recommended dish, reasons, confidence) is
 * presented as the AI's opening message with dish cards, so the user sees
 * the prediction on entry and can reply or add to cart right away.
 */
function OpeningBriefing({
  data,
  navigate,
  onAdd,
  adding,
}: {
  data: Bootstrap;
  navigate: (v: View) => void;
  onAdd: (dish: Dish) => void;
  adding: boolean;
}) {
  const now = useNow();
  const queryClient = useQueryClient();
  const [showRegionPicker, setShowRegionPicker] = useState(
    data.preferences.locationMode === "off" &&
      data.preferences.regionName == null,
  );
  // On open we directly request browser geolocation and set the result as
  // the user's current location (their explicit instruction). Manual
  // region selection is only the fallback when locating is denied/fails,
  // or when the user turned location use off in settings.
  const locationOff = data.preferences.locationMode === "off";
  const [locateState, setLocateState] = useState<
    "locating" | "located" | "denied" | "off"
  >(locationOff ? "off" : "locating");
  const hour = now.getHours();
  const minute = now.getMinutes();

  const locate = useMutation({
    mutationFn: (args: { lat: number; lon: number; tz: string | null }) =>
      api.locateRegion(args),
    onSuccess: () => {
      setLocateState("located");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["weather"] });
      queryClient.invalidateQueries({ queryKey: ["prediction"] });
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    },
    onError: () => {
      setLocateState("denied");
      setShowRegionPicker(true);
    },
  });

  const locateStartedRef = useRef(false);
  useEffect(() => {
    if (locateStartedRef.current || locationOff) return;
    locateStartedRef.current = true;
    if (!navigator.geolocation) {
      setLocateState("denied");
      setShowRegionPicker(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        locate.mutate({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
        }),
      () => {
        setLocateState("denied");
        setShowRegionPicker(true);
      },
      { timeout: 10000 },
    );
    // Run once on open; locate identity is stable enough for this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationOff]);

  const hasRegion = data.preferences.regionName != null;
  const weather = useQuery({
    queryKey: ["weather", data.preferences.regionName],
    queryFn: () => {
      const force = !weatherForcedThisSession;
      weatherForcedThisSession = true;
      return api.getWeather({ force });
    },
    enabled: hasRegion,
  });
  const [shopRefreshNonce, setShopRefreshNonce] = useState(0);
  const prediction = useQuery({
    queryKey: [
      "prediction",
      hour,
      data.preferences.regionName,
      data.orders.length,
      shopRefreshNonce,
    ],
    queryFn: () =>
      api.getPrediction({
        hour,
        minute,
        forceShops: shopRefreshNonce > 0,
      }),
    enabled: hasRegion,
  });
  const setContext = useMutation({
    mutationFn: (contextLabel: "在家" | "在公司" | "外出中" | null) =>
      api.setContext({ contextLabel }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["prediction"] });
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
    },
    onError: () => {},
  });
  const refreshWeather = useMutation({
    mutationFn: () => api.getWeather({ force: true }),
    onSuccess: (fresh) => {
      queryClient.setQueryData(["weather", data.preferences.regionName], fresh);
      queryClient.invalidateQueries({ queryKey: ["prediction"] });
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
    },
    onError: () => {},
  });

  const w = weather.data?.weather;
  const pred = prediction.data;
  const hero = pred?.dish ?? null;
  const heroShop = pred?.shops[0] ?? null;

  return (
    <div className="flex gap-2">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
        <Bot size={16} />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="rounded-2xl rounded-tl-md bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]">
          <p>
            {formatDate(now, data.preferences.regionTz)} {formatClock(now, data.preferences.regionTz)}。
            {data.preferences.regionName ? (
              <>
                你在{data.preferences.regionName}
                {w
                  ? `，現在${w.description} ${Math.round(w.temp)}°C${
                      w.feelsLike != null
                        ? `（體感 ${Math.round(w.feelsLike)}°C）`
                        : ""
                    }${w.humidity != null ? `、濕度 ${Math.round(w.humidity)}%` : ""}。`
                  : "。"}
              </>
            ) : locateState === "locating" ? (
              "正在定位你的位置，定位後我會依你所在區域的天氣幫你預測想吃什麼。"
            ) : locateState === "off" ? (
              "你已關閉位置使用。手動選擇你所在的區域，我再依那一區的天氣幫你預測想吃什麼。"
            ) : (
              "定位沒有成功（可能未授權）。請手動選擇你所在的區域，我再依那一區的天氣幫你預測想吃什麼。"
            )}
          </p>
          {w && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--dim)]">
              <WeatherIcon category={w.category} />
              天氣資料來源 {w.source}
              {w.stale ? "（上次取得）" : ""}
              <button
                type="button"
                onClick={() => refreshWeather.mutate()}
                disabled={refreshWeather.isPending}
                aria-label="重新整理天氣"
                className="inline-flex items-center gap-0.5 font-medium text-[var(--accent-strong)] disabled:opacity-50"
              >
                <RefreshCw size={12} /> 更新
              </button>
            </p>
          )}
          {!w && weather.data?.error && data.preferences.regionName && (
            <p className="mt-1 text-xs text-[var(--coral)]">
              {weather.data.error}
            </p>
          )}
          <button
            type="button"
            onClick={() => setShowRegionPicker((s) => !s)}
            aria-expanded={showRegionPicker}
            className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent-strong)]"
          >
            <MapPin size={14} />
            {data.preferences.regionName
              ? `${data.preferences.regionName}（${
                  data.preferences.locationMode === "granted"
                    ? "已定位"
                    : "手動選擇"
                }），點此變更`
              : locateState === "locating"
                ? "定位中…"
                : "手動選擇你所在的區域"}
          </button>
          <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
            外送依你每次的定位，不用先設定固定地址；每次開啟和訂購時都會重新定位，最後確認會顯示定位到的地址，請你確認門牌/樓層，定位失敗才手動輸入。
            {data.preferences.currentAddress &&
              `這次定位：${data.preferences.currentAddress}。`}
          </p>
          <div
            className="mt-2 flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="目前地點情境"
          >
            <span className="text-xs text-[var(--dim)]">我現在：</span>
            {(["在家", "在公司", "外出中"] as const).map((label) => (
              <button
                key={label}
                type="button"
                aria-pressed={data.preferences.contextLabel === label}
                disabled={setContext.isPending}
                onClick={() =>
                  setContext.mutate(
                    data.preferences.contextLabel === label ? null : label,
                  )
                }
                className={`rounded-full px-2.5 py-1 text-xs ring-1 ${
                  data.preferences.contextLabel === label
                    ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
                }`}
              >
                {label}
              </button>
            ))}
            {data.preferences.contextLabel == null && (
              <span className="text-xs text-[var(--dim)]">
                （定位看不出你在家還是在公司，選一下，推薦與主動詢問會更貼近情境）
              </span>
            )}
          </div>
          {showRegionPicker && (
            <div className="mt-3 border-t border-[var(--border)] pt-3">
              <RegionPicker
                allowDeviceLocation
                onDone={() => setShowRegionPicker(false)}
              />
            </div>
          )}

          {!hasRegion ? (
            <p className="mt-2 text-[var(--dim)]">
              {locateState === "locating"
                ? "定位完成後，我會查你所在區域的天氣並預測你想吃什麼。"
                : "選好區域後，我會查那一區的天氣並預測你想吃什麼。"}
            </p>
          ) : prediction.isPending ? (
            <p className="mt-2 text-[var(--dim)]">
              正在查詢你附近的 foodpanda 店家（距離優先），再依時間、天氣與偏好挑選…
            </p>
          ) : prediction.error ? (
            <p role="alert" className="mt-2 text-[var(--coral)]">
              預測失敗：
              {prediction.error instanceof Error
                ? prediction.error.message
                : "未知錯誤"}
            </p>
          ) : pred && heroShop ? (
            <>
              <p className="mt-2">
                {pred.predictedMeal.label}先推
                <span className="font-bold">「{heroShop.name}」</span>（
                {formatKm(heroShop.distanceKm)}）。請直接告訴我想吃的，或按卡片「確定，就訂這個」（會先跳最後確認付款方式與品項），謝謝。
              </p>
              <div className="mt-2">
                <LearningAnalysisNotice
                  learningStatus={pred.learningStatus}
                  aiAnalysis={pred.aiAnalysis}
                />
              </div>
              <div className="mt-2">
                <ShopDataNotice
                  shopData={pred.shopData}
                  onRefresh={() => setShopRefreshNonce((n) => n + 1)}
                  refreshing={prediction.isFetching}
                />
              </div>
            </>
          ) : pred ? (
            <div className="mt-2 space-y-2">
              <p className="text-[var(--dim)]">
                {pred.shopData.status === "ok"
                  ? `附近目前可外送的${pred.predictedMeal.label}類店家裡，沒有符合你硬限制、過敏原與偏好的店，我不會拿其他餐別的店充數，也不會隨便猜一個餐點叫你去找。可以到「偏好」調整軟限制（硬限制不會被覆蓋），或直接告訴我想吃的品類。`
                  : "我先不猜餐點：要先確認附近真的有開的店，才推薦給你。"}
              </p>
              <ShopDataNotice
                shopData={pred.shopData}
                onRefresh={() => setShopRefreshNonce((n) => n + 1)}
                refreshing={prediction.isFetching}
              />
            </div>
          ) : (
            <p className="mt-2 text-[var(--dim)]">
              目前沒有符合你硬限制、過敏原與偏好的餐點，可以到「偏好」調整軟限制（硬限制不會被軟限制覆蓋），或直接告訴我想吃什麼。
            </p>
          )}
          <p className="mt-2 text-xs text-[var(--dim)]">
            硬限制絕對排除；軟偏好不用先設定，會從每次訂購與回饋自動學習、只影響排序。想查看或調整學到的偏好到
            <button
              type="button"
              onClick={() => navigate("preferences")}
              className="mx-0.5 font-bold text-[var(--accent-strong)] underline underline-offset-2"
            >
              偏好
            </button>
            分開編輯。
          </p>
        </div>

        {pred && pred.shops.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {pred.shops.slice(0, 2).map((shop) => (
              <ShopCard
                key={shop.code}
                shop={shop}
                onAdd={onAdd}
                adding={adding}
                onViewOrders={() => navigate("orders")}
              />
            ))}
          </div>
        )}
        {pred && pred.shops.length > 2 && (
          <button
            type="button"
            onClick={() => navigate("recommend")}
            className="text-sm font-medium text-[var(--accent-strong)]"
          >
            看全部附近店家 →
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Proactive ask (first screen): periodic checks evaluate meal time
 * (saved-region timezone), weather/rain, at-home context, DND, daily cap
 * and cooldown server-side. Asking for a meal stops only when the user
 * confirms they ate, ordered, or declined that meal; until then checks
 * re-remind at the configured interval. Options: 我吃過了 / 要叫外送 /
 * 換一個 / 晚點再問 / 這一餐不要.
 */
function ProactivePrompt({
  data,
  navigate,
  onAdd,
  adding,
}: {
  data: Bootstrap;
  navigate: (v: View) => void;
  onAdd: (dish: Dish) => void;
  adding: boolean;
}) {
  const now = useNow();
  const hour = now.getHours();
  const minute = now.getMinutes();
  const [dishIndex, setDishIndex] = useState(0);
  const [feedback, setFeedback] = useState("");
  const queryClient = useQueryClient();
  const recordFeedback = useMutation({
    mutationFn: (args: {
      dishId: string;
      action: "accepted" | "swapped" | "rejected";
      reason:
        | "too_spicy"
        | "portion_too_much"
        | "too_expensive"
        | "today_only"
        | "avoid_cuisine"
        | null;
    }) =>
      args.dishId
        ? api.recordFeedback(args)
        : Promise.resolve({ learnedPreferences: [], note: "" }),
    onSuccess: (res) => {
      if (res.note) setFeedback(res.note);
    },
    onError: () => {},
  });
  const enableProactive = useMutation({
    mutationFn: () =>
      api.saveNotifySettings({ ...data.notifySettings, enabled: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
    },
    onError: () => {},
  });
  const proactive = useQuery({
    queryKey: [
      "proactive",
      hour,
      data.preferences.contextLabel,
      data.preferences.regionName,
      data.orders.length,
    ],
    queryFn: () => {
      const refreshWeather = !proactiveWeatherForcedThisSession;
      proactiveWeatherForcedThisSession = true;
      return api.getProactivePrompt({ hour, minute, refreshWeather });
    },
    enabled: data.preferences.regionName != null,
    refetchInterval:
      Math.max(5, data.notifySettings.checkIntervalMinutes) * 60 * 1000,
  });
  const p = proactive.data;
  const confirmMeal = useMutation({
    mutationFn: (status: "eaten" | "ordered" | "declined" | "snoozed") => {
      if (!p) throw new Error("尚未載入主動詢問狀態");
      const n = new Date();
      return api.confirmMeal({
        period: p.predictedMeal.period,
        status,
        snoozeMinutes: 30,
        hour: n.getHours(),
        minute: n.getMinutes(),
      });
    },
    onSuccess: (res) => {
      setFeedback(res.note);
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) =>
      setFeedback(e instanceof Error ? e.message : "確認失敗，請再試一次"),
  });
  if (!p) return null;

  const scheduleLine = `每 ${p.schedule.checkIntervalMinutes} 分鐘檢查一次，下次約 ${p.schedule.nextCheckLabel}；未確認吃過這一餐前會再提醒，謝謝。`;
  const masterOff = (p.blockedReason ?? "").includes("主動推薦被關閉");

  if (!p.shouldAsk) {
    return (
      <div className="flex gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
          <Bot size={16} />
        </span>
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]">
          <p className="font-bold">主動詢問狀態</p>
          <p className="mt-1">{feedback || p.blockedReason || "目前條件未符合，先不打擾。"}</p>
          <p className="mt-1 text-xs text-[var(--dim)]">{scheduleLine}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {masterOff && (
              <button
                type="button"
                onClick={() => enableProactive.mutate()}
                disabled={enableProactive.isPending}
                className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                {enableProactive.isPending ? "開啟中…" : "開啟主動推薦"}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("notify")}
              className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
            >
              定期檢查設定
            </button>
          </div>
        </div>
      </div>
    );
  }

  const dishes = [p.dish, ...p.alternatives].filter(
    (d): d is Dish => d != null,
  );
  const rotated =
    p.shops.length > 0
      ? p.shops.map((_, i) => p.shops[(i + dishIndex) % p.shops.length]!)
      : [];
  const shop = rotated[0];
  const dish = shop
    ? shop.matchedDish
    : dishes[dishIndex % Math.max(1, dishes.length)];
  const itemName = shop?.priceEstimate?.itemName ?? dish?.name;
  const customization = shop
    ? shop.intent?.label === "飲料" || dish?.category === "drink"
      ? `${shop.orderDefaults.size}、${shop.orderDefaults.sweetness}、${shop.orderDefaults.ice}`
      : `${shop.orderDefaults.portion}份量、${/酸辣|麻辣/.test(itemName ?? "") && shop.orderDefaults.spicy === "不辣" ? "辣度在店家頁選不辣/微辣" : shop.orderDefaults.spicy}`
    : null;

  return (
    <div className="flex gap-2">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
        <Bot size={16} />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="rounded-2xl rounded-tl-md bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--text)] ring-2 ring-[var(--accent)]">
          <p className="font-bold">
            {p.trigger === "rain"
              ? `下雨了，請問你吃過${p.predictedMeal.label}了嗎？要不要我幫你叫外送？`
              : `請問你吃過${p.predictedMeal.label}了嗎？要不要我幫你叫外送？`}
          </p>
          <p className="mt-1">
            {p.situation}。
            {shop && itemName ? (
              <>
                我先幫你找好備選方案，首選
                <span className="font-bold">「{shop.name}」</span>
                （距離你約 {formatKm(shop.distanceKm)}，目前可外送
                {shop.rating != null ? `，評分 ${shop.rating.toFixed(1)}` : ""}
                {shop.deliveryFee != null
                  ? `，外送費 NT$${Math.round(shop.deliveryFee)} 起`
                  : ""}
                {shop.minOrderAmount != null
                  ? `，低消 NT$${Math.round(shop.minOrderAmount)}`
                  : ""}
                ），建議點
                <span className="font-bold">
                  「{itemName}」{customization ? `（${customization}）` : ""}
                </span>
                。已依你的硬限制、軟限制、學習偏好與這餐情境挑選；foodpanda
                是即時店家資料，Uber Eats 為官方搜尋入口備選。
              </>
            ) : (
              "目前無法取得附近即時店家，我先不隨便猜餐點。"
            )}
          </p>
          {p.schedule.triggerReasons.length > 0 && (
            <p className="mt-1.5 text-xs text-[var(--accent-strong)]">
              觸發原因：{p.schedule.triggerReasons.join("、")}
            </p>
          )}
          {(shop?.reasons ?? dish?.reasons ?? []).length > 0 && (
            <ul className="mt-1.5 space-y-0.5">
              {(shop?.reasons ?? dish?.reasons ?? []).map((r) => (
                <li key={r} className="text-xs text-[var(--accent-strong)]">
                  ✓ {r}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1.5 text-xs text-[var(--dim)]">
            預測信心 {p.confidence}%（依紀錄估算）：{p.confidenceBasis}
          </p>
          <p className="mt-1 text-xs text-[var(--dim)]">{scheduleLine}</p>
          <p className="mt-1 text-xs text-[var(--dim)]">
            還沒確認你吃過這一餐前，定期檢查會再次提醒（遵守勿擾與間隔，不連續轟炸）；你按「我吃過了」後，這一餐就不再問。
          </p>
          {feedback && <p className="mt-2 font-medium">{feedback}</p>}
        </div>
        {!feedback && (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={confirmMeal.isPending}
                onClick={() => confirmMeal.mutate("eaten")}
                className="rounded-full bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
              >
                我吃過了
              </button>
              {dish ? (
                <button
                  type="button"
                  onClick={() => {
                    recordFeedback.mutate({
                      dishId: dish.id,
                      action: "accepted",
                      reason: null,
                    });
                    onAdd(dish);
                  }}
                  disabled={adding}
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
                >
                  要叫外送
                </button>
              ) : shop ? (
                <a
                  href={shop.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]"
                >
                  要叫外送
                </a>
              ) : null}
              {(p.shops.length > 1 || dishes.length > 1) && (
                <button
                  type="button"
                  onClick={() => {
                    recordFeedback.mutate({
                      dishId: dish?.id ?? "",
                      action: "swapped",
                      reason: null,
                    });
                    setDishIndex((i) => i + 1);
                  }}
                  className="rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
                >
                  換一個
                </button>
              )}
              <button
                type="button"
                disabled={confirmMeal.isPending}
                onClick={() => confirmMeal.mutate("snoozed")}
                className="rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--dim)] ring-1 ring-[var(--border)] disabled:opacity-50"
              >
                晚點再問
              </button>
              <button
                type="button"
                disabled={confirmMeal.isPending}
                onClick={() => confirmMeal.mutate("declined")}
                className="rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--dim)] ring-1 ring-[var(--border)] disabled:opacity-50"
              >
                這一餐不要
              </button>
            </div>
            {rotated.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {rotated.slice(0, 3).map((s) => (
                  <ShopCard key={s.code} shop={s} onAdd={onAdd} adding={adding} onViewOrders={() => navigate("orders")} />
                ))}
              </div>
            ) : (
              <ShopDataNotice shopData={p.shopData} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function Chat({
  data,
  navigate,
  onAdd,
  adding,
}: {
  data: Bootstrap;
  navigate: (v: View) => void;
  onAdd: (dish: Dish) => void;
  adding: boolean;
}) {
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [learningNote, setLearningNote] = useState<string | null>(null);
  const [pendingUser, setPendingUser] = useState<string | null>(null);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef<number | null>(null);

  const messages = data.chatMessages;

  // Duplicate-press cleanup: identical active requests (same shop, item,
  // customization) merge into the earliest execution id on open, so only
  // one ever executes and the first screen shows just that one.
  const mergeCheckedRef = useRef(false);
  useEffect(() => {
    if (mergeCheckedRef.current) return;
    const active = data.orders.filter(
      (o) => o.status === "confirmed" || o.status === "to_platform",
    );
    const keys = active.map(
      (o) =>
        `${o.shopName ?? ""}|${o.customization}|${o.items
          .map((i) => `${i.name}×${i.qty}`)
          .sort()
          .join("|")}`,
    );
    if (new Set(keys).size === keys.length) return;
    mergeCheckedRef.current = true;
    api
      .mergeDuplicateOrders({})
      .then(() => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }))
      .catch(() => {
        mergeCheckedRef.current = false;
      });
  }, [data.orders, queryClient]);

  useEffect(() => {
    // Keep the opening briefing in view on entry; scroll only for new turns.
    if (prevCountRef.current === null) {
      prevCountRef.current = messages.length;
      return;
    }
    if (messages.length !== prevCountRef.current || pendingUser) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    prevCountRef.current = messages.length;
  }, [messages.length, pendingUser]);

  const send = useMutation({
    mutationFn: (message: string) => {
      const now = new Date();
      return api.chat({
        message,
        hour: now.getHours(),
        minute: now.getMinutes(),
      });
    },
    onMutate: (message) => {
      setPendingUser(message);
      setError("");
      setQuickReplies([]);
      setLearningNote(null);
    },
    onSuccess: (res) => {
      setQuickReplies(res.quickReplies);
      setLearningNote(res.learningNote);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "不好意思，訊息送出失敗，請再試一次，謝謝"),
    onSettled: () => setPendingUser(null),
  });

  const clear = useMutation({
    mutationFn: () => api.clearChat({}),
    onSuccess: () => {
      setQuickReplies([]);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "清除失敗"),
  });

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || send.isPending) return;
    setInput("");
    send.mutate(message);
  };

  return (
    <div className="flex min-h-[calc(100dvh-220px)] flex-col">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-[var(--text)]">AI 對話點餐</h2>
          <RealDataBadge />
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => clear.mutate()}
            disabled={clear.isPending}
            className="inline-flex items-center gap-1 text-sm text-[var(--dim)] disabled:opacity-50"
          >
            <Trash2 size={14} /> 清除對話
          </button>
        )}
      </div>

      <div className="flex-1 space-y-4">
        <ProactivePrompt
          data={data}
          navigate={navigate}
          onAdd={onAdd}
          adding={adding}
        />
        {[...data.orders]
          .filter((o) => o.status !== "completed" && o.status !== "cancelled")
          .sort((a, b) => {
            const rank = (o: (typeof data.orders)[number]) =>
              o.status === "delivered" && !o.pickupConfirmedAt && !o.satisfaction
                ? 0
                : o.status === "delivering"
                  ? 1
                  : 2;
            return rank(a) - rank(b);
          })
          .slice(0, 2)
          .map((o) => (
            <OrderStatusCard key={o.id} order={o} navigate={navigate} />
          ))}
        {data.orders
          .filter((o) => o.satisfactionPending)
          .slice(0, 1)
          .map((o) => (
            <SatisfactionCard key={o.id} order={o} />
          ))}
        <OpeningBriefing
          data={data}
          navigate={navigate}
          onAdd={onAdd}
          adding={adding}
        />
        <details className="rounded-2xl bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
          <summary className="cursor-pointer text-sm font-bold text-[var(--accent-strong)]">
            這個系統怎麼幫你挑餐點？
          </summary>
      <p className="mt-2 text-sm text-[var(--dim)]">
        用講的就好：以你想吃的為主（指定品牌先找該品牌，不亂替代），硬限制絕對排除，一餐預算預設 NT$200 內（含外送費），比較 foodpanda 與 Uber Eats 哪個便宜。按「確定，就訂這個」會先跳最後確認（確認付款方式以及要點的品項有要修改嗎，可改數量/客製、刪除或加點），確認無誤才建立訂餐請求並追蹤；狀態變更會持續通知，送達會提醒取餐，未確認拿到前會再提醒，避免忘記拿。軟偏好不用先設定，從每次訂購與回饋自動學習；紀錄還少時先依 AI 網路分析附近真實店家推薦。
      </p>
        </details>

        {messages.length === 0 && !pendingUser && (
          <div className="flex flex-wrap gap-2 pl-10">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => submit(s)}
                className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end gap-2">
              <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[var(--accent)] px-4 py-3 text-sm text-[var(--on-accent)]">
                {m.content}
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)]">
                <User size={16} />
              </span>
            </div>
          ) : (
            <div key={m.id} className="flex gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                <Bot size={16} />
              </span>
              <div className="min-w-0 max-w-[88%] space-y-2">
                <div className="whitespace-pre-line break-words rounded-2xl rounded-tl-md bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]">
                  {m.content}
                </div>
                {m.links && m.links.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {m.links.map((link) => (
                      <a
                        key={link.url + link.label}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${link.label}（次要選項）`}
                        title={link.note}
                        className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
                      >
                        {link.label}
                      </a>
                    ))}
                  </div>
                )}
                {m.shops.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {m.shops.map((shop, shopIndex) => (
                      <ShopCard
                        key={shop.code}
                        rank={shopIndex + 1}
                        shop={shop}
                        onAdd={onAdd}
                        adding={adding}
                        onViewOrders={() => navigate("orders")}
                      />
                    ))}
                  </div>
                )}
                {m.shops.length === 0 && m.dishes.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {m.dishes.map((dish) => (
                      <div
                        key={dish.id}
                        className="flex gap-3 rounded-2xl bg-[var(--surface)] p-2.5 ring-1 ring-[var(--border)]"
                      >
                        {DISH_IMAGES[dish.id] && (
                          <img
                            src={DISH_IMAGES[dish.id]}
                            alt={dish.name}
                            className="h-16 w-16 shrink-0 rounded-xl object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[var(--text)]">
                            {dish.name}
                          </p>
                          <p className="text-xs text-[var(--dim)]">
                            預測餐點類型 · {dish.cuisine} · 真實價格見平台即時搜尋
                          </p>
                          <div className="mt-1">
                            <PlatformLinks dish={dish} compact />
                          </div>
                          <div className="mt-1">
                            <RestrictionNotice dish={dish} />
                          </div>
                          <button
                            type="button"
                            onClick={() => onAdd(dish)}
                            disabled={adding}
                            aria-label={`將${dish.name}加入想吃清單`}
                            className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-bold text-[var(--on-accent)] disabled:opacity-50"
                          >
                            <Plus size={13} />
                            {dish.hardLimitUnknown.length > 0 ||
                            dish.allergenWarning.length > 0
                              ? "確認警示後加入"
                              : "加入想吃清單"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ),
        )}

        {pendingUser && (
          <>
            <div className="flex justify-end gap-2">
              <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[var(--accent)] px-4 py-3 text-sm text-[var(--on-accent)]">
                {pendingUser}
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)]">
                <User size={16} />
              </span>
            </div>
            <div className="flex gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                <Bot size={16} />
              </span>
              <div className="rounded-2xl rounded-tl-md bg-[var(--surface)] px-4 py-3 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
                思考中…
              </div>
            </div>
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {learningNote && !send.isPending && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-sm font-medium text-[var(--accent-strong)]"
        >
          {learningNote}
        </p>
      )}
      {quickReplies.length > 0 && !send.isPending && (
        <div className="mt-4 flex flex-wrap gap-2">
          {quickReplies.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => submit(q)}
              className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
            >
              {q}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-[var(--coral)]">
          {error}
        </p>
      )}

      <form
        className="sticky bottom-20 mt-4 flex gap-2 lg:bottom-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
      >
        <label className="sr-only" htmlFor="chat-input">
          輸入你的飲食需求
        </label>
        <input
          id="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="例如：我想吃麥當勞 / 想喝紅茶"
          {...FIELDS.chat.message}
          className="min-w-0 flex-1 rounded-2xl bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]"
        />
        <button
          type="submit"
          disabled={send.isPending || !input.trim()}
          aria-label="送出訊息"
          className="flex items-center gap-1 rounded-2xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
        >
          <Send size={16} /> 送出
        </button>
      </form>
    </div>
  );
}
