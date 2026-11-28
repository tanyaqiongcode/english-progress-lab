/**
 * local-first 存储层：localStorage 持久化 + JSON 导出/导入。
 * 存储后端可注入，便于单元测试（node 环境无 localStorage）。
 */

import {
  DEFAULT_SETTINGS,
  RUBRIC_VERSION,
  DIMENSIONS,
  type AssessmentRecord,
  type DataBundle,
  type DimensionId,
  type DimensionDetail,
  type Settings,
  type TrialConfig,
} from "./types";
import { computeOverall, sanitizeScore, ieltsListeningBand } from "./scoring";

const KEYS = {
  records: "epl.v1.records",
  settings: "epl.v1.settings",
  trial: "epl.v1.trial",
};

/** 演示模式独立命名空间：与真实实验数据物理隔离，退出演示即整体清除。 */
const DEMO_KEYS = {
  active: "epl.v1.demo.active",
  records: "epl.v1.demo.records",
  trial: "epl.v1.demo.trial",
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let backend: StorageLike | null = null;

/** 注入存储后端（测试用）；生产环境自动使用 localStorage */
export function setStorageBackend(s: StorageLike | null): void {
  backend = s;
}

/** 当前存储后端（供同源数据桥只读兄弟站的 localStorage 键；测试可注入） */
export function currentStorage(): StorageLike {
  return store();
}

function store(): StorageLike {
  if (backend) return backend;
  if (typeof localStorage !== "undefined") return localStorage;
  // 极端环境兜底：内存存储（刷新后丢失，UI 侧应提示）
  const mem = new Map<string, string>();
  return {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => void mem.set(k, v),
    removeItem: (k) => void mem.delete(k),
  };
}

function readJson<T>(key: string): T | null {
  const raw = store().getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null; // 损坏数据按不存在处理，绝不崩溃
  }
}

function writeJson(key: string, value: unknown): void {
  store().setItem(key, JSON.stringify(value));
}

// ---------- records ----------

export function loadRecords(): AssessmentRecord[] {
  const list = readJson<AssessmentRecord[]>(KEYS.records);
  if (!Array.isArray(list)) return [];
  return list.filter(isValidRecordShallow);
}

export function saveRecords(records: AssessmentRecord[]): void {
  writeJson(KEYS.records, records);
}

function isValidRecordShallow(r: unknown): r is AssessmentRecord {
  if (typeof r !== "object" || r === null) return false;
  const rec = r as AssessmentRecord;
  return (
    typeof rec.id === "string" &&
    typeof rec.assessmentDate === "string" &&
    typeof rec.dimensionScores === "object" &&
    rec.dimensionScores !== null
  );
}

// ---------- settings / trial ----------

export function loadSettings(): Settings {
  const s = readJson<Partial<Settings>>(KEYS.settings);
  return { ...DEFAULT_SETTINGS, ...s };
}

export function saveSettings(s: Settings): void {
  writeJson(KEYS.settings, s);
}

export const DEFAULT_TRIAL: TrialConfig = {
  startDate: null,
  dailyMinutes: 90,
  joined: false,
};

export function loadTrial(): TrialConfig {
  const t = readJson<Partial<TrialConfig>>(KEYS.trial);
  return { ...DEFAULT_TRIAL, ...t };
}

export function saveTrial(t: TrialConfig): void {
  writeJson(KEYS.trial, t);
}

export function clearAllData(): void {
  for (const key of Object.values(KEYS)) store().removeItem(key);
  clearDemoStorage();
  // 本站自有的训练数据键（数字辨音 / 延迟回忆）——不清理会在"清除全部"后残留
  store().removeItem("epl.v1.numbers");
  store().removeItem("epl.v1.recall");
}

// ---------- 演示模式命名空间 ----------

/** 演示模式是否激活（跨刷新持久，退出时清除） */
export function loadDemoActive(): boolean {
  return readJson<boolean>(DEMO_KEYS.active) === true;
}

export function saveDemoActive(v: boolean): void {
  writeJson(DEMO_KEYS.active, v);
}

export function loadDemoRecords(): AssessmentRecord[] {
  const list = readJson<AssessmentRecord[]>(DEMO_KEYS.records);
  if (!Array.isArray(list)) return [];
  return list.filter(isValidRecordShallow);
}

export function saveDemoRecords(records: AssessmentRecord[]): void {
  writeJson(DEMO_KEYS.records, records);
}

export function loadDemoTrial(): TrialConfig {
  const t = readJson<Partial<TrialConfig>>(DEMO_KEYS.trial);
  return { ...DEFAULT_TRIAL, ...t };
}

export function saveDemoTrial(t: TrialConfig): void {
  writeJson(DEMO_KEYS.trial, t);
}

/** 退出演示：整个演示命名空间一次性清除，真实数据从头到尾未被触碰。 */
export function clearDemoStorage(): void {
  for (const key of Object.values(DEMO_KEYS)) store().removeItem(key);
}

// ---------- 导出 / 导入 ----------

export function exportBundle(
  records: AssessmentRecord[],
  settings: Settings,
  trial: TrialConfig,
  extras?: { numberDrills?: Record<string, unknown>; recallState?: Record<string, unknown> }
): DataBundle {
  return {
    app: "english-progress-lab",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    records,
    settings,
    trial,
    ...(extras?.numberDrills ? { numberDrills: extras.numberDrills } : {}),
    ...(extras?.recallState ? { recallState: extras.recallState } : {}),
  };
}

export interface ImportResult {
  records: AssessmentRecord[];
  settings?: Settings;
  trial?: TrialConfig;
  numberDrills?: Record<string, unknown>;
  recallState?: Record<string, unknown>;
  warnings: string[];
}

/**
 * 导入数据包（设置页备份文件）或单条/多条评估记录数组。
 * 严格校验：非法分数（越界/非数值）导致该条拒绝并记入 warnings，绝不静默改成 0。
 */
export function parseImported(raw: unknown): ImportResult {
  const warnings: string[] = [];
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Invalid JSON: expected an object");
  }
  const obj = raw as Record<string, unknown>;

  // 情形一：完整备份包
  if (obj.app === "english-progress-lab" && Array.isArray(obj.records)) {
    const { records, warnings: w } = parseRecordArray(obj.records);
    warnings.push(...w);
    return {
      records,
      settings: sanitizeSettings(obj.settings),
      trial: sanitizeTrial(obj.trial),
      numberDrills: (obj.numberDrills && typeof obj.numberDrills === "object" ? obj.numberDrills : undefined) as
        | Record<string, unknown>
        | undefined,
      recallState: (obj.recallState && typeof obj.recallState === "object" ? obj.recallState : undefined) as
        | Record<string, unknown>
        | undefined,
      warnings,
    };
  }

  // 情形二：记录数组（可来自 ChatGPT 结构化输出的转换结果）
  if (Array.isArray(obj)) {
    const { records, warnings: w } = parseRecordArray(obj as unknown[]);
    return { records, warnings: w };
  }

  // 情形三：单条记录
  const single = buildRecord(obj);
  if (single.record) {
    return { records: [single.record], warnings: single.warnings };
  }
  throw new Error(single.warnings[0] ?? "Unrecognized data format");
}

function parseRecordArray(arr: unknown[]): { records: AssessmentRecord[]; warnings: string[] } {
  const records: AssessmentRecord[] = [];
  const warnings: string[] = [];
  arr.forEach((item, i) => {
    const { record, warnings: w } = buildRecord(item as Record<string, unknown>);
    w.forEach((msg) => warnings.push(`#${i + 1}: ${msg}`));
    if (record) records.push(record);
    else warnings.push(`#${i + 1}: 无有效评估数据，已跳过`);
  });
  return { records, warnings };
}

const ASSISTANCE_STATUSES = [
  "independent",
  "assisted",
  "reading_aloud",
  "immediate_repetition",
  "delayed_recall",
] as const;

const ASSESSMENT_TYPES = ["baseline", "midpoint", "final", "practice"] as const;

/**
 * 把外部 JSON（AI 结构化输出 / 手动录入 / 备份）转换为内部记录。
 * 分数为 null 视为未评估；越界分数拒绝该维度；总分一律由程序重算。
 */
function buildRecord(o: Record<string, unknown>): { record: AssessmentRecord | null; warnings: string[] } {
  const warnings: string[] = [];
  const rawScores = (o.dimensionScores ?? o.dimension_scores) as Record<string, unknown> | undefined;

  const scores = {} as Record<DimensionId, number | null>;
  let any = false;
  for (const dim of DIMENSIONS) {
    const v = rawScores?.[dim.id];
    if (v === null || v === undefined || v === "") {
      scores[dim.id] = null;
      continue;
    }
    try {
      scores[dim.id] = sanitizeScore(v);
      any = true;
    } catch {
      scores[dim.id] = null;
      warnings.push(`维度 ${dim.id} 分数 "${String(v)}" 超出 0–100，按未评估处理`);
    }
  }
  if (!any) {
    return { record: null, warnings: ["五个维度均无有效分数"] };
  }

  const overall = computeOverall(scores);
  const assistance = ASSISTANCE_STATUSES.includes(
    (o.assistanceStatus ?? o.assistance_status) as (typeof ASSISTANCE_STATUSES)[number]
  )
    ? (o.assistanceStatus ?? o.assistance_status)
    : "independent";

  const type = ASSESSMENT_TYPES.includes(
    (o.assessmentType ?? o.assessment_type) as (typeof ASSESSMENT_TYPES)[number]
  )
    ? (o.assessmentType ?? o.assessment_type)
    : "practice";

  // 提示词与示例 JSON 用 snake_case（dimension_details）；兼容 camelCase 与
  // 历史 key dimension_evidence。此前漏掉 dimension_details 导致导入的
  // 评分依据被整体静默丢弃。
  const detailsRaw = (o.dimension_details ?? o.dimensionDetails ?? o.dimension_evidence) as
    | Record<string, unknown>
    | undefined;
  const dimensionDetails: Partial<Record<DimensionId, DimensionDetail>> = {};
  if (detailsRaw && typeof detailsRaw === "object") {
    for (const dim of DIMENSIONS) {
      const d = detailsRaw[dim.id];
      if (!d) continue;
      if (typeof d === "string") {
        dimensionDetails[dim.id] = { evidence: d };
      } else if (typeof d === "object" && d !== null) {
        const dd = d as Record<string, unknown>;
        dimensionDetails[dim.id] = {
          evidence: str(dd.evidence),
          errors: str(dd.errors),
          suggestion: str(dd.suggestion),
        };
      }
    }
  }

  const ieltsRaw = (o.ieltsSpeaking ?? o.ielts_speaking_estimate) as Record<string, unknown> | undefined;
  const ieltsSpeaking = ieltsRaw
    ? {
        fluencyCoherence: bandOrNull(ieltsRaw.fluencyCoherence ?? ieltsRaw.fluency_and_coherence, warnings, "FC"),
        lexicalResource: bandOrNull(ieltsRaw.lexicalResource ?? ieltsRaw.lexical_resource, warnings, "LR"),
        grammaticalRangeAccuracy: bandOrNull(
          ieltsRaw.grammaticalRangeAccuracy ?? ieltsRaw.grammatical_range_and_accuracy,
          warnings,
          "GRA"
        ),
        pronunciation: bandOrNull(ieltsRaw.pronunciation, warnings, "P"),
      }
    : null;

  const listeningRaw = (o.ieltsListening ?? o.ielts_listening) as Record<string, unknown> | undefined;
  let ieltsListening: AssessmentRecord["ieltsListening"] = null;
  if (listeningRaw && typeof listeningRaw.correct === "number") {
    const c = listeningRaw.correct;
    if (Number.isInteger(c) && c >= 0 && c <= 40) {
      // band 由查表得出，不采纳外部值
      ieltsListening = { correct: c, band: ieltsListeningBand(c)! };
    } else {
      warnings.push(`IELTS Listening 答对题数 "${String(c)}" 无效，已忽略`);
    }
  }

  const strArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

  const record: AssessmentRecord = {
    id: str(o.id) || genId(),
    createdAt: str(o.createdAt) || new Date().toISOString(),
    assessmentDate: normalizeDate(str(o.assessmentDate) || str(o.assessment_date)) || todayStr(),
    assessmentType: type as AssessmentRecord["assessmentType"],
    rubricVersion: str(o.rubricVersion) || str(o.rubric_version) || RUBRIC_VERSION,
    trainingDay: intOrNull(o.trainingDay ?? o.training_day),
    source: (o.source as AssessmentRecord["source"]) === "demo" ? "demo" : "import",
    assistanceStatus: assistance as AssessmentRecord["assistanceStatus"],
    dimensionScores: scores,
    dimensionDetails,
    overall: overall.overall,
    overallComplete: overall.complete,
    ieltsSpeaking,
    ieltsListening,
    strengths: strArray(o.strengths),
    weaknesses: strArray(o.weaknesses),
    grammarCorrections: strArray(o.grammarCorrections ?? o.grammar_corrections),
    vocabularyRecommendations: strArray(o.vocabularyRecommendations ?? o.vocabulary_recommendations),
    notes: str(o.notes) || undefined,
    transcript: str(o.transcript) || undefined,
    improvedAnswer: str(o.improved_answer ?? o.improvedAnswer) || undefined,
    improvementSuggestions: strArray(o.improvement_suggestions ?? o.improvementSuggestions),
    nextSessionPlan: strArray(o.next_session_plan ?? o.nextSessionPlan),
    assessmentLimitations: strArray(o.assessment_limitations ?? o.assessmentLimitations),
    isDemo: o.isDemo === true,
    practiceMinutes: intOrNull(o.practiceMinutes ?? o.practice_minutes),
  };
  return { record, warnings };
}

function bandOrNull(v: unknown, warnings: string[], tag: string): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 9) {
    warnings.push(`IELTS ${tag} 分数 "${String(v)}" 无效（应为 0–9），按未评估处理`);
    return null;
  }
  return n;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function intOrNull(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

function normalizeDate(s: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

function todayStr(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function genId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeSettings(v: unknown): Settings | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  return { ...DEFAULT_SETTINGS, ...(v as Partial<Settings>) };
}

function sanitizeTrial(v: unknown): TrialConfig | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const t = v as Partial<TrialConfig>;
  return {
    startDate: normalizeDate(str(t.startDate)) ?? null,
    dailyMinutes: ([15, 30, 45, 60, 90] as const).includes(t.dailyMinutes as 15) ? t.dailyMinutes! : 90,
    joined: t.joined === true,
  };
}
