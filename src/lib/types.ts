/**
 * 核心类型定义。
 *
 * 设计约束（来自产品需求）：
 * - 分数为 null 表示"未评估"，绝不代表 0 分；
 * - 自定义百分制与 IELTS Band 是两套体系，严禁互相换算；
 * - assistance_status 区分独立/辅助/看稿朗读/即时复述/延迟回忆。
 */

/** 自定义五维能力 ID */
export type DimensionId =
  | "fluency"
  | "grammar"
  | "vocabulary"
  | "listening"
  | "reasoning";

export interface DimensionDef {
  id: DimensionId;
  en: string;
  zh: string;
  /** 权重，五项之和为 1 */
  weight: number;
}

/** 自定义五维定义（权重与《评分规则文档》保持一致，勿单独修改其一） */
export const DIMENSIONS: DimensionDef[] = [
  { id: "fluency", en: "Fluency and coherence", zh: "流利度与连贯性", weight: 0.25 },
  { id: "grammar", en: "Grammatical accuracy and range", zh: "语法准确性与丰富度", weight: 0.2 },
  { id: "vocabulary", en: "Active vocabulary and retrieval", zh: "主动词汇与提取能力", weight: 0.2 },
  { id: "listening", en: "Listening comprehension", zh: "听力理解", weight: 0.2 },
  { id: "reasoning", en: "Independent reasoning and paraphrasing", zh: "独立思考与复述", weight: 0.15 },
];

/** 学习行为类型：只有 independent 才计入独立能力对比 */
export type AssistanceStatus =
  | "independent"
  | "assisted"
  | "reading_aloud"
  | "immediate_repetition"
  | "delayed_recall";

export type AssessmentType = "baseline" | "midpoint" | "final" | "practice";

export type RecordSource = "manual" | "import" | "demo";

/** 评分规则版本：版本变更会影响历史可比性，UI 必须提示 */
export const RUBRIC_VERSION = "1.0";

/** IELTS Speaking 四项官方维度预估 */
export interface IeltsSpeakingEstimate {
  fluencyCoherence: number | null;
  lexicalResource: number | null;
  grammaticalRangeAccuracy: number | null;
  /** 仅在具备音频分析证据时才允许非 null，否则必须为 null（Not Assessed） */
  pronunciation: number | null;
}

export interface DimensionDetail {
  /** 评分依据（引用原始回答中的具体语言证据） */
  evidence?: string;
  /** 主要错误 */
  errors?: string;
  /** 改进建议 */
  suggestion?: string;
}

/** 一次评估记录（完整评分或部分评分） */
export interface AssessmentRecord {
  id: string;
  createdAt: string; // ISO datetime
  assessmentDate: string; // YYYY-MM-DD
  assessmentType: AssessmentType;
  rubricVersion: string;
  trainingDay: number | null; // 1–14，或 null 表示不在实验周期内
  source: RecordSource;
  assistanceStatus: AssistanceStatus;
  dimensionScores: Record<DimensionId, number | null>;
  dimensionDetails?: Partial<Record<DimensionId, DimensionDetail>>;
  /** 由程序计算，不采纳模型输出 */
  overall: number | null;
  /** true = 五维齐全的完整评分；false = Partial Assessment（归一化暂定分） */
  overallComplete: boolean;
  ieltsSpeaking: IeltsSpeakingEstimate | null;
  /** 仅限完整 40 题雅思式听力测试，按答对题数给出参考 Band */
  ieltsListening: { correct: number; band: number } | null;
  strengths: string[];
  weaknesses: string[];
  grammarCorrections: string[];
  vocabularyRecommendations: string[];
  notes?: string;
  /** 原始回答转录（PRD：评估必须引用原始回答） */
  transcript?: string;
  /** AI 给出的地道改写 */
  improvedAnswer?: string;
  /** 针对性改进建议（提示词 improvement_suggestions） */
  improvementSuggestions?: string[];
  /** 下一次训练计划（提示词 next_session_plan） */
  nextSessionPlan?: string[];
  /** 评估局限性说明（提示词 assessment_limitations） */
  assessmentLimitations?: string[];
  /** 演示数据永远不允许与真实记录混淆 */
  isDemo: boolean;
  /** 本次练习时长（分钟），可选 */
  practiceMinutes: number | null;
}

export interface TrialConfig {
  /** 用户自选的 Day 1 日期（YYYY-MM-DD），不绑定固定日历 */
  startDate: string | null;
  /** 每日训练时长版本 */
  dailyMinutes: 15 | 30 | 45 | 60 | 90;
  joined: boolean;
}

export type UiLanguage = "zh" | "en";

export interface Settings {
  language: UiLanguage;
  currentLevel: string;
  targetLevel: string;
  targetIeltsBand: string;
  examDate: string;
  dailyMinutes: 15 | 30 | 45 | 60 | 90;
  goals: string[];
  accent: string;
  difficulty: string;
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  language: "zh",
  currentLevel: "",
  targetLevel: "",
  targetIeltsBand: "",
  examDate: "",
  dailyMinutes: 90,
  goals: [],
  accent: "",
  difficulty: "",
  onboarded: false,
};

/** 导出/导入的数据包结构 */
export interface DataBundle {
  app: "english-progress-lab";
  schemaVersion: 1;
  exportedAt: string;
  records: AssessmentRecord[];
  settings: Settings;
  trial: TrialConfig;
}
