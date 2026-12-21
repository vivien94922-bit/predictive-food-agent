import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, Bell, Heart, MapPin, Save, Sparkles, Trash2 } from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";
import { api } from "../api";
import {
ChipGroup,
HardLimitEditor,
RegionPicker,
SectionTitle,
Toggle,
} from "../components";
import {
PERIOD_LABELS,
PERIOD_ORDER,
type Bootstrap,
type LearnedPreference,
} from "../lib";

const FIELDS = actionFields<typeof Actions>();

const inputCls =
  "w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]";
const panelCls =
  "space-y-5 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5";


function LearnedRow({ row }: { row: LearnedPreference }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(row.value);
  const [error, setError] = useState("");
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    queryClient.invalidateQueries({ queryKey: ["prediction"] });
    queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    queryClient.invalidateQueries({ queryKey: ["proactive"] });
  };
  const update = useMutation({
    mutationFn: () =>
      api.updateLearnedPreference({ id: row.id, value: value.trim() }),
    onSuccess: () => {
      setError("");
      invalidate();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "修改失敗"),
  });
  const remove = useMutation({
    mutationFn: () => api.deleteLearnedPreference({ id: row.id }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "刪除失敗"),
  });
  const editable = [
    "portion",
    "flavor",
    "budget",
    "cuisine_like",
    "cuisine_avoid",
    "soft_dislike",
    "drink_sweetness",
    "drink_ice",
    "drink_size",
    "dish_like",
    "dish_avoid",
    "shop_like",
    "shop_avoid",
  ].includes(row.kind);
  return (
    <li className="space-y-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--text)]">{row.label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">
            來源：{row.source || "紀錄"} · 證據 {row.evidenceCount} 次 · 信心約{" "}
            {row.confidence}%（依紀錄估算）
            {row.active ? " · 已套用到推薦排序" : " · 學習中，尚未套用"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => remove.mutate()}
          disabled={remove.isPending}
          aria-label={`刪除學到的偏好：${row.label}`}
          className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-[var(--coral)] disabled:opacity-50"
        >
          <Trash2 size={14} /> 刪除
        </button>
      </div>
      {editable && (
        <div className="flex gap-2">
          <label className="sr-only" htmlFor={`learned-${row.id}`}>
            修改學到的偏好值：{row.label}
          </label>
          <input
            id={`learned-${row.id}`}
            {...FIELDS.updateLearnedPreference.value}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="min-w-0 flex-1 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          />
          <button
            type="button"
            disabled={update.isPending || !value.trim() || value.trim() === row.value}
            onClick={() => update.mutate()}
            className="shrink-0 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            儲存修改
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-[var(--coral)]">
          {error}
        </p>
      )}
    </li>
  );
}

function LearnedPreferences({ data }: { data: Bootstrap }) {
  const rows = data.learnedPreferences;
  return (
    <div className={panelCls}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--accent-strong)]">
          <Sparkles size={18} />
        </span>
        <div>
          <h3 className="text-base font-black text-[var(--text)]">
            系統學到的偏好
          </h3>
          <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">
            軟限制不用一開始設定：從你每次訂購的喜好、接受/拒絕推薦與原因、吃完滿意度（例如「太甜超難喝」會把飲料甜度改無糖、降低該店排名，下次優先推其他間並明說原因）、對話中的明確表達、用餐時間與天氣/地點情境中逐步學習，只調整軟限制與預測排序。這是依紀錄調整的偏好學習，不是真實模型訓練；「今天」的一次需求不會變成長期偏好，一次拒絕也不會變成永久討厭。硬限制永遠優先，學習不會覆蓋硬限制。你可以修改或刪除每一筆，刪除後就不再影響推薦。
          </p>
        </div>
      </div>
      <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text)]">
        {data.learningStatus.note}
        <span className="mt-0.5 block text-xs text-[var(--dim)]">
          目前紀錄：{data.learningStatus.basis}。
        </span>
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--dim)]">
          還沒有學到偏好。紀錄還少時先依 AI 網路分析附近真實店家推薦；訂幾次、接受/拒絕推薦或回答滿意度後，這裡會出現系統學到的內容。
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {rows.map((row) => (
            <LearnedRow key={`${row.id}-${row.value}-${row.evidenceCount}`} row={row} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function Preferences({ data }: { data: Bootstrap }) {
  const queryClient = useQueryClient();
  const p = data.preferences;
  const [hardLimits, setHardLimits] = useState<string[]>(p.hardLimits);
  const [cuisines, setCuisines] = useState<string[]>(p.cuisines);
  const [flavors, setFlavors] = useState<string[]>(p.flavorPreferences);
  const [portion, setPortion] = useState(p.portion);
  const [allergens, setAllergens] = useState<string[]>(p.allergens);
  const [dislikes, setDislikes] = useState(p.dislikes);
  const [dietary, setDietary] = useState(p.dietary);
  const [budget, setBudget] = useState(p.budget?.toString() ?? "");
  const [mealTimes, setMealTimes] = useState(p.mealTimes);
  const [locations, setLocations] = useState(p.frequentLocations.join("、"));
  const [useWeather, setUseWeather] = useState(p.useWeather);
  const [useLocation, setUseLocation] = useState(p.useLocation);
  const [useHistory, setUseHistory] = useState(p.useHistory);
  const [paymentMethod, setPaymentMethod] = useState<string>(
    p.paymentMethod ?? "",
  );
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const toggleIn = (
    list: string[],
    setList: (v: string[]) => void,
    value: string,
  ) => setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

  const save = useMutation({
    mutationFn: () =>
      api.savePreferences({
        cuisines,
        dislikes: dislikes.trim(),
        allergens,
        dietary: dietary.trim(),
        budget: budget.trim() === "" ? null : Math.max(0, Number(budget) || 0),
        mealTimes,
        frequentLocations: locations
          .split(/[,，、]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 10),
        useWeather,
        useLocation,
        useHistory,
        hardLimits,
        flavorPreferences: flavors,
        portion,
        paymentMethod: paymentMethod || null,
      }),
    onSuccess: () => {
      setNotice("偏好已儲存，推薦與預測會立即依新設定調整。");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["prediction"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["weather"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "儲存失敗"),
  });

  return (
    <div className="space-y-4">
      <SectionTitle title="個人飲食偏好" />
      <p className="-mt-2 text-sm leading-relaxed text-[var(--dim)]">
        硬限制是絕對排除、永不推薦；軟限制不用事先設定，會從每次訂購與回饋自動學習（下方可手動微調），只影響排序、不能覆蓋硬限制。
      </p>
      <div className={panelCls}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100">
            <Ban size={18} />
          </span>
          <div>
            <h3 className="text-base font-black text-[var(--text)]">
              硬限制（一定不要吃）
            </h3>
            <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">
              含有硬限制的餐點絕對排除、永不推薦，也不能加入想吃清單；食材不明、無法確認不含硬限制的餐點預設不推薦，需你明確確認才可加入。
            </p>
          </div>
        </div>
        <HardLimitEditor
          options={data.hardLimitOptions}
          selected={hardLimits}
          onChange={setHardLimits}
        />
        <ChipGroup
          label="過敏原（同樣是硬限制）"
          description="明確含有者直接排除；資料不明者顯示警示，確認後才能加入想吃清單。"
          options={data.allergens}
          selected={allergens}
          onToggle={(v) => toggleIn(allergens, setAllergens, v)}
        />
        <div>
          <label htmlFor="dietary" className="mb-1.5 block text-sm font-bold text-[var(--text)]">
            飲食型態／禁忌
          </label>
          <input
            id="dietary"
            value={dietary}
            onChange={(e) => setDietary(e.target.value)}
            placeholder="例如：蛋奶素、清真、低醣"
            {...FIELDS.savePreferences.dietary}
            className={inputCls}
          />
        </div>
      </div>

      <div className={panelCls}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--accent-strong)]">
            <Heart size={18} />
          </span>
          <div>
            <h3 className="text-base font-black text-[var(--text)]">
              軟偏好（自動學習，可手動微調）
            </h3>
            <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">
              不用一開始設定：系統會依你每次訂購的喜好、接受/拒絕與滿意度學習。這裡是手動微調（不喜歡但可接受、喜歡的料理與口味、預算、份量），只調整推薦順序，不會排除餐點，也不能讓含硬限制的餐點變成可推薦。紀錄還少時先依 AI 網路分析附近真實店家推薦。
            </p>
          </div>
        </div>
        <ChipGroup
          label="喜歡的料理種類"
          options={data.cuisines}
          selected={cuisines}
          onToggle={(v) => toggleIn(cuisines, setCuisines, v)}
        />
        <ChipGroup
          label="喜歡的口味"
          options={data.flavorOptions}
          selected={flavors}
          onToggle={(v) => toggleIn(flavors, setFlavors, v)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="dislikes" className="mb-1.5 block text-sm font-bold text-[var(--text)]">
              不喜歡但可接受
            </label>
            <input
              id="dislikes"
              value={dislikes}
              onChange={(e) => setDislikes(e.target.value)}
              placeholder="例如：香菜、內臟（以頓號分隔）"
              {...FIELDS.savePreferences.dislikes}
              className={inputCls}
            />
            <p className="mt-1 text-xs text-[var(--dim)]">
              只降低推薦程度；一定不要吃的請放上面的硬限制。
            </p>
          </div>
          <div>
            <label htmlFor="budget" className="mb-1.5 block text-sm font-bold text-[var(--text)]">
              一餐預算上限（含外送費，NT$，預設 200）
            </label>
            <input
              id="budget"
              type="number"
              inputMode="numeric"
              min={0}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="預設 200，可修改"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="locations" className="mb-1.5 block text-sm font-bold text-[var(--text)]">
              常用餐地點
            </label>
            <input
              id="locations"
              value={locations}
              onChange={(e) => setLocations(e.target.value)}
              placeholder="例如：公司、家裡、學校（以頓號分隔）"
              className={inputCls}
            />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-bold text-[var(--text)]">
            份量偏好
          </legend>
          <div className="flex flex-wrap gap-2">
            {["", ...data.portionOptions].map((opt) => (
              <button
                key={opt || "不限"}
                type="button"
                aria-pressed={portion === opt}
                onClick={() => setPortion(opt)}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 ${
                  portion === opt
                    ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"
                }`}
              >
                {opt || "不限"}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-bold text-[var(--text)]">
            常用餐時間（用於預測今日用餐時間）
          </legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PERIOD_ORDER.map((period) => (
              <label key={period} className="block">
                <span className="mb-1 block text-xs text-[var(--dim)]">
                  {PERIOD_LABELS[period]}
                </span>
                <input
                  type="time"
                  aria-label={`${PERIOD_LABELS[period]}常用時間`}
                  value={mealTimes[period] ?? ""}
                  onChange={(e) =>
                    setMealTimes({
                      ...mealTimes,
                      [period]: e.target.value || null,
                    })
                  }
                  className={inputCls}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-bold text-[var(--text)]">
            預設付款方式（最後確認時帶入）
          </legend>
          {!paymentMethod && (
            <p className="mb-2 rounded-xl bg-amber-100 px-3 py-2.5 text-sm font-medium leading-relaxed text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
              付款方式尚未設定：訂購最後確認時會請你先選，我不會直接扣款。在這裡設定預設後，最後確認會自動帶入、仍可更改。
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {data.paymentMethodOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                aria-pressed={paymentMethod === opt}
                aria-label={`預設付款方式 ${opt}`}
                onClick={() =>
                  setPaymentMethod(paymentMethod === opt ? "" : opt)
                }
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

        <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
          <Toggle
            label="依天氣推薦"
            description="炎熱時偏好清爽餐點，寒冷或下雨時偏好熱食"
            checked={useWeather}
            onChange={setUseWeather}
          />
          <Toggle
            label="使用所在區域"
            description="顯示區域天氣並依距離排序；關閉後不再使用位置"
            checked={useLocation}
            onChange={setUseLocation}
          />
          <Toggle
            label="依歷史紀錄個人化"
            description="參考你過去的訂餐意圖來調整推薦與預測信心"
            checked={useHistory}
            onChange={setUseHistory}
          />
        </div>

        {notice && (
          <p role="status" className="text-sm font-medium text-[var(--accent-strong)]">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-[var(--coral)]">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50 sm:w-auto sm:px-8"
        >
          <Save size={16} /> {save.isPending ? "儲存中…" : "儲存偏好"}
        </button>
      </div>
      <LearnedPreferences data={data} />
    </div>
  );
}

export function NotifySettings({ data }: { data: Bootstrap }) {
  const queryClient = useQueryClient();
  const s = data.notifySettings;
  const [enabled, setEnabled] = useState(s.enabled);
  const [meals, setMeals] = useState(s.meals);
  const [dndStart, setDndStart] = useState(s.dndStart ?? "");
  const [dndEnd, setDndEnd] = useState(s.dndEnd ?? "");
  const [checkIntervalMinutes, setCheckIntervalMinutes] = useState(
    s.checkIntervalMinutes,
  );
  const [dailyLimit, setDailyLimit] = useState(s.dailyLimit);
  const [cooldownMinutes, setCooldownMinutes] = useState(s.cooldownMinutes);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showRegion, setShowRegion] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      api.saveNotifySettings({
        enabled,
        meals,
        dndStart: dndStart || null,
        dndEnd: dndEnd || null,
        checkIntervalMinutes,
        dailyLimit,
        cooldownMinutes,
      }),
    onSuccess: () => {
      setNotice("主動推薦設定已儲存。");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "儲存失敗"),
  });

  const setLocationMode = useMutation({
    mutationFn: (mode: "manual" | "off") => api.setLocationMode({ mode }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["weather"] });
      queryClient.invalidateQueries({ queryKey: ["prediction"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "設定失敗"),
  });

  const locationOff = data.preferences.locationMode === "off";

  return (
    <div className="space-y-4">
      <SectionTitle title="AI 主動推薦設定" />
      <div className={panelCls}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--accent-strong)]">
            <Bell size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <Toggle
              label="開啟主動推薦"
              description="預設開啟。在適當的時間、天氣與預測用餐時間，於對話中主動問你要不要吃飯並猜你想吃的餐點；下雨且在家、接近用餐或下午茶/晚餐前時段也會主動問。關閉後就不會主動詢問，對話裡會明說原因"
              checked={enabled}
              onChange={setEnabled}
            />
          </div>
        </div>
        <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs leading-relaxed text-[var(--dim)]">
          定期任務：系統每隔設定的間隔檢查一次條件（餐別時間依已儲存地區時區判定、天氣如下雨、在家情境、各餐別開關、勿擾、每日上限與冷卻）。符合條件且尚未確認你吃過這一餐時，在對話首屏跳出詢問卡（我吃過了／要叫外送／晚點再問）；未確認前會再次提醒，你確認吃過了、已訂餐或明確拒絕這一餐後才停止這一餐的詢問。沒開啟系統時，由 Muse 聊天的定期任務檢查並通知你。
        </p>

        <fieldset disabled={!enabled} className="space-y-1 disabled:opacity-50">
          <legend className="mb-1 text-sm font-bold text-[var(--text)]">
            各餐別通知時間
          </legend>
          {PERIOD_ORDER.map((period) => (
            <div
              key={period}
              className="flex items-center justify-between gap-3 py-1.5"
            >
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--text)]">
                <input
                  type="checkbox"
                  aria-label={`${PERIOD_LABELS[period]}通知`}
                  checked={meals[period].enabled}
                  onChange={(e) =>
                    setMeals({
                      ...meals,
                      [period]: { ...meals[period], enabled: e.target.checked },
                    })
                  }
                  className="h-5 w-5 accent-[var(--accent)]"
                />
                {PERIOD_LABELS[period]}
              </label>
              <input
                type="time"
                aria-label={`${PERIOD_LABELS[period]}通知時間`}
                value={meals[period].time}
                onChange={(e) =>
                  setMeals({
                    ...meals,
                    [period]: { ...meals[period], time: e.target.value },
                  })
                }
                className="rounded-xl bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
              />
            </div>
          ))}
        </fieldset>

        <fieldset disabled={!enabled} className="disabled:opacity-50">
          <legend className="mb-2 text-sm font-bold text-[var(--text)]">
            定期檢查排程
          </legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm text-[var(--text)]">
              檢查間隔
              <select
                aria-label="定期檢查間隔"
                value={checkIntervalMinutes}
                onChange={(e) => setCheckIntervalMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-[var(--surface)] px-3 py-2 text-sm ring-1 ring-[var(--border)]"
              >
                {[15, 30, 45, 60, 90, 120].map((m) => (
                  <option key={m} value={m}>
                    每 {m} 分鐘
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-[var(--text)]">
              每日詢問上限
              <select
                aria-label="每日主動詢問上限"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-[var(--surface)] px-3 py-2 text-sm ring-1 ring-[var(--border)]"
              >
                {[1, 2, 3, 4, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    每天最多 {n} 次
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-[var(--text)]">
              冷卻時間
              <select
                aria-label="主動詢問冷卻時間"
                value={cooldownMinutes}
                onChange={(e) => setCooldownMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-[var(--surface)] px-3 py-2 text-sm ring-1 ring-[var(--border)]"
              >
                {[0, 30, 60, 120, 180, 240].map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? "不冷卻" : `${m} 分鐘`}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
            下次檢查與今日已詢問次數會顯示在對話首屏的主動詢問卡上。未確認用餐的再次提醒遵守檢查間隔，不會連續轟炸；勿擾時間內不提醒。
          </p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-bold text-[var(--text)]">
            勿擾時間（此時段不發送主動推薦）
          </legend>
          <div className="flex items-center gap-2">
            <input
              type="time"
              aria-label="勿擾開始時間"
              value={dndStart}
              onChange={(e) => setDndStart(e.target.value)}
              className={inputCls}
            />
            <span className="text-[var(--dim)]">至</span>
            <input
              type="time"
              aria-label="勿擾結束時間"
              value={dndEnd}
              onChange={(e) => setDndEnd(e.target.value)}
              className={inputCls}
            />
          </div>
        </fieldset>

        {notice && (
          <p role="status" className="text-sm font-medium text-[var(--accent-strong)]">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-[var(--coral)]">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50 sm:w-auto sm:px-8"
        >
          <Save size={16} /> {save.isPending ? "儲存中…" : "儲存設定"}
        </button>
      </div>

      <div className={panelCls}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--accent-strong)]">
            <MapPin size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-[var(--text)]">位置授權管理</h3>
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              目前區域：
              {data.preferences.regionName ?? "尚未選擇"}
              {data.preferences.regionName &&
                `（${data.preferences.locationMode === "granted" ? "裝置定位授權" : locationOff ? "已關閉使用" : "手動選擇"}）`}
            </p>
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              開啟系統時會直接定位，並把定位結果設為你的目前位置，依所在區域查天氣、做預測與主動詢問。外送位置也依你每次的定位，不用先設定固定地址：每次開啟和訂購時都會重新定位，最後確認顯示定位到的地址請你確認門牌/樓層；定位被拒絕或失敗時，才請你手動選擇區域或輸入外送位置。不想定位的話，點「關閉位置使用」即可改為手動選擇。
              {data.preferences.currentAddress &&
                `這次定位到的地址：${data.preferences.currentAddress}（下次開啟或訂購會重新定位覆蓋）。`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowRegion((v) => !v)}
            aria-expanded={showRegion}
            className="rounded-xl bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            變更區域
          </button>
          {locationOff ? (
            <button
              type="button"
              onClick={() => setLocationMode.mutate("manual")}
              disabled={setLocationMode.isPending}
              className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              重新開啟位置使用
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setLocationMode.mutate("off")}
              disabled={setLocationMode.isPending}
              className="rounded-xl bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--coral)] ring-1 ring-[var(--border)] disabled:opacity-50"
            >
              關閉位置使用
            </button>
          )}
        </div>
        {showRegion && (
          <RegionPicker allowDeviceLocation onDone={() => setShowRegion(false)} />
        )}
      </div>
    </div>
  );
}
