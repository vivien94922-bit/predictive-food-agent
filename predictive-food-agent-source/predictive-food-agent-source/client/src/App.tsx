import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
AlertTriangle,
BarChart3,
Bell,
ClipboardList,
FileText,
Heart,
MessageCircle,
Minus,
MoreHorizontal,
Plus,
ShoppingCart,
Sparkles,
Trash2,
X,
} from "lucide-react";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import {
DeliveryLocationField,
PAYMENT_METHOD_OPTIONS,
PlatformLinks,
RealDataBadge,
RestrictionNotice,
useDeliveryLocation,
} from "./components";
import { DISH_IMAGES, ORDER_NOT_PLACED_NOTE, type Dish, type View } from "./lib";
import { Chat } from "./views/Chat";
import { Recommend } from "./views/Recommend";
import { Analytics } from "./views/Analytics";
import { Orders } from "./views/Orders";
import { NotifySettings, Preferences } from "./views/Settings";
import { Spec } from "./views/Spec";
import { Onboarding } from "./views/Onboarding";

const FIELDS = actionFields<typeof Actions>();

const NAV: Array<{ view: View; label: string; icon: typeof MessageCircle }> = [
  { view: "chat", label: "AI 對話", icon: MessageCircle },
  { view: "recommend", label: "推薦", icon: Sparkles },
  { view: "analytics", label: "分析", icon: BarChart3 },
  { view: "orders", label: "訂單追蹤", icon: ClipboardList },
  { view: "preferences", label: "偏好", icon: Heart },
  { view: "notify", label: "主動推薦", icon: Bell },
  { view: "spec", label: "規格文件", icon: FileText },
];

const MOBILE_MAIN: View[] = ["chat", "recommend", "orders"];
type Channel = "foodpanda" | "ubereats";

export function App() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>("chat");
  const [cartOpen, setCartOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [channel, setChannel] = useState<Channel>("foodpanda");
  const [orderNote, setOrderNote] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [cartError, setCartError] = useState("");
  const [pendingAllergenDish, setPendingAllergenDish] = useState<Dish | null>(
    null,
  );
  const [orderAllergenAck, setOrderAllergenAck] = useState(false);
  const [cartPaymentMethod, setCartPaymentMethod] = useState("");
  const [cartFinalAck, setCartFinalAck] = useState(false);
  // Delivery location from a fresh locate when the final confirmation
  // opens — never a fixed, pre-set address.
  const cartDelivery = useDeliveryLocation(cartOpen && confirmStep);

  // Bound the first load: a hung request must not leave the loading
  // screen up forever. One quick retry, then the error screen with a
  // reload button takes over.
  const bootstrap = useQuery({
    queryKey: ["bootstrap"],
    queryFn: () =>
      Promise.race([
        api.getBootstrap({}),
        new Promise<never>((_, reject) =>
          window.setTimeout(
            () => reject(new Error("載入逾時，請檢查網路後重新載入。")),
            15_000,
          ),
        ),
      ]),
    retry: 1,
    retryDelay: 800,
    // Order status keeps updating on the first screen: poll while any
    // order is active or delivered-but-pickup-unconfirmed.
    refetchInterval: (query) => {
      const orders = query.state.data?.orders ?? [];
      const active = orders.some(
        (o) =>
          ["confirmed", "to_platform", "submitted", "preparing", "delivering"].includes(
            o.status,
          ) ||
          (o.status === "delivered" && !o.pickupConfirmedAt && !o.satisfaction),
      );
      return active ? 30_000 : false;
    },
  });
  const data = bootstrap.data;

  // If loading takes noticeably long, say so and offer a manual retry
  // instead of an unexplained spinner.
  const [loadSlow, setLoadSlow] = useState(false);
  useEffect(() => {
    if (!bootstrap.isPending) {
      setLoadSlow(false);
      return;
    }
    const t = window.setTimeout(() => setLoadSlow(true), 6_000);
    return () => window.clearTimeout(t);
  }, [bootstrap.isPending]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3200);
  };

  const addToCart = useMutation({
    mutationFn: (args: {
      dish: Dish;
      allergenConfirmed: boolean;
      hardLimitConfirmed: boolean;
    }) =>
      api.addToWishlist({
        dishId: args.dish.id,
        qty: 1,
        allergenConfirmed: args.allergenConfirmed,
        hardLimitConfirmed: args.hardLimitConfirmed,
      }),
    onSuccess: (_res, args) => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      setPendingAllergenDish(null);
      showToast(`已加入想吃清單：${args.dish.name}`);
    },
    onError: (e) =>
      showToast(e instanceof Error ? e.message : "加入想吃清單失敗"),
  });

  // Hard-limit dishes never enter the cart. Unknown-ingredient dishes
  // (hard limit or allergen) warn first, add only after explicit confirm.
  const requestAdd = (dish: Dish) => {
    if (dish.hardLimitHits.length > 0) {
      showToast(
        `「${dish.name}」含有你的硬限制（${dish.hardLimitHits.join("、")}），絕對排除，無法加入想吃清單。`,
      );
      return;
    }
    if (dish.hardLimitUnknown.length > 0 || dish.allergenWarning.length > 0) {
      setPendingAllergenDish(dish);
    } else {
      addToCart.mutate({
        dish,
        allergenConfirmed: false,
        hardLimitConfirmed: false,
      });
    }
  };

  const updateItem = useMutation({
    mutationFn: (args: { id: number; qty: number; note: string }) =>
      api.updateWishlistItem(args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
    onError: (e) => setCartError(e instanceof Error ? e.message : "更新失敗"),
  });

  const clearCart = useMutation({
    mutationFn: () => api.clearWishlist({}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      setConfirmStep(false);
    },
    onError: (e) => setCartError(e instanceof Error ? e.message : "清除失敗"),
  });

  const createOrder = useMutation({
    mutationFn: () =>
      api.saveOrderIntent({
        channel,
        note: orderNote.trim(),
        hour: new Date().getHours(),
        minute: new Date().getMinutes(),
        confirmed: true,
        allergenConfirmed: orderAllergenAck,
        hardLimitConfirmed: orderAllergenAck,
        finalConfirmed: cartFinalAck,
        deliveryAddress: cartDelivery.address.trim() || null,
        deliveryDetail: cartDelivery.detail.trim(),
        deliveryLat: cartDelivery.lat,
        deliveryLon: cartDelivery.lon,
        paymentMethod:
          cartPaymentMethod ||
          (data?.preferences.paymentMethod &&
          PAYMENT_METHOD_OPTIONS.includes(data.preferences.paymentMethod)
            ? data.preferences.paymentMethod
            : null),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      queryClient.invalidateQueries({ queryKey: ["prediction"] });
      setCartOpen(false);
      setConfirmStep(false);
      setOrderAllergenAck(false);
      setCartFinalAck(false);
      setOrderNote("");
      setView("orders");
      showToast(`訂餐意圖已儲存：${res.order.code}`);
    },
    onError: (e) => setCartError(e instanceof Error ? e.message : "訂餐意圖儲存失敗"),
  });

  const navigate = (v: View) => {
    setView(v);
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  };

  if (bootstrap.isPending) {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <div className="px-4 py-16 text-center">
          <p
            role="status"
            className="flex items-center justify-center gap-2 text-sm text-[var(--dim)]"
          >
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]"
            />
            載入你的飲食助理…
          </p>
          {loadSlow && (
            <>
              <p className="mt-3 text-sm text-[var(--dim)]">
                這次載入比平常久，可能是網路較慢。
              </p>
              <button
                type="button"
                onClick={() => bootstrap.refetch()}
                className="mt-4 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]"
              >
                重新載入
              </button>
            </>
          )}
        </div>
      </div>
    );
  }
  if (bootstrap.error || !data) {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <div className="px-4 py-16 text-center">
          <p role="alert" className="text-sm text-[var(--coral)]">
            載入失敗：
            {bootstrap.error instanceof Error ? bootstrap.error.message : "未知錯誤"}
          </p>
          <button
            type="button"
            onClick={() => bootstrap.refetch()}
            className="mt-4 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]"
          >
            重新載入
          </button>
        </div>
      </div>
    );
  }

  const cart = data.wishlist;

  // Starting setup asks only hard limits; soft preferences are learned.
  // Nothing is recommended (and chat/location do not start) until done.
  if (!data.preferences.onboardingCompleted) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <Onboarding
          key={JSON.stringify(data.preferences.hardLimits)}
          data={data}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <div className="mx-auto flex max-w-6xl">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col gap-1 px-3 pb-6 pt-safe lg:flex">
          <div className="px-2 pb-3 pt-4">
            <p className="text-sm font-black tracking-tight">Predictive Food Agent</p>
            <p className="mt-0.5 text-xs text-[var(--dim)]">AI 智慧飲食預測與對話點餐</p>
            <div className="mt-2">
              <RealDataBadge />
            </div>
            <p className="mt-2 px-0 text-xs leading-relaxed text-[var(--dim)]">
              現階段單人使用，不需登入（帳號登入之後規劃）。
            </p>
          </div>
          <nav aria-label="主要導覽" className="flex flex-col gap-1">
            {NAV.map(({ view: v, label, icon: Icon }) => (
              <button
                key={v}
                type="button"
                onClick={() => navigate(v)}
                aria-current={view === v ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm ${
                  view === v
                    ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]"
                    : "text-[var(--text)] hover:bg-[var(--surface-2)]"
                }`}
              >
                <Icon size={17} /> {label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="mt-auto flex items-center gap-2.5 rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm font-bold ring-1 ring-[var(--border)]"
          >
            <ShoppingCart size={17} /> 想吃清單
            {cart.count > 0 && (
              <span className="ml-auto rounded-full bg-[var(--coral)] px-2 py-0.5 text-xs font-bold text-white">
                {cart.count}
              </span>
            )}
          </button>
        </aside>

        {/* Main column */}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[var(--bg)]/90 px-4 pb-2 pt-safe backdrop-blur lg:hidden">
            <span className="pt-2 text-sm font-black tracking-tight">
              Predictive Food Agent
            </span>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`開啟想吃清單，目前 ${cart.count} 件`}
              className="relative mt-2 flex items-center gap-1.5 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm font-bold ring-1 ring-[var(--border)]"
            >
              <ShoppingCart size={16} /> 想吃清單
              {cart.count > 0 && (
                <span className="rounded-full bg-[var(--coral)] px-1.5 text-xs font-bold text-white">
                  {cart.count}
                </span>
              )}
            </button>
          </header>

          <main className="px-4 pb-28 pt-2 sm:px-6 lg:pb-10 lg:pt-6">
            {view === "chat" && (
              <Chat
                data={data}
                navigate={navigate}
                onAdd={requestAdd}
                adding={addToCart.isPending}
              />
            )}
            {view === "recommend" && (
              <Recommend
                data={data}
                onAdd={requestAdd}
                adding={addToCart.isPending}
                navigate={navigate}
              />
            )}
            {view === "analytics" && <Analytics navigate={navigate} />}
            {view === "orders" && (
              <Orders
                data={data}
                navigate={navigate}
                openCart={() => setCartOpen(true)}
              />
            )}
            {view === "preferences" && (
              <Preferences key={JSON.stringify(data.preferences)} data={data} />
            )}
            {view === "notify" && (
              <NotifySettings key={JSON.stringify(data.notifySettings)} data={data} />
            )}
            {view === "spec" && <Spec />}
          </main>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <nav
        aria-label="主要導覽"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] pb-safe lg:hidden"
      >
        <div className="grid grid-cols-4">
          {NAV.filter((n) => MOBILE_MAIN.includes(n.view)).map(
            ({ view: v, label, icon: Icon }) => (
              <button
                key={v}
                type="button"
                onClick={() => navigate(v)}
                aria-current={view === v ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs ${
                  view === v
                    ? "font-bold text-[var(--accent-strong)]"
                    : "text-[var(--dim)]"
                }`}
              >
                <Icon size={20} /> {label}
              </button>
            ),
          )}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            className={`flex flex-col items-center gap-0.5 py-2 text-xs ${
              !MOBILE_MAIN.includes(view)
                ? "font-bold text-[var(--accent-strong)]"
                : "text-[var(--dim)]"
            }`}
          >
            <MoreHorizontal size={20} /> 更多
          </button>
        </div>
      </nav>

      {/* More sheet (mobile) */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 lg:hidden"
          role="dialog"
          aria-label="更多功能"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-[var(--surface)] p-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="font-bold">更多功能</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="關閉"
                className="rounded-full p-2 text-[var(--dim)]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pb-2">
              {NAV.filter((n) => !MOBILE_MAIN.includes(n.view)).map(
                ({ view: v, label, icon: Icon }) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => navigate(v)}
                    className={`flex items-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold ring-1 ring-[var(--border)] ${
                      view === v
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-[var(--surface-2)] text-[var(--text)]"
                    }`}
                  >
                    <Icon size={17} /> {label}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cart drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45"
          role="dialog"
          aria-label="想吃清單"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-[var(--surface)] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 pb-3 pt-safe">
              <p className="pt-2 text-base font-black">
                {confirmStep ? "最後確認：付款方式與品項有要修改嗎？" : "想吃清單"}
              </p>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="關閉想吃清單"
                className="mt-2 rounded-full p-2 text-[var(--dim)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4">
              {cart.items.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-bold">想吃清單是空的</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    從推薦或 AI 對話加入想吃的，按確定就建立訂餐請求。
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate("recommend");
                    }}
                    className="mt-4 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]"
                  >
                    看今日預測
                  </button>
                </div>
              ) : (
                <>
                  <ul className="space-y-3">
                    {cart.items.map((item) => (
                      <li key={item.id} className="flex gap-3">
                        {DISH_IMAGES[item.dish.id] && (
                          <img
                            src={DISH_IMAGES[item.dish.id]}
                            alt={item.dish.name}
                            className="h-14 w-14 shrink-0 rounded-xl object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold">{item.dish.name}</p>
                          <p className="text-xs text-[var(--dim)]">
                            {item.dish.cuisine} · 真實餐廳、價格與送達時間見平台即時搜尋
                          </p>
                          <div className="mt-1">
                            <PlatformLinks dish={item.dish} compact />
                          </div>
                          <div className="mt-1">
                            <RestrictionNotice dish={item.dish} />
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`減少${item.dish.name}數量`}
                              disabled={updateItem.isPending}
                              onClick={() =>
                                updateItem.mutate({
                                  id: item.id,
                                  qty: item.qty - 1,
                                  note: item.note,
                                })
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] ring-1 ring-[var(--border)] disabled:opacity-50"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="w-6 text-center text-sm font-bold">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`增加${item.dish.name}數量`}
                              disabled={updateItem.isPending}
                              onClick={() =>
                                updateItem.mutate({
                                  id: item.id,
                                  qty: item.qty + 1,
                                  note: item.note,
                                })
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] ring-1 ring-[var(--border)] disabled:opacity-50"
                            >
                              <Plus size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label={`刪除${item.dish.name}`}
                              disabled={updateItem.isPending}
                              onClick={() =>
                                updateItem.mutate({
                                  id: item.id,
                                  qty: 0,
                                  note: item.note,
                                })
                              }
                              className="ml-1 rounded-lg px-2 py-1.5 text-xs font-bold text-[var(--coral)] ring-1 ring-[var(--border)] disabled:opacity-50"
                            >
                              刪除
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 space-y-3 border-t border-[var(--border)] pt-4">
                    <fieldset>
                      <legend className="mb-2 text-sm font-bold">用哪個平台訂（比價後決定）</legend>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ["foodpanda", "foodpanda"],
                            ["ubereats", "Uber Eats"],
                          ] as Array<[Channel, string]>
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={channel === value}
                            onClick={() => setChannel(value)}
                            className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                              channel === value
                                ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                                : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <div>
                      <label htmlFor="order-note" className="mb-1.5 block text-sm font-bold">
                        訂餐意圖備註
                      </label>
                      <input
                        id="order-note"
                        value={orderNote}
                        onChange={(e) => setOrderNote(e.target.value)}
                        placeholder="例如：少辣、不要香菜"
                        {...FIELDS.saveOrderIntent.note}
                        className="w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm ring-1 ring-[var(--border)]"
                      />
                    </div>
                    <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs leading-relaxed text-[var(--dim)]">
                      按確定只是建立訂餐請求並進入追蹤，{ORDER_NOT_PLACED_NOTE}
                      平台連結只是次要來源查看。
                    </p>
                    {cartError && (
                      <p role="alert" className="text-sm text-[var(--coral)]">
                        {cartError}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {cart.items.length > 0 && (
              <div className="space-y-2 border-t border-[var(--border)] px-4 py-3 pb-safe">
                {!confirmStep ? (
                  <>
                    {cart.items.some((i) => i.dish.hardLimitHits.length > 0) && (
                      <p role="alert" className="text-sm font-bold text-[var(--coral)]">
                        想吃清單中有含硬限制的餐點（絕對排除），請先移除才能儲存訂餐意圖。
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={cart.items.some(
                        (i) => i.dish.hardLimitHits.length > 0,
                      )}
                      onClick={() => setConfirmStep(true)}
                      className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
                    >
                      確定，就訂這些
                    </button>
                    <button
                      type="button"
                      onClick={() => clearCart.mutate()}
                      disabled={clearCart.isPending}
                      className="flex w-full items-center justify-center gap-1 rounded-xl px-4 py-2.5 text-sm font-medium text-[var(--coral)] disabled:opacity-50"
                    >
                      <Trash2 size={14} /> 清空想吃清單
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium leading-relaxed">
                      最後確認付款方式以及要點的品項有要修改嗎？品項：
                      {cart.items
                        .map((i) => `${i.dish.name} ×${i.qty}`)
                        .join("、")}
                      （通路：
                      {channel === "foodpanda" ? "foodpanda" : "Uber Eats"}
                      ）。上方清單可改數量或刪除品項；外送位置依你當次定位（見下方，請確認門牌/樓層），確認無誤才建立訂餐請求並進入訂單追蹤，
                      {ORDER_NOT_PLACED_NOTE}
                    </p>
                    <DeliveryLocationField
                      delivery={cartDelivery}
                      idPrefix="cart"
                    />
                    <fieldset>
                      <legend className="mb-2 text-sm font-bold">
                        付款方式（請確認）
                      </legend>
                      {!cartPaymentMethod &&
                        !(
                          data.preferences.paymentMethod &&
                          PAYMENT_METHOD_OPTIONS.includes(
                            data.preferences.paymentMethod,
                          )
                        ) && (
                          <p
                            role="alert"
                            className="mb-2 rounded-xl bg-amber-100 px-3 py-2.5 text-sm font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
                          >
                            付款方式尚未設定，我不會直接扣款。請先選一個付款方式；也可以到「偏好」頁設定預設付款方式。
                          </p>
                        )}
                      <div className="flex flex-wrap gap-2">
                        {PAYMENT_METHOD_OPTIONS.map((opt) => {
                          const selected =
                            cartPaymentMethod === opt ||
                            (!cartPaymentMethod &&
                              data.preferences.paymentMethod === opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={selected}
                              aria-label={`付款方式 ${opt}`}
                              onClick={() => setCartPaymentMethod(opt)}
                              className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                                selected
                                  ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                                  : "bg-[var(--surface)] ring-[var(--border)]"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                    <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm font-medium leading-relaxed">
                      <input
                        type="checkbox"
                        aria-label="我確認品項、付款方式與外送位置無誤"
                        checked={cartFinalAck}
                        onChange={(e) => setCartFinalAck(e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
                      />
                      我確認品項、付款方式與外送位置（依當次定位，門牌/樓層已確認）無誤，建立訂餐請求。
                    </label>
                    {cart.items.some(
                      (i) =>
                        i.dish.allergenWarning.length > 0 ||
                        i.dish.hardLimitUnknown.length > 0,
                    ) && (
                      <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-amber-100 px-3 py-2.5 text-sm font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                        <input
                          type="checkbox"
                          aria-label="確認了解想吃清單中有食材不明或過敏原資料不明的餐點"
                          checked={orderAllergenAck}
                          onChange={(e) => setOrderAllergenAck(e.target.checked)}
                          className="mt-0.5 h-5 w-5 shrink-0"
                        />
                        我了解想吃清單中有食材不明（無法確認不含硬限制）或過敏原資料不明的餐點，確認仍要儲存訂餐意圖。
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => createOrder.mutate()}
                      disabled={
                        createOrder.isPending ||
                        !cartFinalAck ||
                        !cartDelivery.ready ||
                        !(
                          cartPaymentMethod ||
                          (data.preferences.paymentMethod &&
                            PAYMENT_METHOD_OPTIONS.includes(
                              data.preferences.paymentMethod,
                            ))
                        ) ||
                        (cart.items.some(
                          (i) =>
                            i.dish.allergenWarning.length > 0 ||
                            i.dish.hardLimitUnknown.length > 0 ||
                            i.dish.hardLimitHits.length > 0,
                        ) &&
                          !orderAllergenAck)
                      }
                      className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
                    >
                      {createOrder.isPending ? "儲存中…" : "確認無誤，建立訂餐請求"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmStep(false)}
                      className="w-full rounded-xl bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold ring-1 ring-[var(--border)]"
                    >
                      返回修改
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {pendingAllergenDish && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 p-4 pb-safe sm:items-center"
          role="alertdialog"
          aria-label="硬限制與過敏原警示確認"
          onClick={() => setPendingAllergenDish(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[var(--surface)] p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="flex items-center gap-2 text-base font-black text-[var(--text)]">
              <AlertTriangle size={20} className="text-[var(--amber)]" />
              {pendingAllergenDish.hardLimitUnknown.length > 0
                ? "食材不明，無法確認不含硬限制"
                : "過敏原資料不明"}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
              「{pendingAllergenDish.name}」
              {pendingAllergenDish.hardLimitUnknown.length > 0 && (
                <>
                  食材不明，無法確認不含你的硬限制：
                  <span className="font-bold text-[var(--text)]">
                    {pendingAllergenDish.hardLimitUnknown.join("、")}
                  </span>
                  ，所以預設不推薦。
                </>
              )}
              {pendingAllergenDish.allergenWarning.length > 0 && (
                <>
                  無法確認是否含有你的過敏原：
                  <span className="font-bold text-[var(--text)]">
                    {pendingAllergenDish.allergenWarning.join("、")}
                  </span>
                  。
                </>
              )}
              餐點類型資料不保證實際餐廳食材，實際以平台菜單為準。明確確認了解後，才能加入想吃清單。
            </p>
            <div className="mt-3">
              <RestrictionNotice dish={pendingAllergenDish} />
            </div>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                disabled={addToCart.isPending}
                onClick={() =>
                  addToCart.mutate({
                    dish: pendingAllergenDish,
                    allergenConfirmed: true,
                    hardLimitConfirmed: true,
                  })
                }
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                我了解，仍要加入想吃清單
              </button>
              <button
                type="button"
                onClick={() => setPendingAllergenDish(null)}
                className="w-full rounded-xl bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold ring-1 ring-[var(--border)]"
              >
                取消，不加入
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--text)] px-4 py-2.5 text-sm font-bold text-[var(--bg)] shadow-lg lg:bottom-8"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
