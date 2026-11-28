/**
 * 进步追踪：全部图表来自真实保存的数据。
 * 只有规则版本、学习行为、评估角色一致的记录之间才宣称变化幅度。
 */

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  BarChart,
  Bar,
  ReferenceLine,
} from "recharts";
import { useStore } from "../store";
import { currentStorage } from "../lib/storage";
import { readNumberHistory } from "../lib/numbers";
import { useLang } from "../lib/i18n";
import { DIMENSIONS, type AssessmentRecord } from "../lib/types";
import { trialCompletion, toLocalDateStr } from "../lib/trial";
import { progressComparison } from "../lib/progress";
import { readLs7Bridge } from "../lib/bridge";
import { Card, EmptyState, SectionTitle, Badge } from "../components/ui";

type RangeKey = 7 | 14 | 30 | 90 | 0;

export default function Progress() {
  const { records, trial } = useStore();
  const { t, lang } = useLang();
  const [range, setRange] = useState<RangeKey>(14);

  const filtered = useMemo(() => {
    if (range === 0) return records;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - range);
    const cutoffStr = toLocalDateStr(cutoff);
    return records.filter((r) => r.assessmentDate >= cutoffStr);
  }, [records, range]);

  const sorted = useMemo(
    () => [...filtered].sort((a, b) => a.assessmentDate.localeCompare(b.assessmentDate)),
    [filtered]
  );
  const scored = sorted.filter((r) => r.overall !== null);

  const trendData = scored.map((r) => ({
    date: r.assessmentDate.slice(5),
    overall: r.overall,
    complete: r.overallComplete,
  }));

  const radarRecord = useMemo(() => {
    const withDims = [...records]
      .sort((a, b) => a.assessmentDate.localeCompare(b.assessmentDate))
      .reverse()
      .find((r) => DIMENSIONS.some((d) => r.dimensionScores[d.id] !== null));
    return withDims ?? null;
  }, [records]);
  const radarData = radarRecord
    ? DIMENSIONS.filter((d) => radarRecord.dimensionScores[d.id] !== null).map((d) => ({
        dim: lang === "zh" ? d.zh : d.en.replace(" and ", " & "),
        score: radarRecord.dimensionScores[d.id] as number,
      }))
    : [];

  // 每日练习时长（仅统计填了时长的记录）
  const minutesByDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of filtered) {
      if (r.practiceMinutes && r.practiceMinutes > 0) {
        m.set(r.assessmentDate, (m.get(r.assessmentDate) ?? 0) + r.practiceMinutes);
      }
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, minutes]) => ({ date: date.slice(5), minutes }));
  }, [filtered]);
  const totalMinutes = filtered.reduce((a, r) => a + (r.practiceMinutes ?? 0), 0);

  // 基线 / 中期 / 最终 对比
  const phaseScores = (["baseline", "midpoint", "final"] as const)
    .map((type) => {
      const rs = sorted.filter((r) => r.assessmentType === type && r.overall !== null);
      return rs.length > 0 ? { type, record: rs[rs.length - 1] } : null;
    })
    .filter((x): x is { type: "baseline" | "midpoint" | "final"; record: AssessmentRecord } => x !== null);

  // 独立 vs 辅助
  const independent = sorted.filter((r) => r.assistanceStatus === "independent" && r.overall !== null);
  const assisted = sorted.filter((r) => r.assistanceStatus !== "independent" && r.overall !== null);
  const mean = (rs: AssessmentRecord[]) =>
    rs.length === 0 ? null : Math.round((rs.reduce((a, r) => a + (r.overall ?? 0), 0) / rs.length) * 10) / 10;
  const indVsAssisted = [
    { name: t("commonIndependent"), value: mean(independent), n: independent.length },
    { name: t("commonAssisted") + "*", value: mean(assisted), n: assisted.length },
  ];

  // 高频语法错误（来自导入/录入的纠正）
  const grammarFreq = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of filtered) {
      for (const g of r.grammarCorrections) m.set(g, (m.get(g) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [filtered]);

  // 同源数据桥：雅思听口站（ielts-listen-speak-7plus）的打卡/听写/定位数据（只读）
  const ls7 = useMemo(() => readLs7Bridge(currentStorage()), []);
  const numberHistory = useMemo(() => readNumberHistory(currentStorage()), []);
  const numberLatest = useMemo(() => {
    const dates = Object.keys(numberHistory).sort();
    const last = dates[dates.length - 1];
    if (!last) return null;
    const h = numberHistory[last];
    const pct = (x: { c: number; t: number }) => (x.t > 0 ? Math.round((x.c / x.t) * 100) : null);
    return { date: last, ind: pct(h.ind), asst: pct(h.asst) };
  }, [numberHistory]);

  const completion = trialCompletion(
    records.filter((r) => r.overall !== null).map((r) => r.assessmentDate),
    trial
  );

  const rangeOptions: Array<{ value: RangeKey; label: string }> = [
    { value: 7, label: t("pr7") },
    { value: 14, label: t("pr14") },
    { value: 30, label: t("pr30") },
    { value: 90, label: t("pr90") },
    { value: 0, label: t("prAll") },
  ];

  // 只有「本站无记录且 7plus 也无数据」才是真空状态——只有 7plus 数据的
  // 老用户点进进步页必须能看到桥接卡，不能被提前 return 吞掉。
  if (records.length === 0 && !ls7) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-ink">{t("prTitle")}</h1>
        <EmptyState title={t("commonNoData")} body={t("dashEmptyBody")} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-ink">{t("prTitle")}</h1>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("prFilter")}>
          {rangeOptions.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={range === o.value}
              onClick={() => setRange(o.value)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                range === o.value ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-ink2">{t("prDeltaNote")}</p>

      {trendData.length >= 2 ? (
        <Card className="p-5">
          <SectionTitle hint={`${trendData.length} ×`}>{t("prTrend")}</SectionTitle>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#737373" }} tickLine={false} axisLine={{ stroke: "#E5E5E5" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#737373" }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: "1px solid #E5E5E5", fontSize: 12 }}
                  formatter={(value) => [`${value}/100`, t("dashFinalScore")]}
                />
                <Line
                  type="monotone"
                  dataKey="overall"
                  stroke="#7897BB"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#7897BB" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <SectionTitle>{t("prTrend")}</SectionTitle>
          <p className="text-sm text-ink2">{t("prNeedMore")}</p>
        </Card>
      )}

      {ls7 ? (
        <Card className="p-5">
          <SectionTitle
            hint={
              <a
                href="https://tanyaqiongcode.github.io/ielts-listen-speak-7plus/practice.html"
                target="_blank"
                rel="noopener"
                className="text-accent hover:underline"
              >
                {t("bridgeOpen")}
              </a>
            }
          >
            {t("bridgeTitle")}
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-ink2">{t("bridgePlacement")}</p>
              <p className="mt-1 text-lg font-semibold text-ink">
                {ls7.placement ? `${ls7.placement.tier}` : "–"}
                <span className="ml-2 text-xs font-normal text-ink2">{ls7.placement?.date}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-ink2">{t("bridgeStreak")}</p>
              <p className="mt-1 text-lg font-semibold text-ink">
                {ls7.streak} {lang === "zh" ? "天" : "days"}
                {ls7.checkinToday ? (
                  <span className="ml-2 text-xs font-normal text-ink2">
                    {t("bridgeCheckinToday", { checked: ls7.checkinToday.checked, total: ls7.checkinToday.total })}
                  </span>
                ) : null}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink2">{t("bridgeDictationDays", { n: ls7.dictationDays })}</p>
              <p className="mt-1 text-lg font-semibold text-ink">
                {ls7.dictation.filter((d) => d.accuracy !== null).length} {lang === "zh" ? "个有效日" : "active days"}
              </p>
            </div>
          </div>
          {ls7.dictation.some((d) => d.accuracy !== null) ? (
            <div className="mt-4 h-36">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ls7.dictation.map((d) => ({ date: d.date.slice(5), accuracy: d.accuracy !== null ? Math.round(d.accuracy * 100) : null }))} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#737373" }} tickLine={false} axisLine={{ stroke: "#E5E5E5" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#737373" }} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E5E5E5", fontSize: 12 }} formatter={(value) => [`${value}%`, t("bridgeDictation")]} />
                  <Bar dataKey="accuracy" fill="#7897BB" radius={[3, 3, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
              <p className="mt-1 text-[11px] text-ink2">{t("bridgeDictation")}</p>
            </div>
          ) : null}
        </Card>
      ) : null}

      {numberLatest ? (
        <Card className="p-5">
          <SectionTitle hint={numberLatest.date}>{t("liNumAcc")}</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-page p-3 text-center">
              <p className="big-number text-2xl text-ink">{numberLatest.ind !== null ? `${numberLatest.ind}%` : "–"}</p>
              <p className="mt-1 text-xs text-ink2">{t("commonIndependent")}</p>
            </div>
            <div className="rounded-lg border border-line bg-page p-3 text-center">
              <p className="big-number text-2xl text-ink">{numberLatest.asst !== null ? `${numberLatest.asst}%` : "–"}</p>
              <p className="mt-1 text-xs text-ink2">{t("commonAssisted")}*</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink2">* {t("commonAssisted")}：{t("liNumHint")}</p>
        </Card>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2">
        {radarData.length >= 3 ? (
          <Card className="p-5">
            <SectionTitle hint={radarRecord?.assessmentDate}>{t("prRadar")}</SectionTitle>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="#E5E5E5" />
                  <PolarAngleAxis dataKey="dim" tick={{ fontSize: 10, fill: "#737373" }} />
                  <Radar dataKey="score" stroke="#7897BB" fill="#7897BB" fillOpacity={0.25} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E5E5E5", fontSize: 12 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        ) : (
          <Card className="p-5">
            <SectionTitle>{t("prRadar")}</SectionTitle>
            <p className="text-sm text-ink2">{t("prNeedMore")}</p>
          </Card>
        )}

        <Card className="p-5">
          <SectionTitle hint={phaseScores.length > 0 ? undefined : t("commonNoData")}>
            {t("prPhaseCompare")}
          </SectionTitle>
          {phaseScores.length > 0 ? (
            <ul className="space-y-3">
              {phaseScores.map(({ type, record }) => {
                const cmp = progressComparison(records, record);
                return (
                <li key={type}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-ink">{t(type === "baseline" ? "commonBaseline" : type === "midpoint" ? "commonMidpoint" : "commonFinal")}</span>
                    <span className="font-semibold text-ink">
                      {record.overall?.toFixed(1)}
                      <span className="text-xs font-normal text-ink2">/100 · {record.assessmentDate}</span>
                    </span>
                  </div>
                  {cmp.delta !== null && cmp.subject ? (
                    <p className={`mt-0.5 text-xs ${cmp.delta >= 0 ? "text-ok" : "text-warn"}`}>
                      {cmp.delta >= 0 ? "+" : ""}{cmp.delta.toFixed(1)} · {lang === "zh" ? cmp.subject.zh : cmp.subject.en}
                    </p>
                  ) : null}
                  <div className="scorebar mt-1.5">
                    <span style={{ width: `${record.overall}%` }} />
                  </div>
                </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink2">{t("prNeedMore")}</p>
          )}
          {completion.daysPlanned > 0 ? (
            <p className="mt-4 border-t border-line pt-3 text-sm text-ink2">
              {t("dashTrialProgress")}：{t("prTrialDone", { done: completion.daysDone, planned: completion.daysPlanned })}
            </p>
          ) : null}
        </Card>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-5">
          <SectionTitle hint={totalMinutes > 0 ? `${totalMinutes} ${t("commonMinutes")}` : t("commonNoData")}>
            {t("prDailyMinutes")}
          </SectionTitle>
          {minutesByDay.length > 0 ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={minutesByDay} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#737373" }} tickLine={false} axisLine={{ stroke: "#E5E5E5" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#737373" }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E5E5E5", fontSize: 12 }} />
                  <Bar dataKey="minutes" fill="#7897BB" radius={[3, 3, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-ink2">{t("commonNoData")}</p>
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle>{t("prIndVsAssisted")}</SectionTitle>
          {indVsAssisted.some((x) => x.value !== null) ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={indVsAssisted} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#737373" }} tickLine={false} axisLine={{ stroke: "#E5E5E5" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#737373" }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E5E5E5", fontSize: 12 }} />
                  <ReferenceLine y={mean(independent) ?? 0} stroke="#E5E5E5" strokeDasharray="4 4" />
                  <Bar dataKey="value" fill="#7897BB" radius={[3, 3, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-ink2">{t("commonNoData")}</p>
          )}
          <p className="mt-2 text-xs leading-relaxed text-ink2">
            * {t("commonAssisted")}：{t("commonReadingAloud")} / {t("commonImmediateRep")} / {t("commonDelayedRecall")}
          </p>
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle>{t("prGrammarFreq")}</SectionTitle>
        {grammarFreq.length > 0 ? (
          <ul className="space-y-1.5 text-sm">
            {grammarFreq.map(([text, n]) => (
              <li key={text} className="flex items-center justify-between gap-3 border-b border-line/50 pb-1.5 last:border-0">
                <span className="text-ink">{text}</span>
                <Badge tone={n >= 3 ? "warn" : "neutral"}>×{n}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink2">{t("prGrammarEmpty")}</p>
        )}
        <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink2">{t("prV11Note")}</p>
      </Card>
    </div>
  );
}
