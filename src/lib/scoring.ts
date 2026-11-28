/**
 * 评分引擎：加权综合分、部分评估归一化、IELTS 预估的展示逻辑。
 *
 * 关键实现细节：
 * 1. round1 使用 1e-9 修正量：72×0.25+70×0.2+72×0.2+75×0.2+65×0.15 的
 *    浮点结果约为 71.14999999999999857…，直接 Math.round(x*10)/10 会得到
 *    71.1（错误）。加 1e-9 后按常规四舍五入得到 71.2。该修正量远大于
 *    double 精度误差（~1e-14），又远小于 0.05 的分档粒度，对所有 0–100
 *    分数安全。
 * 2. 综合分永远由本模块计算，绝不采纳模型输出的加权总分。
 * 3. 自定义百分制与 IELTS Band 之间没有任何换算函数——这是刻意为之。
 */

import { DIMENSIONS, type DimensionId, type IeltsSpeakingEstimate } from "./types";

/** 校验并归一化单维分数：null/undefined/空串 → null；越界抛出错误 */
export function sanitizeScore(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) {
    throw new RangeError(`Invalid score: ${String(value)}`);
  }
  if (n < 0 || n > 100) {
    throw new RangeError(`Score out of range 0-100: ${n}`);
  }
  return n;
}

/** 常规四舍五入保留一位小数（含浮点修正，见文件头说明） */
export function round1(x: number): number {
  return Math.round((x + 1e-9) * 10) / 10;
}

export interface OverallResult {
  /** null 表示一个维度都没评估 */
  overall: number | null;
  /** true = 五维齐全；false = Partial Assessment（按已完成权重归一化） */
  complete: boolean;
  /** 已完成维度的权重和（用于归一化展示） */
  assessedWeight: number;
}

/**
 * 计算综合评分。
 * - 五维齐全：加权求和，保留一位小数；
 * - 部分完成：按已完成维度权重重新归一化得到暂定分（PRD 规则）。
 *   仅当已完成权重 ≥ 0.5 时采用归一化，否则退化为已完成维度的简单
 *   平均——数学上归一化恒在 [0,100] 内（此前注释里“外推出 250”的
 *   例子有误），但低覆盖时已评估维度往往偏科，等权平均比加权归一化
 *   更保守、跨过 0.5 阈值前后的口径差异也是刻意为之的保守取舍。
 *   两种暂定分都必须由调用方标注 Partial Assessment，不得与完整
 *   评分混用（比较守门见 isComparablePair）；
 * - 结果始终夹取到 [0, 100]；
 * - 全部缺失：null（Not Assessed），绝不返回 0。
 */
export function computeOverall(
  scores: Record<DimensionId, number | null>
): OverallResult {
  let weighted = 0;
  let plain = 0;
  let assessedWeight = 0;
  let assessedCount = 0;
  for (const dim of DIMENSIONS) {
    const s = scores[dim.id];
    if (s === null || s === undefined) continue;
    weighted += s * dim.weight;
    plain += s;
    assessedWeight += dim.weight;
    assessedCount += 1;
  }
  if (assessedCount === 0) {
    return { overall: null, complete: false, assessedWeight: 0 };
  }
  if (assessedCount === DIMENSIONS.length) {
    return { overall: round1(weighted), complete: true, assessedWeight: 1 };
  }
  const provisional =
    assessedWeight >= 0.5 - 1e-9 ? weighted / assessedWeight : plain / assessedCount;
  const clamped = Math.min(100, Math.max(0, provisional));
  return { overall: round1(clamped), complete: false, assessedWeight };
}

/** 把 0–9 的 band 对齐到最近的 0.5 档 */
export function roundToHalf(x: number): number {
  const halves = Math.round((x + 1e-9) * 2) / 2;
  return Math.min(9, Math.max(0, halves));
}

export interface IeltsSpeakingDisplay {
  /** 单值（四项齐全时）或区间下限/上限（发音未评估时给出保守区间） */
  label: string;
  /** 全部四项齐全才算完整；否则必须展示 Provisional / 低置信度 */
  complete: boolean;
  mean: number | null;
}

/**
 * 由四项官方维度得到 IELTS Speaking 预估展示文本。
 * - 四项齐全：单项均值，对齐 0.5 档，例如 "6.0"；
 * - 发音未评估（只有转录时的正常情况）：对已评估三项取均值，
 *   展示为 [floor0.5(均值) – ceil0.5(均值)] 的保守区间，例如 5.67 → "5.5–6.0"，
 *   并要求调用方标注 Provisional assessment；
 * - 全部缺失：label 为 null 串，调用方应显示 Not Assessed。
 */
export function ieltsSpeakingDisplay(
  est: IeltsSpeakingEstimate | null
): IeltsSpeakingDisplay {
  if (!est) return { label: "", complete: false, mean: null };
  const values = [
    est.fluencyCoherence,
    est.lexicalResource,
    est.grammaticalRangeAccuracy,
    // 发音只有在有音频分析证据时才参与；文本转录不得凭空给出
    ...(est.pronunciation !== null ? [est.pronunciation] : []),
  ].filter((v): v is number => v !== null && v !== undefined);
  if (values.length === 0) {
    return { label: "", complete: false, mean: null };
  }
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const complete =
    est.pronunciation !== null &&
    est.fluencyCoherence !== null &&
    est.lexicalResource !== null &&
    est.grammaticalRangeAccuracy !== null;
  if (complete) {
    return { label: roundToHalf(mean).toFixed(1), complete, mean };
  }
  const low = Math.floor((mean + 1e-9) * 2) / 2;
  const high = Math.ceil((mean - 1e-9) * 2) / 2;
  const label =
    low === high ? low.toFixed(1) : `${low.toFixed(1)}–${high.toFixed(1)}`;
  return { label, complete, mean };
}

/**
 * 完整 40 题雅思式听力测试的参考 Band 对照。
 * 仅用于"完整且有明确答案的 40 题测试"，禁止从短篇练习推断。
 * 对照表为公开常用的近似换算，标注为参考值。
 */
const IELTS_LISTENING_BAND_TABLE: Array<[number, number]> = [
  [39, 9.0],
  [37, 8.5],
  [35, 8.0],
  [32, 7.5],
  [30, 7.0],
  [26, 6.5],
  [23, 6.0],
  [18, 5.5],
  [16, 5.0],
  [13, 4.5],
  [10, 4.0],
  [8, 3.5],
  [6, 3.0],
  [4, 2.5],
];

export function ieltsListeningBand(correct: number): number | null {
  if (!Number.isInteger(correct) || correct < 0 || correct > 40) return null;
  for (const [min, band] of IELTS_LISTENING_BAND_TABLE) {
    if (correct >= min) return band;
  }
  return 2.0;
}

const TRIAL_TYPES = new Set(["baseline", "midpoint", "final"]);

export function isComparableRole(a: string, b: string): boolean {
  if (TRIAL_TYPES.has(a) && TRIAL_TYPES.has(b)) return true;
  return a === b;
}

/**
 * 两条记录是否可用于“能力进步”比较（唯一守门实现，progress.ts 与
 * 分享卡共用）：
 * - 两边都必须是完整评分（五维齐全）——完整与部分评估不得混比；
 * - 双方辅助条件一致且必须为 independent——types.ts 的既定设计：
 *   “只有 independent 才计入独立能力对比”，两次看稿朗读之间的
 *   差值不是能力进步；
 * - 同规则版本 + 同类评估角色（前后测彼此可比，practice 只比 practice）。
 */
export interface ComparablePairInput {
  overall: number;
  overallComplete: boolean;
  assessmentType: string;
  rubricVersion: string;
  assistanceStatus: string;
}

export function isComparablePair(
  current: ComparablePairInput,
  previous: ComparablePairInput
): boolean {
  return (
    current.overallComplete === true &&
    previous.overallComplete === true &&
    current.assistanceStatus === "independent" &&
    previous.assistanceStatus === "independent" &&
    previous.rubricVersion === current.rubricVersion &&
    isComparableRole(previous.assessmentType, current.assessmentType)
  );
}

/** 与上一次“可比”记录的分数差。守门见 isComparablePair。 */
export function deltaVsComparable(
  current: ComparablePairInput,
  previous: ComparablePairInput | null
): number | null {
  if (!previous) return null;
  if (!isComparablePair(current, previous)) {
    // 条件不可比时明确返回 null，调用方不得宣称进步或退步
    return null;
  }
  return round1(current.overall - previous.overall);
}

/** 演示数据（PRD 示例）：必须由程序算出 71.2，禁止写死总分 */
export const DEMO_DIMENSION_SCORES: Record<DimensionId, number | null> = {
  fluency: 72,
  grammar: 70,
  vocabulary: 72,
  listening: 75,
  reasoning: 65,
};
