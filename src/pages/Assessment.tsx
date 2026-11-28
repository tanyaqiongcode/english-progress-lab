/**
 * 综合测评页（Mode B 核心）：
 * 1. 复制结构化评估提示词 → 粘贴给 ChatGPT；
 * 2. 导入 AI 返回的 JSON（全量校验，总分由本平台重算）；
 * 3. 手动录入评分（实时加权、部分评估归一化、IELTS 四项预估）。
 * Mode C（AI 后端）在 V1.0 明确显示未启用，不伪装。
 */

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useStore } from "../store";
import { useLang, dimName } from "../lib/i18n";
import { computeOverall, ieltsSpeakingDisplay, ieltsListeningBand, roundToHalf } from "../lib/scoring";
import { parseImported } from "../lib/storage";
import { promptFor } from "../lib/prompt";
import { currentTrainingDay } from "../lib/trial";
import {
  DIMENSIONS,
  RUBRIC_VERSION,
  type AssessmentRecord,
  type AssessmentType,
  type AssistanceStatus,
  type DimensionId,
  type IeltsSpeakingEstimate,
} from "../lib/types";
import { Badge, Button, Card, Field, SectionTitle, Select, inputCls } from "../components/ui";

type DraftDims = Record<DimensionId, string>;

const emptyDims: DraftDims = { fluency: "", grammar: "", vocabulary: "", listening: "", reasoning: "" };

export default function Assessment() {
  const { addRecord, updateRecord, mergeRecords, loadDemoData, clearDemoData, demoActive, trial, records } = useStore();
  const [search] = useSearchParams();
  // 编辑模式：/assessment?edit=<id> 回填原记录，保存后原地更新（保持原 id）
  const editRecord = search.get("edit") ? (records.find((r) => r.id === search.get("edit")) ?? null) : null;
  const { t, lang } = useLang();
  const [copied, setCopied] = useState<"prompt" | null>(null);

  // 导入区
  const [jsonText, setJsonText] = useState("");
  const [parsed, setParsed] = useState<{ records: AssessmentRecord[]; warnings: string[] } | null>(null);
  const [importError, setImportError] = useState("");
  const [imported, setImported] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // 手动录入区
  const [date, setDate] = useState(() => editRecord?.assessmentDate ?? localToday());
  const [type, setType] = useState<AssessmentType>(editRecord?.assessmentType ?? "baseline");
  const [assistance, setAssistance] = useState<AssistanceStatus>(editRecord?.assistanceStatus ?? "independent");
  const [dims, setDims] = useState<DraftDims>(() => {
    const d: DraftDims = { ...emptyDims };
    if (editRecord) {
      for (const dim of DIMENSIONS) {
        const v = editRecord.dimensionScores[dim.id];
        d[dim.id] = v === null || v === undefined ? "" : String(v);
      }
    }
    return d;
  });
  const [ielts, setIelts] = useState(() => ({
    fc: editRecord?.ieltsSpeaking?.fluencyCoherence?.toString() ?? "",
    lr: editRecord?.ieltsSpeaking?.lexicalResource?.toString() ?? "",
    gra: editRecord?.ieltsSpeaking?.grammaticalRangeAccuracy?.toString() ?? "",
    p: editRecord?.ieltsSpeaking?.pronunciation?.toString() ?? "",
  }));
  const [listeningCorrect, setListeningCorrect] = useState(editRecord?.ieltsListening ? String(editRecord.ieltsListening.correct) : "");
  const [trainingDayOverride, setTrainingDayOverride] = useState(editRecord?.trainingDay ? String(editRecord.trainingDay) : "");
  const [minutes, setMinutes] = useState(editRecord?.practiceMinutes ? String(editRecord.practiceMinutes) : "");
  const [strengths, setStrengths] = useState(() => (editRecord?.strengths ?? []).join("\n"));
  const [weaknesses, setWeaknesses] = useState(() => (editRecord?.weaknesses ?? []).join("\n"));
  const [grammar, setGrammar] = useState(() => (editRecord?.grammarCorrections ?? []).join("\n"));
  const [vocab, setVocab] = useState(() => (editRecord?.vocabularyRecommendations ?? []).join("\n"));
  const [notes, setNotes] = useState(editRecord?.notes ?? "");
  const [savedMsg, setSavedMsg] = useState("");

  const trialDay = currentTrainingDay(trial);

  // 实时加权
  const liveScores = useMemo(() => {
    const s = {} as Record<DimensionId, number | null>;
    for (const d of DIMENSIONS) {
      const raw = dims[d.id].trim();
      if (raw === "") {
        s[d.id] = null;
        continue;
      }
      const n = Number(raw);
      s[d.id] = Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
    }
    return s;
  }, [dims]);

  const liveOverall = computeOverall(liveScores);
  const liveBands = {
    fc: parseBand(ielts.fc),
    lr: parseBand(ielts.lr),
    gra: parseBand(ielts.gra),
    p: parseBand(ielts.p),
  };
  const liveIelts: IeltsSpeakingEstimate = {
    fluencyCoherence: liveBands.fc,
    lexicalResource: liveBands.lr,
    grammaticalRangeAccuracy: liveBands.gra,
    pronunciation: liveBands.p,
  };
  const ieltsShow = ieltsSpeakingDisplay(
    liveBands.fc !== null || liveBands.lr !== null || liveBands.gra !== null || liveBands.p !== null
      ? liveIelts
      : null
  );
  const listeningBand =
    listeningCorrect.trim() !== "" && Number.isInteger(Number(listeningCorrect))
      ? ieltsListeningBand(Number(listeningCorrect))
      : null;

  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

  function saveManual() {
    if (liveOverall.overall === null) return;
    const record: Omit<AssessmentRecord, "id" | "createdAt"> = {
      assessmentDate: date,
      assessmentType: type,
      rubricVersion: RUBRIC_VERSION,
      trainingDay: trainingDayOverride.trim() !== "" ? Math.max(1, Math.min(14, Number(trainingDayOverride))) : trialDay,
      source: "manual",
      assistanceStatus: assistance,
      dimensionScores: liveScores,
      dimensionDetails: undefined,
      overall: liveOverall.overall,
      overallComplete: liveOverall.complete,
      ieltsSpeaking:
        liveBands.fc !== null || liveBands.lr !== null || liveBands.gra !== null || liveBands.p !== null
          ? liveIelts
          : null,
      ieltsListening:
        listeningBand !== null ? { correct: Number(listeningCorrect), band: listeningBand } : null,
      strengths: lines(strengths),
      weaknesses: lines(weaknesses),
      grammarCorrections: lines(grammar),
      vocabularyRecommendations: lines(vocab),
      notes: notes.trim() || undefined,
      isDemo: false,
      practiceMinutes: minutes.trim() !== "" && Number(minutes) > 0 ? Number(minutes) : null,
    };
    if (editRecord) {
      // 原地更新：保持原 id 与 createdAt；表单没有的字段（评分依据、转录等）原样保留
      updateRecord(editRecord.id, {
        ...record,
        dimensionDetails: editRecord.dimensionDetails,
        transcript: editRecord.transcript,
        improvedAnswer: editRecord.improvedAnswer,
        improvementSuggestions: editRecord.improvementSuggestions,
        nextSessionPlan: editRecord.nextSessionPlan,
        assessmentLimitations: editRecord.assessmentLimitations,
        source: editRecord.source,
        isDemo: editRecord.isDemo,
      });
      setSavedMsg(t("asUpdateSaved"));
    } else {
      addRecord(record);
      setSavedMsg(t("asSaved"));
    }
    setDims(emptyDims);
    setIelts({ fc: "", lr: "", gra: "", p: "" });
    setListeningCorrect("");
    setStrengths("");
    setWeaknesses("");
    setGrammar("");
    setVocab("");
    setNotes("");
    setMinutes("");
    window.setTimeout(() => setSavedMsg(""), 4000);
  }

  function doParse(text: string) {
    setImportError("");
    setParsed(null);
    try {
      const result = parseImported(JSON.parse(extractJsonText(text)));
      if (result.records.length === 0) {
        setImportError(t("asImportBad", { msg: result.warnings[0] ?? "no valid records" }));
        return;
      }
      setParsed({ records: result.records, warnings: result.warnings });
    } catch (e) {
      setImportError(t("asImportBad", { msg: e instanceof Error ? e.message : String(e) }));
    }
  }

  function confirmImport() {
    if (!parsed) return;
    mergeRecords(parsed.records);
    setImported(t("asImportOk", { n: parsed.records.length }));
    setParsed(null);
    setJsonText("");
    window.setTimeout(() => setImported(""), 5000);
  }

  async function copyPrompt() {
    const text = promptFor(lang);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // 剪贴板 API 不可用时降级为选中复制
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied("prompt");
    window.setTimeout(() => setCopied(null), 3000);
  }

  const assessmentTypeOptions = [
    { value: "baseline", label: t("commonBaseline") },
    { value: "midpoint", label: t("commonMidpoint") },
    { value: "final", label: t("commonFinal") },
    { value: "practice", label: t("commonPractice") },
  ];
  const assistanceOptions = [
    { value: "independent", label: t("commonIndependent") },
    { value: "assisted", label: t("commonAssisted") },
    { value: "reading_aloud", label: t("commonReadingAloud") },
    { value: "immediate_repetition", label: t("commonImmediateRep") },
    { value: "delayed_recall", label: t("commonDelayedRecall") },
  ];
  const bandOptions = (allowEmpty = true) => {
    const opts: Array<{ value: string; label: string }> = allowEmpty
      ? [{ value: "", label: t("commonNotAssessed") }]
      : [];
    for (let v = 2; v <= 9.001; v = Math.round((v + 0.5) * 10) / 10) {
      opts.push({ value: String(v), label: v.toFixed(1) });
    }
    return opts;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">{t("asTitle")}</h1>
        <p className="mt-1 text-sm leading-relaxed text-ink2">{t("asIntro")}</p>
        {editRecord ? (
          <div className="mt-2 rounded-lg border border-warn/30 bg-warn/5 p-2.5 text-xs text-warn">
            {t("asEditBanner", { date: editRecord.assessmentDate })}
          </div>
        ) : null}
      </div>

      {/* 模式状态 */}
      <Card className="p-4">
        <ul className="space-y-2 text-sm">
          <li className="flex items-center justify-between gap-2">
            <span className="text-ink">{t("asModeBTitle")}</span>
            <Badge tone="ok">✓</Badge>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="text-ink">{t("asModeATitle")}</span>
            <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => { if (demoActive) { clearDemoData(); } else { loadDemoData(); window.alert(t("asDemoLoaded")); } }}>
              {demoActive ? t("demoExit") : t("demoEnter")}
            </Button>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="text-ink">{t("asModeCTitle")}</span>
            <Badge tone="neutral">{t("asModeCOff")}</Badge>
          </li>
        </ul>
      </Card>

      {/* Mode B：提示词 + 导入 */}
      <Card className="p-5">
        <SectionTitle hint={records.length > 0 ? undefined : t("commonNoData")}>
          {t("asModeBTitle")}
        </SectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={copyPrompt}>
            {copied === "prompt" ? t("commonCopied") + " ✓" : t("asCopyPrompt")}
          </Button>
          <span className="text-xs text-ink2">{t("asCopyPromptHint")}</span>
        </div>

        <div className="mt-5 border-t border-line pt-5">
          <p className="mb-2 text-sm font-medium text-ink">{t("asImportTitle")}</p>
          <p className="mb-2 text-xs leading-relaxed text-ink2">{t("asImportHint")}</p>
          <textarea
            aria-label={t("asImportTitle")}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={5}
            placeholder='{"dimension_scores": {"fluency": 72, ...}}'
            className={`${inputCls} font-mono text-xs`}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => doParse(jsonText)} disabled={!jsonText.trim()}>
              {t("asImportParse")}
            </Button>
            <Button variant="ghost" onClick={() => fileRef.current?.click()}>
              {t("commonImport")} .json
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const text = await f.text();
                setJsonText(text);
                doParse(text);
                e.target.value = "";
              }}
            />
          </div>
          {importError ? <p className="mt-2 text-xs text-warn">{importError}</p> : null}
          {imported ? <p className="mt-2 text-xs text-ok">{imported}</p> : null}
          {parsed ? (
            <div className="mt-3 rounded-lg border border-line bg-page p-3">
              <p className="text-sm font-medium text-ok">{t("asImportOk", { n: parsed.records.length })}</p>
              <ul className="mt-1.5 space-y-1 text-xs text-ink2">
                {parsed.records.map((r) => (
                  <li key={r.id}>
                    {r.assessmentDate} · {r.assistanceStatus} · {r.overall ?? "–"}
                    /100 {r.overallComplete ? "" : `· ${t("commonPartial")}`}
                  </li>
                ))}
              </ul>
              {parsed.warnings.length > 0 ? (
                <ul className="mt-2 space-y-0.5 text-xs text-warn">
                  {parsed.warnings.slice(0, 6).map((w, i) => (
                    <li key={i}>⚠ {w}</li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-3">
                <Button onClick={confirmImport}>{t("asImportConfirm")}</Button>
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      {/* 手动录入 */}
      <Card className="p-5">
        <SectionTitle>{t("asManualTitle")}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("asDate")}>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("asType")}>
            <Select value={type} onChange={(v) => setType(v as AssessmentType)} options={assessmentTypeOptions} />
          </Field>
          <Field label={t("asAssistance")} hint={t("asAssistanceHint")}>
            <Select value={assistance} onChange={(v) => setAssistance(v as AssistanceStatus)} options={assistanceOptions} />
          </Field>
          <Field label={t("asTrainingDay")} hint={trialDay ? `${t("commonDay", { n: trialDay })} (auto)` : undefined}>
            <input
              type="number"
              min={1}
              max={14}
              value={trainingDayOverride}
              onChange={(e) => setTrainingDayOverride(e.target.value)}
              placeholder={trialDay ? String(trialDay) : "–"}
              className={inputCls}
            />
          </Field>
        </div>

        <div className="mt-6">
          <p className="mb-2 text-sm font-medium text-ink">{t("asDimensionScores")}</p>
          <div className="space-y-2.5">
            {DIMENSIONS.map((d) => (
              <div key={d.id} className="flex items-center gap-3">
                <span className="w-44 shrink-0 text-xs leading-tight text-ink2 sm:w-64 sm:text-sm">
                  {dimName(d.id, lang)}
                  <span className="ml-1 text-ink2/70">{Math.round(d.weight * 100)}%</span>
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  aria-label={dimName(d.id, lang)}
                  value={dims[d.id]}
                  onChange={(e) => setDims({ ...dims, [d.id]: e.target.value })}
                  placeholder="–"
                  className={`${inputCls} !w-24 text-center`}
                />
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-line bg-page p-3.5">
            <p className="text-sm text-ink2">{t("asOverallLive")}</p>
            <p className="big-number mt-1 text-4xl text-ink">
              {liveOverall.overall !== null ? liveOverall.overall.toFixed(1) : "–"}
              <span className="ml-1 text-sm font-normal text-ink2">/100</span>
            </p>
            {liveOverall.overall !== null && !liveOverall.complete ? (
              <p className="mt-1.5 text-xs leading-relaxed text-warn">{t("asOverallPartialWarn")}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {(
            [
              ["fc", "Fluency and Coherence"],
              ["lr", "Lexical Resource"],
              ["gra", "Grammatical Range and Accuracy"],
              ["p", "Pronunciation"],
            ] as const
          ).map(([key, name]) => (
            <Field key={key} label={`${name} (0–9)`} hint={key === "p" ? t("asPronunciationNote") : undefined}>
              <Select
                value={ielts[key]}
                onChange={(v) => setIelts({ ...ielts, [key]: v })}
                options={bandOptions()}
                ariaLabel={name}
              />
            </Field>
          ))}
        </div>
        {ieltsShow.label ? (
          <div className="mt-3 rounded-lg border border-line bg-page p-3 text-sm">
            <span className="text-ink2">{t("asIeltsPreview")}：</span>
            <span className="big-number ml-1 text-xl text-ink">{ieltsShow.label}</span>
            {!ieltsShow.complete ? <Badge tone="warn">{t("dashProvisional")}</Badge> : null}
          </div>
        ) : null}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label={t("asIeltsListening")} hint={listeningBand !== null ? `Reference band: ${listeningBand.toFixed(1)}` : undefined}>
            <input
              type="number"
              min={0}
              max={40}
              inputMode="numeric"
              aria-label={t("asIeltsListeningCorrect")}
              value={listeningCorrect}
              onChange={(e) => setListeningCorrect(e.target.value)}
              placeholder={t("asIeltsListeningCorrect")}
              className={inputCls}
            />
          </Field>
          <Field label={t("asPracticeMinutes")}>
            <input type="number" min={0} max={600} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={inputCls} placeholder="90" />
          </Field>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label={t("asStrengths")}>
            <textarea rows={2} value={strengths} onChange={(e) => setStrengths(e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("asWeaknesses")}>
            <textarea rows={2} value={weaknesses} onChange={(e) => setWeaknesses(e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("asGrammar")}>
            <textarea rows={2} value={grammar} onChange={(e) => setGrammar(e.target.value)} className={inputCls} placeholder="yesterday I go → yesterday I went" />
          </Field>
          <Field label={t("asVocab")}>
            <textarea rows={2} value={vocab} onChange={(e) => setVocab(e.target.value)} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t("asNotes")}>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
            </Field>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={saveManual} disabled={liveOverall.overall === null}>
            {editRecord ? t("asUpdateSave") : t("asSaveRecord")}
          </Button>
          {savedMsg ? <span className="text-sm text-ok">{savedMsg} ✓</span> : null}
        </div>
      </Card>
    </div>
  );
}

/** ChatGPT 常把 JSON 包在代码围栏或正文里——取最后一个围栏块（正文里的示例围栏会被两段式提示词引出），再截取平衡的 {...} */
function extractJsonText(raw: string): string {
  const fences = [...raw.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  const candidate = fences.length > 0 ? fences[fences.length - 1][1] : raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start >= 0 && end > start) return candidate.slice(start, end + 1);
  return candidate.trim();
}

function parseBand(v: string): number | null {
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 9) return null;
  return roundToHalf(n);
}

function localToday(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
