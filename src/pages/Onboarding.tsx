/**
 * 新用户引导：三步设置（目标 / 口音 / 14 天计划），可跳过。
 * 不做长注册流程；没有账号体系，一切本地优先。
 */

import { useState } from "react";
import { useStore } from "../store";
import { Link } from "react-router-dom";
import { useLang } from "../lib/i18n";
import type { UiLanguage } from "../lib/types";
import { Button, Card, Field, Select } from "../components/ui";

const GOALS = ["obGoalsDaily", "obGoalsIelts", "obGoalsJob", "obGoalsBusiness", "obGoalsAcademic", "obGoalsGeneral"];
const ACCENTS = ["obAccentUS", "obAccentGB", "obAccentAU", "obAccentMix"];
const LEVELS = ["obLevelA1", "obLevelA2", "obLevelB1", "obLevelB2", "obLevelC1", "obLevelC2"];

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const { updateSettings, trial, updateTrial } = useStore();
  const { t, lang, setLang } = useLang();
  const [step, setStep] = useState(1);
  const [goals, setGoals] = useState<string[]>([]);
  const [accent, setAccent] = useState("");
  const [level, setLevel] = useState("");
  const [minutes, setMinutes] = useState<15 | 30 | 45 | 60 | 90>(90);
  const [joinTrial, setJoinTrial] = useState(true);

  function finish() {
    updateSettings({
      goals,
      accent,
      currentLevel: level,
      dailyMinutes: minutes,
      onboarded: true,
    });
    if (joinTrial) {
      const d = new Date();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      updateTrial({ joined: true, startDate: `${d.getFullYear()}-${mm}-${dd}`, dailyMinutes: minutes });
    } else {
      updateTrial({ joined: false, startDate: trial.startDate, dailyMinutes: minutes });
    }
    onDone();
  }

  return (
    <div className="mx-auto max-w-lg space-y-5 py-4">
      <div className="text-center">
        <p className="text-sm font-semibold text-accent">English Progress Lab</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">{t("obTitle")}</h1>
        <p className="mt-1 text-xs text-ink2">{t("obStep", { n: step })}</p>
      </div>

      <Card className="space-y-5 p-6">
        {step === 1 ? (
          <>
            <Field label={t("stCurrentLevel")}>
              <Select value={level} onChange={setLevel} options={[{ value: "", label: "–" }, ...LEVELS.map((k) => ({ value: k, label: t(k) }))]} />
            </Field>
            <Field label={t("stGoals")}>
              <div className="flex flex-wrap gap-1.5">
                {GOALS.map((g) => {
                  const v = g; // 存稳定枚举 key，渲染时再 t()
                  const active = goals.includes(v);
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setGoals(active ? goals.filter((x) => x !== v) : [...goals, v])}
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        active ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                      }`}
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
            </Field>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Field label={t("stAccent")}>
              <div className="flex flex-wrap gap-1.5">
                {ACCENTS.map((a) => {
                  const v = a; // 存稳定枚举 key，渲染时再 t()
                  return (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={accent === v}
                      onClick={() => setAccent(v)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        accent === v ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                      }`}
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label={t("stDailyMinutes")}>
              <div className="flex flex-wrap gap-1.5">
                {([15, 30, 45, 60, 90] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={minutes === n}
                    onClick={() => setMinutes(n)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${
                      minutes === n ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                    }`}
                  >
                    {n} {t("commonMinutes")}
                  </button>
                ))}
              </div>
            </Field>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={joinTrial}
                onChange={(e) => setJoinTrial(e.target.checked)}
                className="h-4 w-4 accent-[#7897BB]"
              />
              {t("stTrialJoin")}
            </label>
            <p className="text-xs leading-relaxed text-ink2">{t("stTrialNote", { v: "1.0" })}</p>
            <p className="text-xs leading-relaxed text-ink2">
              <Link to="/placement" className="text-accent underline-offset-2 hover:underline">{t("liPlacementLink")}</Link>
            </p>
            <div className="flex gap-1.5" role="group" aria-label={t("stLanguage")}>
              {(["zh", "en"] as const).map((l: UiLanguage) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={lang === l}
                  onClick={() => setLang(l)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    lang === l ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                  }`}
                >
                  {l === "zh" ? "中文界面" : "English UI"}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            // 跳过也要记住：否则刷新或退出演示后会再次弹出引导
            updateSettings({ onboarded: true });
            onDone();
          }}
          className="text-sm text-ink2 underline-offset-2 hover:underline"
        >
          {t("obSkip")}
        </button>
        <div className="flex gap-2">
          {step > 1 ? (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              ←
            </Button>
          ) : null}
          <Button onClick={() => (step < 3 ? setStep(step + 1) : finish())}>
            {step < 3 ? "→" : t("dashStartPractice")}
          </Button>
        </div>
      </div>
      <p className="text-center text-xs text-ink2">{t("disclaimerLocal")}</p>
    </div>
  );
}
