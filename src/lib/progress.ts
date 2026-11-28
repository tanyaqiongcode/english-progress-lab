/**
 * 统一的进步比较逻辑（Dashboard / 报告详情 / 进步追踪三处共用）。
 *
 * 可比条件与 scoring.deltaVsComparable 的守门完全一致：
 * 同规则版本 + 同辅助条件 + 同类评估角色（前后测彼此可比，practice 只比 practice）。
 * 任何页面都不得自建筛选逻辑——之前 Dashboard 显示 +2.0 而报告页显示
 * "无可比历史记录"（硬编码 delta={null}）就是口径分裂的结果。
 */

import { isComparablePair, round1 } from "./scoring";
import type { AssessmentRecord } from "./types";

export interface ComparisonSubject {
  zh: string;
  en: string;
}

export interface ProgressComparison {
  /** 可比的上一条记录（无则 null） */
  previous: AssessmentRecord | null;
  /** current.overall - previous.overall（一位小数）；不可比或无 previous 时为 null */
  delta: number | null;
  /** 比较对象说明，如 “D1 基线”、“上次练习”；无 previous 时为 null */
  subject: ComparisonSubject | null;
}

const SUBJECT_LABEL: Record<string, { zh: string; en: string }> = {
  baseline: { zh: "基线", en: "baseline" },
  midpoint: { zh: "中期测评", en: "midpoint" },
  final: { zh: "最终测评", en: "final" },
};

function subjectOf(prev: AssessmentRecord): ComparisonSubject {
  const base = SUBJECT_LABEL[prev.assessmentType];
  if (!base) return { zh: "上次练习", en: "last practice" };
  // 记录上的 trainingDay 来自录入时的实验定位；演示数据固定为 D1/D7
  return prev.trainingDay
    ? { zh: `D${prev.trainingDay} ${base.zh}`, en: `D${prev.trainingDay} ${base.en}` }
    : base;
}

/** 按评估日期升序排序（同日按 createdAt 决胜） */
export function sortByDateAsc(records: AssessmentRecord[]): AssessmentRecord[] {
  return [...records].sort((a, b) =>
    a.assessmentDate === b.assessmentDate
      ? a.createdAt.localeCompare(b.createdAt)
      : a.assessmentDate.localeCompare(b.assessmentDate)
  );
}

/** 在全部记录里找 current 之前最近的一条可比记录。 */
export function findComparablePrevious(
  records: AssessmentRecord[],
  current: AssessmentRecord
): AssessmentRecord | null {
  if (current.overall === null || !current.overallComplete) return null;
  const cur = {
    overall: current.overall,
    overallComplete: current.overallComplete,
    assessmentType: current.assessmentType,
    rubricVersion: current.rubricVersion,
    assistanceStatus: current.assistanceStatus,
  };
  const asc = sortByDateAsc(records);
  const idx = asc.findIndex((r) => r.id === current.id);
  const before = idx >= 0 ? asc.slice(0, idx) : asc.filter((r) => r.id !== current.id);
  for (let i = before.length - 1; i >= 0; i--) {
    const cand = before[i];
    if (cand.overall === null || !cand.overallComplete) continue;
    const prevInput = {
      overall: cand.overall,
      overallComplete: cand.overallComplete,
      assessmentType: cand.assessmentType,
      rubricVersion: cand.rubricVersion,
      assistanceStatus: cand.assistanceStatus,
    };
    if (isComparablePair(cur, prevInput)) return cand;
  }
  return null;
}

/** 一次完整的比较：previous + delta + 比较对象说明。 */
export function progressComparison(
  records: AssessmentRecord[],
  current: AssessmentRecord
): ProgressComparison {
  const prev = current.overall === null ? null : findComparablePrevious(records, current);
  if (!prev || prev.overall === null || current.overall === null) {
    return { previous: prev, delta: null, subject: prev ? subjectOf(prev) : null };
  }
  return { previous: prev, delta: round1(current.overall - prev.overall), subject: subjectOf(prev) };
}
