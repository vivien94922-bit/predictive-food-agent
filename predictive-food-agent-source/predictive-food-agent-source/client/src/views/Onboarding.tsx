import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, Check, Sparkles } from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";
import { api } from "../api";
import { ChipGroup, HardLimitEditor } from "../components";
import type { Bootstrap } from "../lib";

const FIELDS = actionFields<typeof Actions>();

const inputCls =
  "w-full rounded-xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]";

/**
 * Starting setup asks ONLY hard limits (user decision, 2026-12-18:
 * 「軟限制不要一開始設定」). Soft preferences are learned from each
 * order, accept/reject feedback and post-meal satisfaction; while the
 * record is still thin, recommendations use AI network analysis over
 * live nearby shops and say so. No dish is recommended before the hard
 * limits are confirmed.
 */
export function Onboarding({ data }: { data: Bootstrap }) {
  const queryClient = useQueryClient();
  const p = data.preferences;
  const [hardLimits, setHardLimits] = useState<string[]>(p.hardLimits);
  const [allergens, setAllergens] = useState<string[]>(p.allergens);
  const [dietary, setDietary] = useState(p.dietary);
  const [noHardLimits, setNoHardLimits] = useState(false);
  const [error, setError] = useState("");

  const toggleIn = (
    list: string[],
    setList: (v: string[]) => void,
    value: string,
  ) =>
    setList(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value],
    );

  const complete = useMutation({
    mutationFn: () =>
      api.completeOnboarding({
        hardLimits,
        allergens,
        dietary: dietary.trim(),
        // Soft limits are not set at onboarding; the server stores them
        // empty and learns them from orders/feedback instead.
        cuisines: [],
        dislikes: "",
        flavorPreferences: [],
        budget: null,
        portion: "",
      }),
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["prediction"] });
      queryClient.invalidateQueries({ queryKey: ["proactive"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "起始設定儲存失敗，請再試一次"),
  });

  const submit = () => {
    if (hardLimits.length === 0 && allergens.length === 0 && !noHardLimits) {
      setError(
        "請先設定硬限制；如果真的沒有，請勾選「我沒有硬限制」再繼續。",
      );
      return;
    }
    complete.mutate();
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6">
      <p className="text-sm font-bold text-[var(--accent-strong)]">
        起始設定（只設定硬限制）
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
        只需要先告訴我你一定不要吃的。軟限制不用一開始設定：我會依照你每次訂購的喜好、接受/拒絕與吃完滿意度自動學習偏好；紀錄還少時，先依
        AI 網路分析附近真實店家（評分、距離、CP 值、天氣、餐別）推薦，訂幾次後會越來越懂你。完成前我不會先推薦任何餐點。
      </p>

      <section className="mt-5 space-y-5 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100">
            <Ban size={18} />
          </span>
          <div>
            <h2 className="text-lg font-black text-[var(--text)]">
              硬限制（一定不要吃）
            </h2>
            <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">
              含有硬限制的餐點會絕對排除、永不推薦，也不能加入想吃清單；食材不明、無法確認不含硬限制的餐點預設不推薦，要你明確確認才可加入。之後學到的軟偏好不能覆蓋硬限制。
            </p>
            {p.hardLimits.length > 0 && (
              <p className="mt-1.5 text-sm font-medium text-[var(--text)]">
                已先幫你填入目前的硬限制，請確認或修改：
              </p>
            )}
          </div>
        </div>

        <HardLimitEditor
          options={data.hardLimitOptions}
          selected={hardLimits}
          onChange={(v) => {
            setHardLimits(v);
            if (v.length > 0) setNoHardLimits(false);
          }}
        />

        <ChipGroup
          label="過敏原（同樣是硬限制）"
          description="明確含有者直接排除；資料不明者顯示警示，確認後才能加入想吃清單。"
          options={data.allergens}
          selected={allergens}
          onToggle={(v) => toggleIn(allergens, setAllergens, v)}
        />

        <div>
          <label
            htmlFor="onboarding-dietary"
            className="mb-1.5 block text-sm font-bold text-[var(--text)]"
          >
            飲食型態／禁忌（選填）
          </label>
          <input
            id="onboarding-dietary"
            value={dietary}
            onChange={(e) => setDietary(e.target.value)}
            placeholder="例如：蛋奶素、清真"
            {...FIELDS.completeOnboarding.dietary}
            className={inputCls}
          />
        </div>

        {hardLimits.length === 0 && allergens.length === 0 && (
          <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm font-medium text-[var(--text)]">
            <input
              type="checkbox"
              aria-label="我沒有硬限制"
              checked={noHardLimits}
              onChange={(e) => setNoHardLimits(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            我沒有硬限制，什麼都可以吃（之後可在偏好頁再新增）
          </label>
        )}

        <p className="flex items-start gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text)]">
          <Sparkles
            size={16}
            className="mt-0.5 shrink-0 text-[var(--accent-strong)]"
          />
          軟偏好之後自動學：喜歡的料理、口味、份量、飲料甜度等，都從你的訂購與回饋學習，學到的內容可在偏好頁查看、修改或刪除，不用現在填。
        </p>

        {error && (
          <p role="alert" className="text-sm text-[var(--coral)]">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={complete.isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
        >
          <Check size={16} />
          {complete.isPending ? "儲存中…" : "確認硬限制，開始對話"}
        </button>
      </section>
    </div>
  );
}
