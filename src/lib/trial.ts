/**
 * 14 天英语进阶实验：训练日计算、阶段划分、每日日程按时长版本缩放。
 * 用户从任意日期开始自己的 Day 1，不绑定固定日历。
 */

import type { AssessmentType, TrialConfig } from "./types";

export interface PhaseInfo {
  day: number;
  phase: "baseline" | "targeted" | "midpoint" | "adaptive" | "final";
  phaseEn: string;
  phaseZh: string;
}

/** 检查点日 → 应完成的测评类型。检查点成绩只认对应类型 + 本实验周期内的记录。 */
export const CHECKPOINT_TYPE: Readonly<Record<number, AssessmentType>> = {
  1: "baseline",
  7: "midpoint",
  14: "final",
};

export function isCheckpointDay(day: number): boolean {
  return day === 1 || day === 7 || day === 14;
}

export function phaseOf(day: number): Omit<PhaseInfo, "day"> {
  if (day === 1) return { phase: "baseline", phaseEn: "Baseline Assessment", phaseZh: "基线测评" };
  if (day <= 6) return { phase: "targeted", phaseEn: "Targeted Training", phaseZh: "定向训练" };
  if (day === 7) return { phase: "midpoint", phaseEn: "Midpoint Assessment", phaseZh: "中期测评" };
  if (day <= 13) return { phase: "adaptive", phaseEn: "Adaptive Training", phaseZh: "自适应训练" };
  return { phase: "final", phaseEn: "Final Assessment", phaseZh: "最终测评" };
}

/** 今天是 Day 几？1–14；未开始返回 null；已超过 14 天返回 14（完成态由 UI 判断） */
export function currentTrainingDay(trial: TrialConfig, today = new Date()): number | null {
  if (!trial.joined || !trial.startDate) return null;
  const start = parseLocalDate(trial.startDate);
  if (!start) return null;
  const startMid = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.round((todayMid.getTime() - startMid.getTime()) / 86400000);
  if (diffDays < 0) return null;
  return Math.min(14, diffDays + 1);
}

export function trainingDayOnDate(trial: TrialConfig, dateStr: string): number | null {
  if (!trial.joined || !trial.startDate) return null;
  const start = parseLocalDate(trial.startDate);
  const d = parseLocalDate(dateStr);
  if (!start || !d) return null;
  const diffDays = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
      new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime()) / 86400000
  );
  // 开始之前，或超出 14 天实验周期（D15+）：都不属于本实验的任何训练日。
  // 修复点：此前 Math.min(14, …) 会把 D15+ 的记录错误地归入 D14 槽位。
  if (diffDays < 0 || diffDays > 13) return null;
  return diffDays + 1;
}

/** YYYY-MM-DD → 本地时区 Date（避免 new Date("2026-01-01") 被当成 UTC） */
export function parseLocalDate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toLocalDateStr(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** 90 分钟版每日训练安排（模块，分钟） */
export const BASE_SCHEDULE: Array<{ en: string; zh: string; minutes: number }> = [
  { en: "Independent Speaking", zh: "独立口语", minutes: 20 },
  { en: "Delayed Recall & Vocabulary Activation", zh: "延迟回忆与词汇激活", minutes: 15 },
  { en: "Academic / Professional Speaking", zh: "学术或职场口语", minutes: 20 },
  { en: "Listening & Shadowing", zh: "听力与跟读", minutes: 25 },
  { en: "Assessment & Reflection", zh: "测评与复盘", minutes: 10 },
];

/**
 * 按每日可用总时长缩放日程。
 * 使用最大余数法把分钟数取整，保证各模块之和精确等于目标总时长。
 */
export function scaledSchedule(totalMinutes: number): Array<{ en: string; zh: string; minutes: number }> {
  const baseTotal = BASE_SCHEDULE.reduce((a, b) => a + b.minutes, 0); // 90
  const raw = BASE_SCHEDULE.map((m) => (m.minutes * totalMinutes) / baseTotal);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = totalMinutes - floors.reduce((a, b) => a + b, 0);
  // 余数按小数部分从大到小分配
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  const result = [...floors];
  let k = 0;
  while (remainder > 0) {
    result[order[k % order.length].i] += 1;
    remainder -= 1;
    k += 1;
  }
  return BASE_SCHEDULE.map((m, i) => ({ en: m.en, zh: m.zh, minutes: result[i] }));
}

/** 14 天进度完成度：已有训练记录的去重天数 / 应完成天数（上限 14） */
export function trialCompletion(recordDates: string[], trial: TrialConfig, today = new Date()): {
  daysDone: number;
  daysPlanned: number;
} {
  const todayDay = currentTrainingDay(trial, today);
  if (todayDay === null) return { daysDone: 0, daysPlanned: 0 };
  const daysPlanned = Math.min(14, todayDay);
  const valid = new Set(
    recordDates
      .map((d) => trainingDayOnDate(trial, d))
      .filter((n): n is number => n !== null && n >= 1 && n <= daysPlanned)
  );
  return { daysDone: valid.size, daysPlanned };
}

// ---------- 14 格 Day Tracker ----------

export type TrialDayState = "done" | "today" | "missed" | "upcoming";

export interface TrialDayStatus {
  day: number; // 1–14
  date: string; // YYYY-MM-DD
  state: TrialDayState;
  /** 该训练日最新一次有效评估的综合分（无记录为 null）；任何类型都算“当天有训练” */
  overall: number | null;
  /** Day 1 / 7 / 14 为基线 / 中期 / 最终测评日 */
  isCheckpoint: boolean;
  /**
   * 检查点成绩：只取「类型匹配 CHECKPOINT_TYPE 且落在本训练日」的记录。
   * 普通练习不会冒充检查点成绩；无匹配记录为 null（待完成）。
   * 非检查点日恒为 null。
   */
  checkpointScore: number | null;
  /** 该日期是否是今天（独立于 state：有记录的“今天”同时是 done + isToday） */
  isToday: boolean;
}

export interface TrackerRecord {
  assessmentDate: string;
  overall: number | null;
  /** 检查点匹配需要类型信息；缺省按 practice 对待（不影响检查点成绩） */
  assessmentType?: AssessmentType;
}

/**
 * 逐日状态：有记录 → done；今天无记录 → today；
 * 已过无记录 → missed（中性淡显，不做游戏化惩罚）；未到 → upcoming。
 * 同一训练日多条记录取日期最新的 overall。
 */
export function trialDayStatuses(
  trial: TrialConfig,
  records: TrackerRecord[],
  today = new Date()
): TrialDayStatus[] {
  const todayDay = currentTrainingDay(trial, today);
  if (!trial.joined || !trial.startDate || todayDay === null) return [];
  const todayStr = toLocalDateStr(today);

  // day → 该日最新 overall（按日期排序后取末条）
  const byDay = new Map<number, number | null>();
  // day → 该日最新「类型匹配检查点」的 overall
  const checkpointByDay = new Map<number, number | null>();
  const sorted = [...records].sort((a, b) => a.assessmentDate.localeCompare(b.assessmentDate));
  for (const r of sorted) {
    const day = trainingDayOnDate(trial, r.assessmentDate);
    if (day === null) continue;
    byDay.set(day, r.overall);
    const want = CHECKPOINT_TYPE[day];
    if (want && (r.assessmentType ?? "practice") === want) {
      checkpointByDay.set(day, r.overall);
    }
  }

  const start = parseLocalDate(trial.startDate)!;
  const out: TrialDayStatus[] = [];
  for (let day = 1; day <= 14; day++) {
    const d = new Date(start);
    d.setDate(d.getDate() + (day - 1));
    const date = toLocalDateStr(d);
    const hasRecord = byDay.has(day);
    const state: TrialDayState = hasRecord
      ? "done"
      : date === todayStr
        ? "today"
        : date < todayStr
          ? "missed"
          : "upcoming";
    out.push({
      day,
      date,
      state,
      overall: byDay.get(day) ?? null,
      isCheckpoint: isCheckpointDay(day),
      checkpointScore: checkpointByDay.get(day) ?? null,
      isToday: date === todayStr,
    });
  }
  return out;
}
