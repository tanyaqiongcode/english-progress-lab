/**
 * 设置：学习档案（新用户初始化项）、14 天实验、数据与隐私。
 */

import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { Link } from "react-router-dom";
import { normalizeEnumValue, useLang } from "../lib/i18n";
import { clearAllData, currentStorage, exportBundle, parseImported } from "../lib/storage";
import { readNumberHistory } from "../lib/numbers";
import { readRecallState } from "../lib/recall";
import { BASE_SCHEDULE, scaledSchedule } from "../lib/trial";
import { RUBRIC_VERSION, type AssessmentRecord, type TrialConfig } from "../lib/types";
import { Button, Card, Field, SectionTitle, Select, inputCls } from "../components/ui";

const GOALS = ["obGoalsDaily", "obGoalsIelts", "obGoalsJob", "obGoalsBusiness", "obGoalsAcademic", "obGoalsGeneral"];
const ACCENTS = ["obAccentUS", "obAccentGB", "obAccentAU", "obAccentMix"];
const LEVELS = ["obLevelA1", "obLevelA2", "obLevelB1", "obLevelB2", "obLevelC1", "obLevelC2"];

export default function SettingsPage() {
  const { settings, updateSettings, trial, updateTrial, records, replaceRecords, clearDemoData, demoActive } = useStore();
  const { t, lang, setLang } = useLang();
  const [msg, setMsg] = useState("");
  const [importWarn, setImportWarn] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // 一次性迁移：旧版本把“中级 / 雅思备考 / 美音”这类翻译文本存为 value，
  // 切换中英后下拉匹配不到而重置。统一改存稳定枚举 key。
  useEffect(() => {
    updateSettings({
      currentLevel: normalizeEnumValue(settings.currentLevel, LEVELS),
      targetLevel: normalizeEnumValue(settings.targetLevel, LEVELS),
      accent: normalizeEnumValue(settings.accent, ACCENTS),
      goals: settings.goals.map((g) => normalizeEnumValue(g, GOALS)).filter((g) => GOALS.includes(g)),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(text: string) {
    setMsg(text);
    window.setTimeout(() => setMsg(""), 3000);
  }

  function doExport() {
    const bundle = exportBundle(records, settings, trial, {
      numberDrills: readNumberHistory(currentStorage()) as Record<string, unknown>,
      recallState: readRecallState(currentStorage()) as Record<string, unknown>,
    });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `english-progress-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function doImport(file: File) {
    try {
      const raw = JSON.parse(await file.text());
      const result = parseImported(raw);
      replaceRecords(mergeById(records, result.records));
      if (result.settings) updateSettings(result.settings);
      if (result.trial) updateTrial(result.trial as TrialConfig);
      // v1.1 备份包：随包恢复数字训练与延迟回忆状态
      if (result.numberDrills) currentStorage().setItem("epl.v1.numbers", JSON.stringify(result.numberDrills));
      if (result.recallState) currentStorage().setItem("epl.v1.recall", JSON.stringify(result.recallState));
      setImportWarn(result.warnings);
      flash(t("asImportOk", { n: result.records.length }));
    } catch (e) {
      setImportWarn([e instanceof Error ? e.message : String(e)]);
    }
  }

  const trialSchedule = scaledSchedule(trial.dailyMinutes);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-ink">{t("stTitle")}</h1>

      <Card className="p-5">
        <SectionTitle>{t("stLanguage")}</SectionTitle>
        <div className="flex gap-1.5" role="group" aria-label={t("stLanguage")}>
          {(["zh", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium ${
                lang === l ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
              }`}
            >
              {l === "zh" ? "中文" : "English"}
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle hint={settings.onboarded ? undefined : t("obSkip")}>{t("stOnboarding")}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("stCurrentLevel")}>
            <Select
              value={settings.currentLevel}
              onChange={(v) => updateSettings({ currentLevel: v })}
              options={[{ value: "", label: "–" }, ...LEVELS.map((k) => ({ value: k, label: t(k) }))]}
            />
          </Field>
          <Field label={t("stTargetLevel")}>
            <Select
              value={settings.targetLevel}
              onChange={(v) => updateSettings({ targetLevel: v })}
              options={[{ value: "", label: "–" }, ...LEVELS.map((k) => ({ value: k, label: t(k) }))]}
            />
          </Field>
          <Field label={t("stTargetBand")}>
            <Select
              value={settings.targetIeltsBand}
              onChange={(v) => updateSettings({ targetIeltsBand: v })}
              options={[
                { value: "", label: "–" },
                ...["4.5", "5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5", "9.0"].map((b) => ({ value: b, label: b })),
              ]}
            />
          </Field>
          <Field label={t("stExamDate")}>
            <input
              type="date"
              value={settings.examDate}
              onChange={(e) => updateSettings({ examDate: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label={t("stDailyMinutes")}>
            <Select
              value={String(settings.dailyMinutes)}
              onChange={(v) => {
                const n = Number(v) as 15 | 30 | 45 | 60 | 90;
                updateSettings({ dailyMinutes: n });
                updateTrial({ dailyMinutes: n });
              }}
              options={[15, 30, 45, 60, 90].map((n) => ({ value: String(n), label: `${n} ${t("commonMinutes")}` }))}
            />
          </Field>
          <Field label={t("stDifficulty")}>
            <Select
              value={settings.difficulty}
              onChange={(v) => updateSettings({ difficulty: v })}
              options={[
                { value: "", label: "–" },
                { value: t("obDiffEasy"), label: t("obDiffEasy") },
                { value: t("obDiffMedium"), label: t("obDiffMedium") },
                { value: t("obDiffHard"), label: t("obDiffHard") },
              ]}
            />
          </Field>
          <Field label={t("stGoals")}>
            <div className="flex flex-wrap gap-1.5">
              {GOALS.map((g) => {
                const v = g; // 存稳定枚举 key，渲染时再 t()
                const active = settings.goals.includes(v);
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateSettings({
                        goals: active ? settings.goals.filter((x) => x !== v) : [...settings.goals, v],
                      })
                    }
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
          <Field label={t("stAccent")}>
            <Select
              value={settings.accent}
              onChange={(v) => updateSettings({ accent: v })}
              options={[{ value: "", label: "–" }, ...ACCENTS.map((k) => ({ value: k, label: t(k) }))]}
            />
          </Field>
        </div>
        <div className="mt-4">
          <Button variant="ghost" onClick={() => { updateSettings({ onboarded: true }); flash(t("stSaved")); }}>
            {t("commonSave")}
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle hint={`rubric v${RUBRIC_VERSION}`}>{t("stTrial")}</SectionTitle>
        <label className="mb-3 flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={trial.joined}
            onChange={(e) =>
              updateTrial({ joined: e.target.checked, startDate: e.target.checked && !trial.startDate ? localToday() : trial.startDate })
            }
            className="h-4 w-4 accent-[#7897BB]"
          />
          {t("stTrialJoin")}
        </label>
        {trial.joined ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("stTrialStart")} hint="Day 1">
              <input
                type="date"
                value={trial.startDate ?? ""}
                onChange={(e) => updateTrial({ startDate: e.target.value || null })}
                className={inputCls}
              />
            </Field>
          </div>
        ) : null}
        <div className="mt-3 rounded-lg border border-line bg-page p-3.5">
          <p className="mb-2 text-xs font-medium text-ink2">
            {t("dashTodayTasks")}（{trial.dailyMinutes} {t("commonMinutes")}）
          </p>
          <ul className="space-y-1 text-sm">
            {trialSchedule.map((m) => (
              <li key={m.en} className="flex justify-between gap-3 text-ink">
                <span>{lang === "zh" ? m.zh : m.en}</span>
                <span className="shrink-0 text-ink2">{m.minutes} {t("commonMinutes")}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-ink2">
            90 min = {BASE_SCHEDULE.map((m) => m.minutes).join(" + ")}
          </p>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-ink2">
          <Link to="/placement" className="text-accent underline-offset-2 hover:underline">{t("liPlacementLink")}</Link>
        </p>
        <p className="mt-3 text-xs leading-relaxed text-ink2">{t("stTrialNote", { v: RUBRIC_VERSION })}</p>
      </Card>

      <Card className="p-5">
        <SectionTitle>{t("stData")}</SectionTitle>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="ghost" onClick={doExport}>{t("stExportJson")}</Button>
          <Button variant="ghost" onClick={() => fileRef.current?.click()}>{t("stImportJson")}</Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) await doImport(f);
              e.target.value = "";
            }}
          />
          {demoActive || records.some((r) => r.isDemo) ? (
            <Button variant="ghost" onClick={() => { clearDemoData(); flash(t("demoExit") + " ✓"); }}>
              {t("stClearDemo")}
            </Button>
          ) : null}
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm(t("stClearAllConfirm"))) {
                clearDemoData();
                clearAllData(); // records/settings/trial/demo/numbers/recall 全部键
                replaceRecords([]);
                updateSettings({ onboarded: true });
                updateTrial({ startDate: null, joined: false });
                flash("✓");
              }
            }}
          >
            {t("stClearAll")}
          </Button>
        </div>
        {importWarn.length > 0 ? (
          <ul className="mt-3 space-y-0.5 text-xs text-warn">
            {importWarn.slice(0, 8).map((w, i) => <li key={i}>⚠ {w}</li>)}
          </ul>
        ) : null}
        <ul className="mt-4 space-y-1.5 border-t border-line pt-3 text-xs leading-relaxed text-ink2">
          <li>· {t("disclaimerLocal")}</li>
          <li>· {t("stCacheWarn")}</li>
          <li>· {t("stMicNote")}</li>
        </ul>
      </Card>

      {msg ? <p className="text-sm text-ok">{msg}</p> : null}
    </div>
  );
}

function mergeById(existing: AssessmentRecord[], incoming: AssessmentRecord[]): AssessmentRecord[] {
  const byId = new Map(existing.map((r) => [r.id, r]));
  for (const r of incoming) byId.set(r.id, r);
  return [...byId.values()];
}

function localToday(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
