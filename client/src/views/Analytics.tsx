import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { SectionTitle } from "../components";
import type { View } from "../lib";

// Charts are plain divs, not a chart library: recharts was most of the
// initial bundle and made first load crawl on a phone, even though the
// analysis view is not the opening screen.
const COLORS = ["#166534", "#e85d3d", "#d97706", "#0e7490", "#7c3aed", "#be185d", "#4d7c0f", "#0369a1"];

const MEAL_SEGMENTS = [
  { key: "breakfast", label: "早餐", color: "#d97706" },
  { key: "lunch", label: "午餐", color: "#166534" },
  { key: "dinner", label: "晚餐", color: "#0e7490" },
  { key: "lateNight", label: "宵夜", color: "#7c3aed" },
] as const;

function WeeklyMealChart({
  data,
}: {
  data: Array<{
    weekday: string;
    breakfast: number;
    lunch: number;
    dinner: number;
    lateNight: number;
  }>;
}) {
  const max = Math.max(
    1,
    ...data.map((d) => d.breakfast + d.lunch + d.dinner + d.lateNight),
  );
  return (
    <div>
      <div className="flex h-48 items-end gap-2" role="img" aria-label="每週用餐時間統計圖">
        {data.map((d) => {
          const total = d.breakfast + d.lunch + d.dinner + d.lateNight;
          return (
            <div key={d.weekday} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-xs font-bold text-[var(--text)]">{total || ""}</span>
              <div
                className="flex w-full max-w-10 flex-col-reverse overflow-hidden rounded-t-md bg-[var(--surface-2)]"
                style={{ height: `${Math.max(4, (total / max) * 150)}px` }}
                title={`${d.weekday}：早餐 ${d.breakfast}、午餐 ${d.lunch}、晚餐 ${d.dinner}、宵夜 ${d.lateNight}`}
              >
                {MEAL_SEGMENTS.map((seg) =>
                  d[seg.key] > 0 ? (
                    <div
                      key={seg.key}
                      style={{
                        backgroundColor: seg.color,
                        height: `${(d[seg.key] / Math.max(1, total)) * 100}%`,
                      }}
                    />
                  ) : null,
                )}
              </div>
              <span className="text-xs text-[var(--dim)]">{d.weekday}</span>
            </div>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--dim)]">
        {MEAL_SEGMENTS.map((seg) => (
          <li key={seg.key} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: seg.color }}
            />
            {seg.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CuisineBars({ data }: { data: Array<{ cuisine: string; count: number }> }) {
  const total = Math.max(1, data.reduce((sum, d) => sum + d.count, 0));
  return (
    <ul className="space-y-2.5">
      {data.map((d, i) => (
        <li key={d.cuisine}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="font-medium text-[var(--text)]">{d.cuisine}</span>
            <span className="text-[var(--dim)]">
              {d.count} 份 · {Math.round((d.count / total) * 100)}%
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(d.count / total) * 100}%`,
                backgroundColor: COLORS[i % COLORS.length],
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function MonthlyChart({ data }: { data: Array<{ month: string; orders: number }> }) {
  const max = Math.max(1, ...data.map((d) => d.orders));
  return (
    <div className="flex h-48 items-end gap-2" role="img" aria-label="每月訂餐意圖次數圖">
      {data.map((d) => (
        <div key={d.month} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-xs font-bold text-[var(--text)]">{d.orders || ""}</span>
          <div
            className="w-full max-w-10 rounded-t-md bg-[#166534]"
            style={{ height: `${Math.max(4, (d.orders / max) * 150)}px` }}
            title={`${d.month}：${d.orders} 次`}
          />
          <span className="text-xs text-[var(--dim)]">{d.month}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5">
      <h3 className="mb-3 text-base font-bold text-[var(--text)]">{title}</h3>
      {children}
    </section>
  );
}

export function Analytics({ navigate }: { navigate: (v: View) => void }) {
  const tzOffsetMinutes = -new Date().getTimezoneOffset();
  const analytics = useQuery({
    queryKey: ["analytics", tzOffsetMinutes],
    queryFn: () => api.getAnalytics({ tzOffsetMinutes }),
  });
  const a = analytics.data;

  return (
    <div className="space-y-4">
      <SectionTitle title="飲食習慣分析" />
      <p className="-mt-2 text-sm text-[var(--dim)]">
        以下統計只來自你在本系統儲存的訂餐意圖紀錄，不包含平台上的實際消費金額（真實價格只在 foodpanda / Uber Eats 官方頁）。
      </p>

      {analytics.isPending ? (
        <p className="text-sm text-[var(--dim)]">分析計算中…</p>
      ) : analytics.error ? (
        <p role="alert" className="text-sm text-[var(--coral)]">
          分析載入失敗：{analytics.error instanceof Error ? analytics.error.message : "未知錯誤"}
        </p>
      ) : !a || a.totalOrders === 0 ? (
        <div className="rounded-[var(--radius)] bg-[var(--surface)] p-8 text-center ring-1 ring-[var(--border)]">
          <p className="text-base font-bold text-[var(--text)]">尚無訂餐意圖紀錄</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--dim)]">
            儲存第一筆訂餐意圖後，這裡會開始統計你的用餐時間、常想吃的餐點類型與料理偏好。
          </p>
          <button
            type="button"
            onClick={() => navigate("recommend")}
            className="mt-4 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]"
          >
            看今日推薦
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "訂餐意圖總數", value: `${a.totalOrders} 筆` },
              { label: "最常想吃的料理", value: a.cuisineShare[0]?.cuisine ?? "—" },
              { label: "最常想吃的餐點", value: a.topItems[0]?.name ?? "—" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-[var(--radius)] bg-[var(--surface)] p-4 text-center ring-1 ring-[var(--border)]"
              >
                <p className="text-xl font-black text-[var(--text)] sm:text-2xl">{s.value}</p>
                <p className="mt-0.5 text-xs text-[var(--dim)]">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="每週用餐時間統計（依星期與餐別）">
              <WeeklyMealChart data={a.weeklyMealTimes} />
            </Panel>

            <Panel title="餐點種類偏好（份數）">
              <CuisineBars data={a.cuisineShare} />
            </Panel>

            <Panel title="每月訂餐意圖次數">
              <MonthlyChart data={a.monthlyIntents} />
            </Panel>

            <Panel title="最常購買的品項">
              <ol className="space-y-2">
                {a.topItems.map((item, i) => (
                  <li key={item.name} className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-sm font-bold text-[var(--accent-strong)]">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text)]">
                      {item.name}
                      <span className="ml-2 text-xs text-[var(--dim)]">{item.cuisine}</span>
                    </span>
                    <span className="text-sm font-bold text-[var(--text)]">{item.count} 份</span>
                  </li>
                ))}
              </ol>
            </Panel>

            <Panel title="不同天氣下的飲食偏好">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--dim)]">
                    <th className="py-1.5 font-medium">天氣狀況</th>
                    <th className="py-1.5 font-medium">意圖次數</th>
                    <th className="py-1.5 font-medium">最常點的料理</th>
                  </tr>
                </thead>
                <tbody>
                  {a.weatherPreference.map((row) => (
                    <tr key={row.condition} className="border-t border-[var(--border)]">
                      <td className="py-2 text-[var(--text)]">{row.condition}</td>
                      <td className="py-2 text-[var(--text)]">{row.orders}</td>
                      <td className="py-2 font-medium text-[var(--accent-strong)]">{row.topCuisine}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-[var(--dim)]">
                天氣為訂餐意圖建立當下所選區域的實際天氣快照。
              </p>
            </Panel>

            <Panel title="不同地點下的餐點選擇">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--dim)]">
                    <th className="py-1.5 font-medium">區域</th>
                    <th className="py-1.5 font-medium">意圖次數</th>
                    <th className="py-1.5 font-medium">最常點的料理</th>
                  </tr>
                </thead>
                <tbody>
                  {a.locationPreference.map((row) => (
                    <tr key={row.region} className="border-t border-[var(--border)]">
                      <td className="py-2 text-[var(--text)]">{row.region}</td>
                      <td className="py-2 text-[var(--text)]">{row.orders}</td>
                      <td className="py-2 font-medium text-[var(--accent-strong)]">{row.topCuisine}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
