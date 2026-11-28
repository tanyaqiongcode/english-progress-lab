/**
 * Dashboard：当前水平、短板、今日任务、14 天进度。
 * 新用户（无记录）显示空状态并引导基线测试；演示数据绝不自动加载。
 */

import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../lib/i18n";
import { progressComparison } from "../lib/progress";
import { currentTrainingDay, scaledSchedule, phaseOf, trialCompletion } from "../lib/trial";
import { DIMENSIONS } from "../lib/types";
import { OverallPanel, DimensionRows } from "../components/ScoreDisplay";
import { TrialTracker } from "../components/TrialTracker";
import { DIMENSION_PRESCRIPTION } from "../lib/playbook";
import { collectRecallDue, markRecallActivated, readRecallState } from "../lib/recall";
import { currentStorage } from "../lib/storage";
import { Button, Card, EmptyState, SectionTitle, Badge } from "../components/ui";

export default function Dashboard() {
  const { records, trial, loadDemoData, demoActive } = useStore();
  const { t, lang } = useLang();

  const today = new Date();
  const sorted = [...records].sort((a, b) => a.assessmentDate.localeCompare(b.assessmentDate));
  const latest = sorted[sorted.length - 1] ?? null;
  const day = currentTrainingDay(trial, today);
  const completion = trialCompletion(
    records.filter((r) => r.overall !== null).map((r) => r.assessmentDate),
    trial,
    today
  );

  const dateLine = today.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (!latest) {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-sm text-ink2">{dateLine}</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">{t("dashHello")}</h1>
        </div>
        <EmptyState
          title={t("dashEmptyTitle")}
          body={t("dashEmptyBody")}
          actions={
            <>
              <Link to="/assessment">
                <Button>{t("dashStartBaseline")}</Button>
              </Link>
              <Button
                variant="ghost"
                onClick={() => {
                  loadDemoData();
                }}
              >
                {t("dashLoadDemo")}
              </Button>
            </>
          }
        />
        <Card className="p-4 text-xs leading-relaxed text-ink2">
          <p className="font-medium text-ink">{t("slogan")}</p>
          <p className="mt-1">{t("disclaimerLocal")}</p>
        </Card>
      </div>
    );
  }

  // 与上一次可比测评比较：口径由 lib/progress.ts 统一（三页共用）
  const comparison = progressComparison(records, latest);
  const delta = comparison.delta;
  const deltaSubject = comparison.subject;

  // 主要短板 = 最新记录中最低分维度（需 ≥2 个已评估维度才有意义）
  const assessedDims = DIMENSIONS.filter((d) => latest.dimensionScores[d.id] !== null);
  const weakest =
    assessedDims.length >= 2
      ? assessedDims.reduce((min, d) =>
          (latest.dimensionScores[d.id] as number) < (latest.dimensionScores[min.id] as number) ? d : min
        )
      : null;

  const prescription = weakest ? DIMENSION_PRESCRIPTION[weakest.id] : null;
  const schedule = scaledSchedule(trial.dailyMinutes);

  // 延迟回忆队列（+1/+3/+7 天三阶，epl.v1.recall）
  const [recallVersion, setRecallVersion] = useState(0);
  const [demoHiddenRecall, setDemoHiddenRecall] = useState<string[]>([]);
  const dueRecall = useMemo(
    () =>
      collectRecallDue(
        records,
        readRecallState(currentStorage()),
        today,
        demoActive ? new Set(demoHiddenRecall) : undefined
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [records, recallVersion, demoActive, demoHiddenRecall]
  );
  const [revealedRecall, setRevealedRecall] = useState<string[]>([]);
  function activateRecall(key: string, stage: 1 | 3 | 7) {
    // 演示模式的激活只记内存（不污染真实 recall 状态）
    if (!demoActive) markRecallActivated(currentStorage(), key, stage);
    setDemoHiddenRecall((prev) => (demoActive ? [...prev, key] : prev));
    setRecallVersion((v) => v + 1);
    setRevealedRecall((prev) => prev.filter((k) => k !== key));
  }
  const phase = day ? phaseOf(day) : null;
  const typeName =
    latest.assessmentType === "baseline"
      ? t("commonBaseline")
      : latest.assessmentType === "midpoint"
        ? t("commonMidpoint")
        : latest.assessmentType === "final"
          ? t("commonFinal")
          : t("commonPractice");

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink2">{dateLine}</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">{t("dashTitle")}</h1>
          <p className="mt-1 text-sm text-ink2">
            {day ? t("dashDayCounter", { n: day, done: completion.daysDone }) : t("dashTrainDays", { n: completion.daysDone })}
            {/* 阶段名与测评类型同名时只显示一次 */}
            {[
              phase ? (lang === "zh" ? phase.phaseZh : phase.phaseEn) : null,
              typeName,
            ]
              .filter((x, i, arr) => x !== null && arr.indexOf(x) === i)
              .map((x) => ` · ${x}`)
              .join("")}
          </p>
        </div>
        {latest.isDemo ? <Badge tone="warn">{t("commonDemo")}</Badge> : null}
      </div>

      <Card className="p-5 sm:p-7">
        <OverallPanel record={latest} delta={delta} deltaSubject={deltaSubject} embedded />
        <div className="mt-5 border-t border-line pt-1">
          <DimensionRows record={latest} />
        </div>
      </Card>

      {trial.joined ? (
        <TrialTracker trial={trial} records={records} />
      ) : null}

      {weakest && prescription ? (
        <Card className="p-5">
          <SectionTitle>{t("dashWeaknessAndNext")}</SectionTitle>
          <p className="text-sm leading-relaxed text-ink">
            {lang === "zh" ? `${weakest.zh}（${weakest.en}）` : weakest.en}
            <span className="ml-2 font-semibold text-warn">
              {latest.dimensionScores[weakest.id]}/100
            </span>
          </p>
          {latest.dimensionDetails?.[weakest.id]?.suggestion ? (
            <p className="mt-1.5 text-xs leading-relaxed text-ink2">
              {latest.dimensionDetails[weakest.id]!.suggestion}
            </p>
          ) : null}
          <p className="mt-2.5 text-sm">
            <span className="text-ink2">{t("dashPrescription", { name: lang === "zh" ? prescription.label.zh : prescription.label.en })} </span>
            <Link to={`/playbook?sec=${prescription.anchor}`} className="text-accent underline-offset-2 hover:underline">
              {lang === "zh" ? "训练指南" : "Playbook"} →
            </Link>
            <span className="text-line"> · </span>
            <Link to={prescription.tool} className="text-accent underline-offset-2 hover:underline">
              {prescription.tool === "/listening" ? t("navListening") : t("navSpeaking")} →
            </Link>
          </p>
        </Card>
      ) : null}

      {dueRecall.length > 0 ? (
        <Card className="p-5">
          <SectionTitle hint={t("recallHint")}>{t("recallTitle")}</SectionTitle>
          <ul className="space-y-2.5">
            {dueRecall.slice(0, 6).map((item) => {
              const revealedItem = revealedRecall.includes(item.key);
              return (
                <li key={item.key} className="rounded-lg border border-line bg-page p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink line-through decoration-warn/60">{item.wrong}</span>
                    <Badge tone="neutral">
                      {item.kind === "grammar" ? (lang === "zh" ? "语法" : "Grammar") : lang === "zh" ? "词汇" : "Vocab"} · {t("recallStage", { stage: item.stage })}
                    </Badge>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    {revealedItem ? (
                      <span className="text-sm font-medium text-ok">{item.right}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRevealedRecall((prev) => [...prev, item.key])}
                        className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium text-accent"
                      >
                        {t("recallReveal")}
                      </button>
                    )}
                    {revealedItem ? (
                      <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => activateRecall(item.key, item.stage)}>
                        {t("recallActivate")}
                      </Button>
                    ) : null}
                    <Link to={`/reports/${item.recordId}`} className="text-xs text-ink2 underline-offset-2 hover:underline">
                      {lang === "zh" ? "出处" : "source"}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          {dueRecall.length > 6 ? <p className="mt-2 text-xs text-ink2">+{dueRecall.length - 6}…</p> : null}
        </Card>
      ) : null}

      <Card className="p-5">
        <SectionTitle hint={trial.dailyMinutes + " " + t("commonMinutes")}>
          {t("dashTodayTasks")}
        </SectionTitle>
        {trial.joined && day ? (
          <ul className="space-y-1.5 text-sm text-ink">
            {schedule.map((m) => (
              <li key={m.en} className="flex justify-between gap-3">
                <span>{lang === "zh" ? m.zh : m.en}</span>
                <span className="shrink-0 text-ink2">{m.minutes} {t("commonMinutes")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm leading-relaxed text-ink2">
            {t("dashJoinTrial")} ·{" "}
            <Link to="/settings" className="text-accent underline-offset-2 hover:underline">
              {t("navSettings")}
            </Link>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to={weakest?.id === "listening" ? "/listening" : "/speaking"}>
            <Button>{t("dashStartPractice")}</Button>
          </Link>
          <Link to="/assessment">
            <Button variant="ghost">{t("asAssessEntry")}</Button>
          </Link>
          <Link to={`/card?id=${latest.id}`}>
            <Button variant="ghost">{t("dashOpenShareCard")}</Button>
          </Link>
          <Link to={`/reports/${latest.id}`}>
            <Button variant="ghost">{t("dashOpenReport")}</Button>
          </Link>
        </div>
      </Card>


    </div>
  );
}
