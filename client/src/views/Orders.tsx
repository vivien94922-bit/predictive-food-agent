import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ChevronDown, RotateCcw, ShoppingCart } from "lucide-react";
import { api } from "../api";
import { ExternalLink } from "lucide-react";
import { SatisfactionCard, SectionTitle } from "../components";
import {
DISH_IMAGES,
ORDER_STATUS_FLOW,
STATUS_LABELS,
formatDateTime,
type Bootstrap,
type Order,
type View,
} from "../lib";

const STATUS_STYLES: Record<Order["status"], string> = {
  confirmed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
  to_platform: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200",
  submitted: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200",
  preparing: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
  delivering: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
  delivered: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
  completed: "bg-[var(--surface-2)] text-[var(--dim)]",
  cancelled: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200",
};

export function Orders({
  data,
  navigate,
  openCart,
}: {
  data: Bootstrap;
  navigate: (v: View) => void;
  openCart: () => void;
}) {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState<number | null>(null);
  const [editingSatisfaction, setEditingSatisfaction] = useState<number | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const [pendingReorder, setPendingReorder] = useState<Order | null>(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    queryClient.invalidateQueries({ queryKey: ["analytics"] });
  };

  const updateStatus = useMutation({
    mutationFn: (args: { id: number; status: Order["status"] }) =>
      api.updateIntentStatus(args),
    onSuccess: invalidate,
    onError: (e) => setNotice(e instanceof Error ? e.message : "狀態更新失敗"),
  });

  const confirmPickup = useMutation({
    mutationFn: (id: number) => api.confirmPickup({ id }),
    onSuccess: (res) => {
      invalidate();
      setNotice(res.note);
    },
    onError: (e) =>
      setNotice(e instanceof Error ? e.message : "取餐確認失敗"),
  });

  const reorder = useMutation({
    mutationFn: (args: {
      orderId: number;
      allergenConfirmed: boolean;
      hardLimitConfirmed: boolean;
    }) => api.addIntentToWishlist(args),
    onSuccess: () => {
      invalidate();
      setPendingReorder(null);
      setNotice("已將這筆訂餐意圖的餐點加入想吃清單。");
      openCart();
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "加入想吃清單失敗"),
  });

  return (
    <div className="space-y-4">
      <SectionTitle
        title="訂單追蹤"
        action={
          <button
            type="button"
            onClick={openCart}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            <ShoppingCart size={15} /> 想吃清單
            {data.wishlist.count > 0 && (
              <span className="rounded-full bg-[var(--coral)] px-1.5 text-xs font-bold text-white">
                {data.wishlist.count}
              </span>
            )}
          </button>
        }
      />
      <p className="-mt-2 text-sm text-[var(--dim)]">
        最後確認（付款方式與品項）無誤後，訂餐請求在這裡持續追蹤更新，每筆有執行編號、只執行一次（重複按不會重複訂）：待執行 → 執行中 → 已在平台送出 → 製作中 → 外送中 → 已送達。正式 API/付款核准前由 Muse 用瀏覽器在平台執行（送出前確認總價與付款授權）；每次狀態變更（待執行/執行中/已送出/製作中/外送中/已送達）會通知你，送達會告訴你「餐點到了」並提醒取餐，未確認拿到前會適時再提醒，避免忘記拿餐點；確認拿到或吃完後停止提醒並問好吃嗎。未送出前不算下單成功、未扣款，卡住會明說卡在哪一步。
      </p>
      {notice && (
        <p role="status" className="text-sm text-[var(--accent-strong)]">
          {notice}
        </p>
      )}

      {data.orders.length === 0 ? (
        <div className="rounded-[var(--radius)] bg-[var(--surface)] p-8 text-center ring-1 ring-[var(--border)]">
          <p className="text-base font-bold text-[var(--text)]">尚無訂餐意圖</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--dim)]">
            從預測推薦或 AI 對話把想吃的餐點類型加入想吃清單，儲存訂餐意圖後前往平台下單。
          </p>
          <button
            type="button"
            onClick={() => navigate("chat")}
            className="mt-4 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]"
          >
            和 AI 聊聊想吃什麼
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {data.orders.map((order) => {
            const open = expanded === order.id;
            return (
              <li
                key={order.id}
                className="rounded-[var(--radius)] bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]"
              >
                <button
                  type="button"
                  onClick={() => setExpanded(open ? null : order.id)}
                  aria-expanded={open}
                  aria-label={`訂餐意圖 ${order.code} 明細`}
                  className="flex w-full items-center gap-3 p-4 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[var(--text)]">{order.code}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_STYLES[order.status]}`}
                      >
                        {STATUS_LABELS[order.status]}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-[var(--dim)]">
                      {formatDateTime(order.createdAt)} · {order.mealPeriodLabel} ·{" "}
                      {order.channelLabel}
                      {order.regionName && ` · ${order.regionName}`}
                      {order.weatherDesc &&
                        ` · ${order.weatherDesc}${order.weatherTemp != null ? ` ${Math.round(order.weatherTemp)}°C` : ""}`}
                    </span>
                    <span className="block truncate text-sm text-[var(--dim)]">
                      {order.shopName ? `${order.shopName} · ` : ""}
                      {order.items.map((i) => `${i.name} ×${i.qty}`).join("、")}
                      {order.customization &&
                      !order.items.some((i) =>
                        i.name.includes(order.customization),
                      )
                        ? `（${order.customization}）`
                        : ""}
                    </span>
                    {order.status === "delivered" &&
                    !order.pickupConfirmedAt &&
                    !order.satisfaction ? (
                      <span className="mt-0.5 block text-xs font-bold text-[var(--amber)]">
                        餐點到了，請記得拿餐點
                        {order.deliveredMinutesAgo != null &&
                        order.deliveredMinutesAgo >= 1
                          ? `（已送達約 ${order.deliveredMinutesAgo} 分鐘，還沒確認取餐）`
                          : ""}
                        ：點開按「我拿到餐點了」
                      </span>
                    ) : order.satisfactionPending ? (
                      <span className="mt-0.5 block text-xs font-bold text-[var(--accent-strong)]">
                        已確認取餐：點開告訴我好吃嗎，我會修正偏好
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs text-[var(--dim)]">
                      前往 {order.channelLabel} 下單
                    </span>
                    <ChevronDown
                      size={16}
                      className={`ml-auto text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </span>
                </button>

                {open && (
                  <div className="space-y-3 border-t border-[var(--border)] p-4">
                    {order.status !== "cancelled" && (
                      <ol className="flex flex-wrap items-center gap-1" aria-label="訂單追蹤進度">
                        {ORDER_STATUS_FLOW.map((st, idx) => {
                          const currentIdx =
                            order.status === "completed"
                              ? ORDER_STATUS_FLOW.length - 1
                              : ORDER_STATUS_FLOW.indexOf(order.status);
                          const done = idx <= currentIdx;
                          return (
                            <li key={st} className="flex items-center gap-1">
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                  done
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
                          );
                        })}
                      </ol>
                    )}
                    {(order.shopName || order.estimatedTotalMin != null) && (
                      <p className="text-sm text-[var(--dim)]">
                        {order.shopName && (
                          <>
                            店家：
                            {order.shopUrl ? (
                              <a href={order.shopUrl} target="_blank" rel="noreferrer" className="font-bold text-[var(--accent-strong)] underline">
                                {order.shopName}
                              </a>
                            ) : (
                              <span className="font-bold text-[var(--text)]">{order.shopName}</span>
                            )}
                          </>
                        )}
                        {order.customization && ` · 客製：${order.customization}`}
                        {order.estimatedTotalMin != null &&
                          ` · 含外送費預估總價 NT$${order.estimatedTotalMin}${order.estimatedTotalMax != null && order.estimatedTotalMax !== order.estimatedTotalMin ? `–${order.estimatedTotalMax}` : ""}（最終以平台結帳為準）`}
                      </p>
                    )}
                    <ul className="space-y-0.5 text-sm leading-relaxed text-[var(--text)]">
                      <li>- 執行編號：{order.code}（只執行一次）</li>
                      {order.platformOrderCode && (
                        <li>- 平台訂單編號：{order.platformOrderCode}</li>
                      )}
                      <li>
                        - 目前狀態：{STATUS_LABELS[order.status]}
                        {order.statusUpdatedAt &&
                          `（${formatDateTime(order.statusUpdatedAt)} 更新）`}
                      </li>
                      <li className={order.executionNote ? "font-bold text-[var(--amber)]" : "text-[var(--dim)]"}>
                        - {order.nextStep}
                      </li>
                      {order.deliveredAt && (
                        <li>- 送達時間：{formatDateTime(order.deliveredAt)}</li>
                      )}
                      {order.paymentMethod && (
                        <li>- 付款方式：{order.paymentMethod}</li>
                      )}
                      {order.deliveryAddress && (
                        <li>
                          - 外送位置（依當次定位）：{order.deliveryAddress}
                          {order.deliveryDetail
                            ? `（${order.deliveryDetail}）`
                            : ""}
                        </li>
                      )}
                      {order.status === "delivered" &&
                        !order.pickupConfirmedAt &&
                        !order.satisfaction && (
                          <li className="font-bold text-[var(--amber)]">
                            - 還沒確認取餐：請記得拿餐點，拿到後按「我拿到餐點了」，未確認前會再提醒。
                          </li>
                        )}
                      {order.pickupConfirmedAt && (
                        <li>
                          - 已確認取餐：{formatDateTime(order.pickupConfirmedAt)}
                        </li>
                      )}
                    </ul>
                    <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs leading-relaxed text-[var(--dim)]">
                      {order.autoOrderNote}
                    </p>
                    <ul className="space-y-2">
                      {order.items.map((item) => (
                        <li key={item.dishId} className="flex items-center gap-3">
                          {DISH_IMAGES[item.dishId] && (
                            <img
                              src={DISH_IMAGES[item.dishId]}
                              alt={item.name}
                              className="h-11 w-11 rounded-lg object-cover"
                            />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-[var(--text)]">
                              {item.name}
                            </span>
                            <span className="block text-xs text-[var(--dim)]">
                              {item.cuisine} × {item.qty} · 真實價格見平台即時搜尋
                            </span>
                            <span className="mt-1 flex flex-wrap gap-2">
                              <a
                                href={item.platformLinks.foodpanda}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`在 foodpanda 即時搜尋${item.name}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
                              >
                                <ExternalLink size={12} /> foodpanda 搜尋
                              </a>
                              <a
                                href={item.platformLinks.ubereats}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`在 Uber Eats 即時搜尋${item.name}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
                              >
                                <ExternalLink size={12} /> Uber Eats 搜尋
                              </a>
                            </span>
                            {item.containsHardLimit.length > 0 && (
                              <span className="mt-0.5 block text-xs font-bold text-[var(--coral)]">
                                含有你的硬限制：
                                {item.containsHardLimit.join("、")}
                                ，絕對排除，再次加入想吃清單將被拒絕
                              </span>
                            )}
                            {item.hardLimitWarning.length > 0 && (
                              <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-[var(--amber)]">
                                <AlertTriangle size={12} />
                                食材不明，無法確認不含硬限制：
                                {item.hardLimitWarning.join("、")}
                              </span>
                            )}
                            {item.containsUserAllergen.length > 0 && (
                              <span className="mt-0.5 block text-xs font-bold text-[var(--coral)]">
                                含有你的過敏原：
                                {item.containsUserAllergen.join("、")}
                                ，再次加入想吃清單將被排除
                              </span>
                            )}
                            {item.allergenWarning.length > 0 && (
                              <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-[var(--amber)]">
                                <AlertTriangle size={12} />
                                過敏原資料不明：
                                {item.allergenWarning.join("、")}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {order.note && (
                      <p className="text-sm text-[var(--dim)]">備註：{order.note}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2 text-sm text-[var(--dim)]">
                        訂單狀態
                        <select
                          aria-label={`訂餐意圖 ${order.code} 狀態`}
                          value={order.status}
                          disabled={updateStatus.isPending}
                          onChange={(e) =>
                            updateStatus.mutate({
                              id: order.id,
                              status: e.target.value as Order["status"],
                            })
                          }
                          className="rounded-xl bg-[var(--surface-2)] px-2 py-1.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
                        >
                          <option value="confirmed">待執行</option>
                          <option value="to_platform">執行中</option>
                          <option value="submitted">已在平台送出</option>
                          <option value="preparing">製作中</option>
                          <option value="delivering">外送中</option>
                          <option value="delivered">已送達</option>
                          <option value="completed">已完成</option>
                          <option value="cancelled">已取消</option>
                        </select>
                      </label>
                      {(order.status === "submitted" ||
                        order.status === "preparing" ||
                        order.status === "delivering" ||
                        (order.status === "delivered" &&
                          !order.pickupConfirmedAt &&
                          !order.satisfaction)) && (
                        <button
                          type="button"
                          disabled={confirmPickup.isPending}
                          onClick={() => confirmPickup.mutate(order.id)}
                          className="rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
                        >
                          我拿到餐點了
                        </button>
                      )}
                      {(order.status === "confirmed" ||
                        order.status === "to_platform") && (
                        <button
                          type="button"
                          disabled={updateStatus.isPending}
                          onClick={() =>
                            updateStatus.mutate({ id: order.id, status: "cancelled" })
                          }
                          className="rounded-xl bg-[var(--surface-2)] px-3 py-2 text-sm font-bold text-[var(--coral)] ring-1 ring-[var(--border)] disabled:opacity-50"
                        >
                          取消這筆請求
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          order.items.some(
                            (i) =>
                              i.allergenWarning.length > 0 ||
                              i.hardLimitWarning.length > 0,
                          )
                            ? setPendingReorder(order)
                            : reorder.mutate({
                                orderId: order.id,
                                allergenConfirmed: false,
                                hardLimitConfirmed: false,
                              })
                        }
                        disabled={reorder.isPending}
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
                      >
                        <RotateCcw size={14} /> 再次加入想吃清單
                      </button>
                    </div>
                    {order.satisfactionPending && (
                      <SatisfactionCard order={order} />
                    )}
                    {order.satisfaction && (
                      <div className="space-y-2">
                        <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]">
                          滿意度：{order.satisfaction.rating} 星
                          {order.satisfaction.label ? ` · ${order.satisfaction.label}` : ""}
                          {order.satisfaction.portion ? ` · 份量${order.satisfaction.portion}` : ""}
                          {order.satisfaction.price ? ` · 價格${order.satisfaction.price}` : ""}
                          {order.satisfaction.reorder ? ` · ${order.satisfaction.reorder === "會" ? "會再點" : order.satisfaction.reorder === "不會" ? "不會再點" : "看情況再點"}` : ""}
                          {order.satisfaction.reason ? ` · 原因：${order.satisfaction.reason}` : ""}
                        </p>
                        <button
                          type="button"
                          aria-expanded={editingSatisfaction === order.id}
                          onClick={() =>
                            setEditingSatisfaction(
                              editingSatisfaction === order.id
                                ? null
                                : order.id,
                            )
                          }
                          className="rounded-full bg-[var(--surface-2)] px-3.5 py-1.5 text-sm font-bold text-[var(--accent-strong)] ring-1 ring-[var(--border)]"
                        >
                          {editingSatisfaction === order.id
                            ? "收起修改滿意度"
                            : "修改滿意度（重新學習）"}
                        </button>
                        {editingSatisfaction === order.id && (
                          <SatisfactionCard order={order} />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {pendingReorder && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 p-4 pb-safe sm:items-center"
          role="alertdialog"
          aria-label="硬限制與過敏原警示確認"
          onClick={() => setPendingReorder(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[var(--surface)] p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="flex items-center gap-2 text-base font-black text-[var(--text)]">
              <AlertTriangle size={20} className="text-[var(--amber)]" />
              食材不明／過敏原資料不明
            </p>
            <ul className="mt-2 space-y-1 text-sm leading-relaxed text-[var(--dim)]">
              {pendingReorder.items
                .filter(
                  (i) =>
                    i.allergenWarning.length > 0 || i.hardLimitWarning.length > 0,
                )
                .map((i) => (
                  <li key={i.dishId}>
                    「{i.name}」
                    {i.hardLimitWarning.length > 0 && (
                      <>
                        食材不明，無法確認不含你的硬限制：
                        <span className="font-bold text-[var(--text)]">
                          {i.hardLimitWarning.join("、")}
                        </span>
                        ，預設不推薦。
                      </>
                    )}
                    {i.allergenWarning.length > 0 && (
                      <>
                        無法確認是否含有你的過敏原：
                        <span className="font-bold text-[var(--text)]">
                          {i.allergenWarning.join("、")}
                        </span>
                        。
                      </>
                    )}
                  </li>
                ))}
            </ul>
            <p className="mt-2 text-sm text-[var(--dim)]">
              餐點類型資料不保證實際餐廳食材，實際以平台菜單為準。確認了解後，才能加入想吃清單。
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                disabled={reorder.isPending}
                onClick={() =>
                  reorder.mutate({
                    orderId: pendingReorder.id,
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
                onClick={() => setPendingReorder(null)}
                className="w-full rounded-xl bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold ring-1 ring-[var(--border)]"
              >
                取消，不加入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
