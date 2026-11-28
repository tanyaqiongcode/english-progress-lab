/**
 * 历史报告：列表 + 单条详情。
 * 导出均为真实功能：复制文本 / 打印存 PDF / Word(.doc) / PNG 评分卡 / 分享卡页。
 */

import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useStore } from "../store";
import { useLang } from "../lib/i18n";
import { RUBRIC_VERSION, type AssessmentRecord } from "../lib/types";
import { ieltsSpeakingDisplay } from "../lib/scoring";
import { progressComparison } from "../lib/progress";
import { buildBilingualTextReport, buildTextReport, buildExecSummary, exportWord, limitationsOf } from "../lib/report";
import { DimensionRows, OverallPanel } from "../components/ScoreDisplay";
import { Badge, Button, Card, EmptyState, SectionTitle } from "../components/ui";

const ASSIST_KEY: Record<string, string> = {
  independent: "commonIndependent",
  assisted: "commonAssisted",
  reading_aloud: "commonReadingAloud",
  immediate_repetition: "commonImmediateRep",
  delayed_recall: "commonDelayedRecall",
};

const TYPE_KEY: Record<string, string> = {
  baseline: "commonBaseline",
  midpoint: "commonMidpoint",
  final: "commonFinal",
  practice: "commonPractice",
};

export default function Reports() {
  const { records, deleteRecord } = useStore();
  const { t, lang } = useLang();
  const { id } = useParams();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [viewLang, setViewLang] = useState<"zh" | "en" | "bi">(lang === "en" ? "en" : "zh");


  const sorted = useMemo(
    () => [...records].sort((a, b) => (b.assessmentDate + b.createdAt).localeCompare(a.assessmentDate + a.createdAt)),
    [records]
  );
  const current: AssessmentRecord | null = id ? (sorted.find((r) => r.id === id) ?? null) : null;

  async function copyReport() {
    const text = reportText;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 3000);
  }

  if (records.length === 0) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-ink">{t("rpTitle")}</h1>
        <EmptyState
          title={t("rpEmpty")}
          body={t("dashEmptyBody")}
          actions={
            <Link to="/assessment">
              <Button>{t("dashStartBaseline")}</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (!current) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-ink">{t("rpTitle")}</h1>
        <ul className="space-y-2.5">
          {sorted.map((r) => (
            <li key={r.id}>
              <Link
                to={`/reports/${r.id}`}
                className="block rounded-card border border-line bg-card p-4 transition-colors hover:border-accent"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm text-ink">
                    {r.assessmentDate}
                    <span className="ml-2 text-xs text-ink2">
                      {t(TYPE_KEY[r.assessmentType] ?? "commonPractice")} · {t(ASSIST_KEY[r.assistanceStatus] ?? "commonIndependent")}
                      {r.trainingDay ? ` · ${t("commonDay", { n: r.trainingDay })}/14` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {r.isDemo ? <Badge tone="warn">{t("commonDemo")}</Badge> : null}
                    <span className="big-number text-xl text-ink">
                      {r.overall !== null ? r.overall.toFixed(1) : "–"}
                      <span className="text-xs font-normal text-ink2">/100</span>
                    </span>
                  </span>
                </div>
                <div className="scorebar mt-2.5">
                  <span style={{ width: `${r.overall ?? 0}%` }} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const r = current;
  const ielts = ieltsSpeakingDisplay(r.ieltsSpeaking);
  const limits = limitationsOf(r, lang);
  // 与 Dashboard / 进步页同一套可比口径（lib/progress.ts）
  const comparison = progressComparison(records, r);
  const execLines = buildExecSummary(r, comparison, lang);
  const reportText = viewLang === "bi" ? buildBilingualTextReport(r, comparison) : buildTextReport(r, viewLang, comparison);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2 no-print">
        <button type="button" onClick={() => navigate("/reports")} className="text-sm text-accent">
          ← {t("rpTitle")}
        </button>
        <Link to={`/assessment?edit=${r.id}`}>
          <Button variant="ghost" className="!px-3 !py-1.5 text-xs">{t("rpEdit")}</Button>
        </Link>
        <Button
          variant="danger"
          className="!px-3 !py-1.5 text-xs"
          onClick={() => {
            if (window.confirm(t("rpDeleteConfirm"))) {
              deleteRecord(r.id);
              navigate("/reports");
            }
          }}
        >
          {t("commonDelete")}
        </Button>
      </div>

      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">{t("rpDailyReview")}</h1>
        <p className="mt-1 text-sm text-ink2">
          {r.assessmentDate} · {t(TYPE_KEY[r.assessmentType] ?? "commonPractice")} · {t(ASSIST_KEY[r.assistanceStatus] ?? "commonIndependent")}
          {r.trainingDay ? ` · ${t("commonDayOf14", { n: r.trainingDay })}` : ""} · rubric v{r.rubricVersion}
          {r.practiceMinutes ? ` · ${r.practiceMinutes} ${t("commonMinutes")}` : ""}
        </p>
        {r.isDemo ? (
          <div className="mt-2">
            <Badge tone="warn">{t("commonDemo")}</Badge>
          </div>
        ) : null}
      </div>

      <Card className="p-5">
        <SectionTitle>{t("rpExecSummary")}</SectionTitle>
        <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed text-ink">
          {execLines.map((line, i) => <li key={i}>{line}</li>)}
        </ul>
      </Card>

      <Card className="p-5 sm:p-7">
        <OverallPanel record={r} delta={comparison.delta} deltaSubject={comparison.subject} scoreLabel={t("dashFinalScore")} embedded />
        <div className="mt-5 border-t border-line pt-1">
          <DimensionRows record={r} />
        </div>
      </Card>

      {ielts.label ? (
        <Card className="p-5">
          <SectionTitle>{t("rpIelts")}</SectionTitle>
          <p className="big-number text-3xl text-ink">
            {ielts.label}
            {!ielts.complete ? <span className="ml-2 align-middle text-xs font-normal text-ink2">{t("dashProvisional")}</span> : null}
          </p>
          <p className="mt-1 text-xs text-ink2">{t("disclaimerIelts")}</p>
        </Card>
      ) : null}

      {r.ieltsListening ? (
        <Card className="p-5">
          <SectionTitle>{t("rpListening")}</SectionTitle>
          <p className="text-sm text-ink">
            {r.ieltsListening.correct}/40 → <span className="font-semibold">band {r.ieltsListening.band.toFixed(1)}</span>
            <span className="ml-2 text-xs text-ink2">({t("rpLimitationManual")})</span>
          </p>
        </Card>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2">
        {r.strengths.length > 0 ? (
          <Card className="p-5">
            <SectionTitle>{t("rpStrengths")}</SectionTitle>
            <ul className="list-inside list-disc space-y-1 text-sm text-ink">
              {r.strengths.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </Card>
        ) : null}
        {r.weaknesses.length > 0 ? (
          <Card className="p-5">
            <SectionTitle>{t("rpWeaknesses")}</SectionTitle>
            <ul className="list-inside list-disc space-y-1 text-sm text-ink">
              {r.weaknesses.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </Card>
        ) : null}
        {r.grammarCorrections.length > 0 ? (
          <Card className="p-5">
            <SectionTitle>{t("rpCorrections")}</SectionTitle>
            <ul className="space-y-1 text-sm text-ink">
              {r.grammarCorrections.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </Card>
        ) : null}
        {r.vocabularyRecommendations.length > 0 ? (
          <Card className="p-5">
            <SectionTitle>{t("rpVocab")}</SectionTitle>
            <ul className="space-y-1 text-sm text-ink">
              {r.vocabularyRecommendations.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </Card>
        ) : null}
      </div>

      {(r.improvementSuggestions?.length ?? 0) > 0 ? (
        <Card className="p-5">
          <SectionTitle>{t("rpImprovement")}</SectionTitle>
          <ul className="list-inside list-disc space-y-1 text-sm text-ink">
            {r.improvementSuggestions!.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </Card>
      ) : null}
      {(r.nextSessionPlan?.length ?? 0) > 0 ? (
        <Card className="p-5">
          <SectionTitle>{t("rpNextSession")}</SectionTitle>
          <ul className="list-inside list-disc space-y-1 text-sm text-ink">
            {r.nextSessionPlan!.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </Card>
      ) : null}
      {r.transcript ? (
        <Card className="p-5">
          <SectionTitle>{t("rpTranscript")}</SectionTitle>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{r.transcript}</p>
        </Card>
      ) : null}
      {r.improvedAnswer ? (
        <Card className="p-5">
          <SectionTitle>{t("rpImprovedAnswer")}</SectionTitle>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{r.improvedAnswer}</p>
        </Card>
      ) : null}
      {(r.assessmentLimitations?.length ?? 0) > 0 ? (
        <Card className="p-5">
          <SectionTitle>{t("rpAssessLimitations")}</SectionTitle>
          <ul className="list-inside list-disc space-y-1 text-sm text-warn">
            {r.assessmentLimitations!.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </Card>
      ) : null}
      {r.notes ? (
        <Card className="p-5">
          <SectionTitle>{t("asNotes")}</SectionTitle>
          <p className="text-sm leading-relaxed text-ink2">{r.notes}</p>
        </Card>
      ) : null}

      {limits.length > 0 ? (
        <Card className="border-warn/30 p-5">
          <SectionTitle>{t("rpLimitations")}</SectionTitle>
          <ul className="list-inside list-disc space-y-1 text-sm text-warn">
            {limits.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </Card>
      ) : null}

      <Card className="p-5 no-print">
        <SectionTitle
          hint={
            <span className="flex gap-1.5" role="group" aria-label={t("rpReportText")}>
              {(["zh", "en", "bi"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={viewLang === v}
                  onClick={() => setViewLang(v)}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    viewLang === v ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
                  }`}
                >
                  {t(v === "zh" ? "rpLangZh" : v === "en" ? "rpLangEn" : "rpLangBi")}
                </button>
              ))}
            </span>
          }
        >
          {t("rpReportText")}
        </SectionTitle>
        <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-ink">{reportText}</pre>
      </Card>

      <Card className="p-5 no-print">
        <SectionTitle hint={`rubric v${RUBRIC_VERSION}`}>Export</SectionTitle>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="ghost" onClick={copyReport}>
            {copied ? t("commonCopied") + " ✓" : t("rpCopyReport")}
          </Button>
          <Button variant="ghost" onClick={() => window.print()}>
            {t("rpPrintPdf")}
          </Button>
          <Button variant="ghost" onClick={() => exportWord(r, lang, comparison)}>
            {t("rpExportWord")}
          </Button>
          <Link to={`/card?id=${r.id}`}>
            <Button variant="ghost">{t("rpExportPng")} / {t("rpShareCard")}</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
