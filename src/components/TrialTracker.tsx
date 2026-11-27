/**
 * 14 格 Day Tracker（D1–D14 + Baseline/Midpoint/Final 状态行）。
 * 极简风格：细边框方块，完成日填充低饱和蓝、微条显示当日分数；
 * 测评日（D1/D7/D14）带暖色下划点。不做游戏化装饰。
 */

import type { TrialConfig } from "../lib/types";
import { trialDayStatuses } from "../lib/trial";
import { useLang } from "../lib/i18n";
import { Card, SectionTitle } from "./ui";

export function TrialTracker({
  trial,
  records,
}: {
  trial: TrialConfig;
  records: Array<{ assessmentDate: string; overall: number | null }>;
}) {
  const { t, lang } = useLang();
  const statuses = trialDayStatuses(trial, records);
  if (statuses.length === 0) return null;

  const checkpointScore = (idx: number): string => {
    const s = statuses[idx];
    return s.overall !== null ? s.overall.toFixed(1) : t("trackerPending");
  };

  return (
    <Card className="p-5">
      <SectionTitle hint={`D1 · D7 · D14 = ${t("trackerAssessmentDay")}`}>
        {t("trackerTitle")}
      </SectionTitle>

      <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(14,minmax(0,1fr))]">
        {statuses.map((s) => {
          const title = `D${s.day} · ${s.date} · ${
            s.state === "done"
              ? s.overall !== null
                ? `${s.overall.toFixed(1)}/100`
                : t("commonNoData")
              : s.state === "today"
                ? lang === "zh"
                  ? "今天"
                  : "Today"
                : s.state === "missed"
                  ? lang === "zh"
                    ? "已过"
                    : "Missed"
                  : lang === "zh"
                    ? "未到"
                    : "Upcoming"
          }`;
          return (
            <div
              key={s.day}
              title={title}
              aria-label={title}
              className={`flex flex-col items-center gap-1 rounded-md border py-1.5 text-[10px] leading-none ${
                s.state === "done"
                  ? "border-accent/60 bg-accent/15 text-accent"
                  : s.state === "today"
                    ? "border-accent bg-card text-accent ring-1 ring-accent/40"
                    : s.state === "missed"
                      ? "border-line bg-page text-ink2/50"
                      : "border-line bg-card text-ink2/60"
                }`}
            >
              <span className="font-medium">D{s.day}</span>
              <span
                className={`block h-[3px] w-3/5 overflow-hidden rounded-full ${
                  s.state === "done" ? "bg-accent/30" : "bg-line/60"
                }`}
              >
                {s.state === "done" ? (
                  <span
                    className="block h-full bg-accent"
                    style={{ width: s.overall !== null ? `${s.overall}%` : "100%", opacity: s.overall !== null ? 1 : 0.5 }}
                  />
                ) : null}
              </span>
              <span
                className={`h-[2px] w-2/5 rounded-full ${s.isCheckpoint ? "bg-warn/70" : "bg-transparent"}`}
                aria-hidden
              />
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-sm text-ink2">
        <span className="font-medium text-ink">{t("commonBaseline")}:</span> {checkpointScore(0)}
        <span className="mx-2 text-line">·</span>
        <span className="font-medium text-ink">{t("commonMidpoint")}:</span> {checkpointScore(6)}
        <span className="mx-2 text-line">·</span>
        <span className="font-medium text-ink">{t("commonFinal")}:</span> {checkpointScore(13)}
      </p>

      <p className="mt-2 text-[11px] leading-relaxed text-ink2">
        {t("stTrialNote", { v: "1.0" })}
      </p>
    </Card>
  );
}
