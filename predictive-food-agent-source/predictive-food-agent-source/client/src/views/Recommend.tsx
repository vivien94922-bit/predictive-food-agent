import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import {
DishCard,
LearningAnalysisNotice,
RealDataBadge,
SectionTitle,
ShopCard,
ShopDataNotice,
} from "../components";
import type { Bootstrap, Dish, View } from "../lib";

export function Recommend({
  data,
  onAdd,
  adding,
  navigate,
}: {
  data: Bootstrap;
  onAdd: (dish: Dish) => void;
  adding: boolean;
  navigate: (v: View) => void;
}) {
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const now = new Date();
  const hour = now.getHours();
  const minute = now.getMinutes();

  const rec = useQuery({
    queryKey: [
      "recommendations",
      hour,
      cuisine,
      data.orders.length,
      data.preferences.regionName,
      refreshNonce,
    ],
    queryFn: () =>
      api.getRecommendations({
        hour,
        minute,
        cuisine,
        forceShops: refreshNonce > 0,
      }),
  });
  const shops = rec.data?.shops ?? [];
  const dishes = rec.data?.dishes ?? [];

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm ring-1 ${
      active
        ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
        : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
    }`;

  return (
    <div className="space-y-4">
      <SectionTitle
        title={`附近真的有開的店${rec.data ? `（${rec.data.periodLabel}）` : ""}`}
        action={<RealDataBadge />}
      />
      <p className="-mt-2 text-sm leading-relaxed text-[var(--dim)]">
        軟偏好不用先設定，會從每次訂購與回饋自動學習；紀錄還少時先依 AI
        網路分析附近真實店家推薦。先看你
        {data.preferences.regionName
          ? `位置（${data.preferences.regionName}）`
          : "位置"}
        附近 foodpanda
        目前可外送的具體店家，距離近的排前面，再依硬限制（絕對排除）、軟限制、學到的偏好、餐別與天氣挑選：早餐時段只推早餐類（早餐店/蛋餅/吐司/飯糰/粥/豆漿），午餐、晚餐、宵夜同理，不會先隨便猜一個餐點再叫你去找有沒有開。點店家卡「直接幫我訂」，品項與客製（飲料含甜度、冰塊、杯型）已先選好，確認一次就建立訂餐意圖並直達該店 foodpanda 頁完成最後送出；Uber Eats 只保留為次要選項。想喝飲料也可以在對話直接說「我想喝紅茶」，系統只會找飲料/茶飲/咖啡店（想喝豆漿也一樣），不推早餐、宵夜、火鍋等附帶賣飲料的店；只有附近飲料店都沒開時才會明說退而求其次並標示實際分類，由你決定。
        {rec.data && rec.data.excludedCount > 0 &&
          ` 已依硬限制與過敏原絕對排除 ${rec.data.excludedCount} 種餐點類型，以硬限制為主打的店家也不會出現。`}
      </p>

      <div className="flex flex-wrap gap-2" role="group" aria-label="料理種類篩選">
        <button type="button" className={chip(cuisine === null)} onClick={() => setCuisine(null)}>
          全部料理
        </button>
        {data.cuisines.map((c) => (
          <button
            key={c}
            type="button"
            className={chip(cuisine === c)}
            onClick={() => setCuisine(cuisine === c ? null : c)}
          >
            {c}
          </button>
        ))}
      </div>

      {rec.isPending ? (
        <p className="text-sm text-[var(--dim)]">
          正在查詢你附近的 foodpanda 店家（距離優先）…
        </p>
      ) : rec.error ? (
        <p role="alert" className="text-sm text-[var(--coral)]">
          附近店家載入失敗：{rec.error instanceof Error ? rec.error.message : "未知錯誤"}
        </p>
      ) : (
        <>
          {rec.data && (
            <LearningAnalysisNotice
              learningStatus={rec.data.learningStatus}
              aiAnalysis={rec.data.aiAnalysis}
            />
          )}
          {rec.data?.gateNote && (
            <p className="rounded-[var(--radius)] bg-[var(--surface-2)] px-4 py-2.5 text-sm leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]">
              {rec.data.gateNote}
            </p>
          )}
          {rec.data && (
            <ShopDataNotice
              shopData={rec.data.shopData}
              onRefresh={() => setRefreshNonce((n) => n + 1)}
              refreshing={rec.isFetching}
            />
          )}
          {shops.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shops.map((shop) => (
                <ShopCard
                  key={shop.code}
                  shop={shop}
                  onAdd={onAdd}
                  adding={adding}
                  onViewOrders={() => navigate("orders")}
                />
              ))}
            </div>
          ) : rec.data?.shopData.status === "ok" ? (
            <p className="rounded-[var(--radius)] bg-[var(--surface)] p-6 text-sm leading-relaxed text-[var(--dim)] ring-1 ring-[var(--border)]">
              {cuisine
                ? `附近目前可外送的店家裡，沒有符合「${cuisine}」又避開你硬限制的店。換個料理篩選，或點上方官方附近店家入口看全部。`
                : `附近目前可外送的${rec.data?.periodLabel ?? ""}類店家裡，沒有符合你硬限制與偏好的店，我不會拿其他餐別的店充數。可以點上方官方附近店家入口查看，或直接告訴我想吃的品類（硬限制不會被覆蓋）。`}
            </p>
          ) : null}
        </>
      )}

      {dishes.length > 0 && (
        <section className="space-y-3 pt-2">
          <h3 className="text-base font-black text-[var(--text)]">
            你可能想吃的餐點方向（次要）
          </h3>
          <p className="-mt-1 text-sm leading-relaxed text-[var(--dim)]">
            這是依偏好預測的口味方向，用來幫上面的附近店家排序，不代表附近一定有店在賣；實際以店家卡的具體店家與其菜單為準。
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dishes.slice(0, 6).map((dish) => (
              <DishCard key={dish.id} dish={dish} onAdd={onAdd} adding={adding} />
            ))}
          </div>
        </section>
      )}

      {rec.data && rec.data.unknownDishes.length > 0 && (
        <section className="space-y-3 pt-2">
          <h3 className="text-base font-black text-[var(--text)]">
            食材不明，預設不推薦
          </h3>
          <p className="-mt-1 text-sm leading-relaxed text-[var(--dim)]">
            這些餐點類型無法確認不含你的硬限制，所以不列入上面的店家排序依據。只有你明確確認警示後，才能加入想吃清單；實際食材請在店家菜單上再次確認。
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rec.data.unknownDishes.map((dish) => (
              <DishCard key={dish.id} dish={dish} onAdd={onAdd} adding={adding} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
