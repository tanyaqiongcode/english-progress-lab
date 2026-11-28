/**
 * 报告文本生成（Copy / Word）。
 * PDF 走打印样式 + window.print()（真实可用：浏览器"另存为 PDF"）。
 * Word 使用 HTML-in-.doc 格式（Word/Pages 均可打开），真实可打开，非占位。
 */

import { DIMENSIONS, RUBRIC_VERSION, type AssessmentRecord } from "./types";
import type { ProgressComparison } from "./progress";
import { ieltsSpeakingDisplay } from "./scoring";
import { translate, pick, dimName } from "./i18n";
import type { UiLanguage } from "./types";

const t = (key: string, lang: UiLanguage) => translate(key, lang);

function assistanceLabel(status: string, lang: UiLanguage): string {
  const map: Record<string, string> = {
    independent: "commonIndependent",
    assisted: "commonAssisted",
    reading_aloud: "commonReadingAloud",
    immediate_repetition: "commonImmediateRep",
    delayed_recall: "commonDelayedRecall",
  };
  return map[status] ? t(map[status], lang) : status;
}

function typeLabel(type: string, lang: UiLanguage): string {
  const map: Record<string, string> = {
    baseline: "commonBaseline",
    midpoint: "commonMidpoint",
    final: "commonFinal",
    practice: "commonPractice",
  };
  return map[type] ? t(map[type], lang) : type;
}

/** 执行摘要：总分、可比变化、强弱维度、首要行动（报告详情/导出共用） */
export function buildExecSummary(
  r: AssessmentRecord,
  comparison: ProgressComparison | null,
  lang: UiLanguage
): string[] {
  const L: string[] = [];
  const scored = DIMENSIONS.filter((d) => r.dimensionScores[d.id] !== null);
  if (r.overall !== null) {
    L.push(
      lang === "zh"
        ? `综合评分 ${r.overall.toFixed(1)}/100${r.overallComplete ? "" : `（${t("commonPartial", lang)}）`}`
        : `Overall ${r.overall.toFixed(1)}/100${r.overallComplete ? "" : ` (${t("commonPartial", lang)})`}`
    );
  }
  if (comparison?.delta !== null && comparison?.delta !== undefined && comparison.subject) {
    const subject = lang === "zh" ? comparison.subject.zh : comparison.subject.en;
    const sign = comparison.delta >= 0 ? "+" : "";
    L.push(lang === "zh" ? `${translate("commonCompareSubject", lang, { subject })} ${sign}${comparison.delta.toFixed(1)}` : `${sign}${comparison.delta.toFixed(1)} vs ${subject}`);
  }
  if (scored.length >= 2) {
    const best = scored.reduce((a, b) => ((r.dimensionScores[b.id] as number) > (r.dimensionScores[a.id] as number) ? b : a));
    const worst = scored.reduce((a, b) => ((r.dimensionScores[b.id] as number) < (r.dimensionScores[a.id] as number) ? b : a));
    L.push(
      lang === "zh"
        ? `最强 ${best.en} ${r.dimensionScores[best.id]}；最弱 ${worst.en} ${r.dimensionScores[worst.id]}`
        : `Strongest ${best.en} ${r.dimensionScores[best.id]}; weakest ${worst.en} ${r.dimensionScores[worst.id]}`
    );
    const action = r.dimensionDetails?.[worst.id]?.suggestion ?? r.improvementSuggestions?.[0];
    if (action) L.push(lang === "zh" ? `首要行动：${action}` : `First action: ${action}`);
  }
  return L;
}

export function limitationsOf(r: AssessmentRecord, lang: UiLanguage): string[] {
  const out: string[] = [];
  if (r.isDemo) out.push(t("rpLimitationDemo", lang));
  if (r.source !== "demo") out.push(t("rpLimitationManual", lang));
  if (r.ieltsSpeaking && r.ieltsSpeaking.pronunciation === null && ieltsSpeakingDisplay(r.ieltsSpeaking).label) {
    out.push(t("rpLimitationNoPron", lang));
  }
  return out;
}

/** 纯文本 / Markdown 报告（用于复制） */
export function buildTextReport(r: AssessmentRecord, lang: UiLanguage, comparison?: ProgressComparison | null): string {
  const L: string[] = [];
  const title = lang === "zh" ? "每日英语练习回顾与评估" : "Daily English Practice Review & Evaluation";
  L.push(`# ${title}`);
  if (comparison) {
    const exec = buildExecSummary(r, comparison, lang);
    if (exec.length > 0) {
      L.push(`## ${t("rpExecSummary", lang)}`);
      exec.forEach((line) => L.push(`- ${line}`));
      L.push("");
    }
  }
  L.push(`${r.assessmentDate} · ${typeLabel(r.assessmentType, lang)} · ${assistanceLabel(r.assistanceStatus, lang)}${r.trainingDay ? ` · ${t("commonDay", lang).replace("{n}", String(r.trainingDay))}/14` : ""}`);
  L.push("");
  L.push(`## ${t("rpDimensions", lang)}`);
  L.push(`**${t("dashFinalScore", lang)}: ${r.overall !== null ? r.overall.toFixed(1) : t("commonNotAssessed", lang)}/100${r.overallComplete ? "" : ` (${t("commonPartial", lang)})`}** · rubric v${r.rubricVersion}`);
  for (const d of DIMENSIONS) {
    const s = r.dimensionScores[d.id];
    L.push(`- ${d.en}${lang === "zh" ? `（${d.zh}）` : ""}: ${s !== null && s !== undefined ? `${s}/100` : t("commonNotAssessed", lang)} (${Math.round(d.weight * 100)}%)`);
    const det = r.dimensionDetails?.[d.id];
    if (det?.evidence) L.push(`  - ${t("asEvidence", lang)}: ${det.evidence}`);
    if (det?.errors) L.push(`  - ${t("asErrors", lang)}: ${det.errors}`);
    if (det?.suggestion) L.push(`  - ${t("asSuggestion", lang)}: ${det.suggestion}`);
  }
  const ielts = ieltsSpeakingDisplay(r.ieltsSpeaking);
  if (ielts.label) {
    L.push("");
    L.push(`## ${t("rpIelts", lang)}`);
    L.push(`${ielts.label}${ielts.complete ? "" : ` (${t("dashProvisional", lang)})`}`);
    L.push(`> ${t("disclaimerIelts", lang)}`);
  }
  if (r.ieltsListening) {
    L.push("");
    L.push(`## ${t("rpListening", lang)}`);
    L.push(`${r.ieltsListening.correct}/40 → reference band ${r.ieltsListening.band}`);
  }
  const list = (key: string, items: string[]) => {
    if (items.length === 0) return;
    L.push("");
    L.push(`## ${t(key, lang)}`);
    items.forEach((x) => L.push(`- ${x}`));
  };
  list("rpStrengths", r.strengths);
  list("rpWeaknesses", r.weaknesses);
  list("rpCorrections", r.grammarCorrections);
  list("rpVocab", r.vocabularyRecommendations);
  list("rpImprovement", r.improvementSuggestions ?? []);
  list("rpNextSession", r.nextSessionPlan ?? []);
  if (r.transcript) {
    L.push("");
    L.push(`## ${t("rpTranscript", lang)}`);
    L.push(r.transcript);
  }
  if (r.improvedAnswer) {
    L.push("");
    L.push(`## ${t("rpImprovedAnswer", lang)}`);
    L.push(r.improvedAnswer);
  }
  list("rpAssessLimitations", r.assessmentLimitations ?? []);
  if (r.notes) {
    L.push("");
    L.push(`## ${t("asNotes", lang)}`);
    L.push(r.notes);
  }
  const limits = limitationsOf(r, lang);
  if (limits.length > 0) {
    L.push("");
    L.push(`## ${t("rpLimitations", lang)}`);
    limits.forEach((x) => L.push(`- ${x}`));
  }
  L.push("");
  L.push(`English Progress Lab · rubric v${RUBRIC_VERSION}`);
  return L.join("\n");
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Word (.doc) 报告：HTML in doc，Word/Pages 可直接打开 */
/** 双语对照报告：中文全文 + 分隔 + 英文全文 */
export function buildBilingualTextReport(r: AssessmentRecord, comparison?: ProgressComparison | null): string {
  return `${buildTextReport(r, "zh", comparison)}\n\n${"---".repeat(12)}\n\n${buildTextReport(r, "en", comparison)}`;
}

export function buildWordHtml(r: AssessmentRecord, lang: UiLanguage, comparison?: ProgressComparison | null): string {
  const rows = DIMENSIONS.map((d) => {
    const s = r.dimensionScores[d.id];
    const det = r.dimensionDetails?.[d.id];
    return `<tr>
      <td>${esc(d.en)}${lang === "zh" ? `（${esc(d.zh)}）` : ""}</td>
      <td align="right"><b>${s !== null && s !== undefined ? s : t("commonNotAssessed", lang)}</b>/100</td>
      <td align="right">${Math.round(d.weight * 100)}%</td>
      <td>${esc(det?.evidence ?? "")}${det?.errors ? `<br/><i>${esc(t("asErrors", lang))}: ${esc(det.errors)}</i>` : ""}${det?.suggestion ? `<br/>${esc(t("asSuggestion", lang))}: ${esc(det.suggestion)}` : ""}</td>
    </tr>`;
  }).join("");
  const sec = (title: string, items: string[]) =>
    items.length === 0
      ? ""
      : `<h3>${esc(title)}</h3><ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const ielts = ieltsSpeakingDisplay(r.ieltsSpeaking);
  const limits = limitationsOf(r, lang);
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${esc(r.assessmentDate)}</title></head>
<body style="font-family:'Helvetica Neue',Arial,'PingFang SC',sans-serif;max-width:680px;margin:0 auto;color:#171717">
  <h1>${esc(lang === "zh" ? "每日英语练习回顾与评估" : "Daily English Practice Review & Evaluation")}</h1>
  ${comparison ? `<h2>${esc(t("rpExecSummary", lang))}</h2><ul>${buildExecSummary(r, comparison, lang).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>` : ""}
  <p>${esc(r.assessmentDate)} · ${esc(typeLabel(r.assessmentType, lang))} · ${esc(assistanceLabel(r.assistanceStatus, lang))}${r.trainingDay ? ` · ${esc(t("commonDay", lang).replace("{n}", String(r.trainingDay)))}/14` : ""}</p>
  <h2>${esc(t("dashFinalScore", lang))}: ${r.overall !== null ? r.overall.toFixed(1) : esc(t("commonNotAssessed", lang))}/100${r.overallComplete ? "" : ` (${esc(t("commonPartial", lang))})`}</h2>
  <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:12px">
    <tr style="background:#FAFAFA"><th align="left">${esc(t("rpDimensions", lang))}</th><th>Score</th><th>Weight</th><th align="left">${esc(t("asEvidenceTitle", lang))}</th></tr>
    ${rows}
  </table>
  ${ielts.label ? `<h3>${esc(t("rpIelts", lang))}: ${esc(ielts.label)}${ielts.complete ? "" : ` (${esc(t("dashProvisional", lang))})`}</h3><p><i>${esc(t("disclaimerIelts", lang))}</i></p>` : ""}
  ${r.ieltsListening ? `<h3>${esc(t("rpListening", lang))}: ${r.ieltsListening.correct}/40 → band ${r.ieltsListening.band}</h3>` : ""}
  ${sec(t("rpStrengths", lang), r.strengths)}
  ${sec(t("rpWeaknesses", lang), r.weaknesses)}
  ${sec(t("rpCorrections", lang), r.grammarCorrections)}
  ${sec(t("rpVocab", lang), r.vocabularyRecommendations)}
  ${sec(t("rpImprovement", lang), r.improvementSuggestions ?? [])}
  ${sec(t("rpNextSession", lang), r.nextSessionPlan ?? [])}
  ${r.transcript ? `<h3>${esc(t("rpTranscript", lang))}</h3><p>${esc(r.transcript)}</p>` : ""}
  ${r.improvedAnswer ? `<h3>${esc(t("rpImprovedAnswer", lang))}</h3><p>${esc(r.improvedAnswer)}</p>` : ""}
  ${sec(t("rpAssessLimitations", lang), r.assessmentLimitations ?? [])}
  ${r.notes ? sec(t("asNotes", lang), [r.notes]) : ""}
  ${limits.length > 0 ? sec(t("rpLimitations", lang), limits) : ""}
  <p style="color:#737373;font-size:11px">English Progress Lab · rubric v${RUBRIC_VERSION} · ${esc(t("disclaimerIelts", lang))}</p>
</body></html>`;
}

/** 维度名（供 sharecard 使用） */
export function dimLabel(id: string, lang: UiLanguage): string {
  return dimName(id, lang);
}

/** 双语报告用 pick */
export function biPick(obj: { zh: string; en: string } | undefined, lang: UiLanguage): string {
  return pick(obj, lang);
}

/** 触发浏览器下载 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportWord(r: AssessmentRecord, lang: UiLanguage, comparison?: ProgressComparison | null): void {
  const html = buildWordHtml(r, lang, comparison);
  downloadBlob(new Blob(["\ufeff", html], { type: "application/msword" }), `english-progress-${r.assessmentDate}.doc`);
}
