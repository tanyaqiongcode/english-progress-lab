/**
 * 延迟回忆激活队列（PRD 第 9 节 · Measure improvement, not memorization）：
 * 从真实记录的 grammarCorrections / vocabularyRecommendations 中，
 * 按评估日期 +1 / +3 / +7 天三阶激活（当天到期的进今日队列）。
 * 状态存 epl.v1.recall：{ [itemKey]: { s1?, s3?, s7? } }（完成日期）。
 */

import type { AssessmentRecord } from "./types";

export type RecallStage = 1 | 3 | 7;

export interface RecallItem {
  /** 稳定键：记录 id + 条目内容 hash */
  key: string;
  recordId: string;
  assessmentDate: string;
  stage: RecallStage;
  kind: "grammar" | "vocab";
  /** 错误表达（展示给用户，正确答案默认遮挡） */
  wrong: string;
  /** 正确/地道表达（点击展开核对） */
  right: string;
}

export type RecallState = Record<string, { s1?: string; s3?: string; s7?: string }>;

export const RECALL_KEY = "epl.v1.recall";

function itemKey(recordId: string, text: string): string {
  // 简单稳定 hash（FNV-1a 32 位），避免键里塞长文本
  let h = 0x811c9dc5;
  const src = `${recordId}::${text}`;
  for (let i = 0; i < src.length; i++) {
    h ^= src.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function dayDiff(fromDate: string, today: Date): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromDate);
  if (!m) return -1;
  const from = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const to = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}

/**
 * 收集今日应激活的条目。
 * 三阶窗口：+1 / +3 / +7 天到期；某阶已激活后进入下一阶的等待期。
 * 已完成全部三阶（s7 存在）的条目不再出现。
 */
export function collectRecallDue(
  records: AssessmentRecord[],
  state: RecallState,
  today = new Date(),
  /** 临时隐藏键（演示模式下已激活的条目只记内存，不落盘） */
  hiddenKeys?: Set<string>
): RecallItem[] {
  const due: RecallItem[] = [];
  for (const r of records) {
    if (dayDiff(r.assessmentDate, today) < 1) continue; // 评估当天不算，次日才进回忆
    const push = (kind: "grammar" | "vocab", wrong: string, right: string) => {
      const key = itemKey(r.id, wrong);
      const st = state[key] ?? {};
      let stage: RecallStage | null = null;
      if (!st.s1 && dayDiff(r.assessmentDate, today) >= 1) stage = 1;
      else if (st.s1 && !st.s3 && dayDiff(r.assessmentDate, today) >= 3) stage = 3;
      else if (st.s3 && !st.s7 && dayDiff(r.assessmentDate, today) >= 7) stage = 7;
      if (stage === null || st[`s${stage}` as "s1" | "s3" | "s7"]) return;
      if (hiddenKeys?.has(key)) return;
      due.push({ key, recordId: r.id, assessmentDate: r.assessmentDate, stage, kind, wrong, right });
    };
    for (const g of r.grammarCorrections ?? []) {
      const [wrong, right] = g.split(" → ").map((x) => x.trim());
      if (wrong && right) push("grammar", wrong, right);
    }
    for (const v of r.vocabularyRecommendations ?? []) {
      // 「地道表达 (instead of 直译)」→ 展示直译部分，地道部分为回忆目标
      const m = /\(instead of\s+(.+)\)\s*$/.exec(v);
      if (m) push("vocab", m[1].trim(), v.replace(/\s*\(instead of\s+.+\)\s*$/, "").trim());
      else push("vocab", v, v); // 无对照结构时整条展示
    }
  }
  return due.sort((a, b) => a.assessmentDate.localeCompare(b.assessmentDate));
}

export function readRecallState(storage: StorageLike2): RecallState {
  try {
    const raw = storage.getItem(RECALL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as RecallState) : {};
  } catch {
    return {};
  }
}

/** 标记某条目某阶段已激活（记录完成日期） */
export function markRecallActivated(storage: StorageLike2, key: string, stage: RecallStage, today = new Date()): void {
  const state = readRecallState(storage);
  const st = state[key] ?? {};
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (stage === 1) st.s1 = date;
  if (stage === 3) st.s3 = date;
  if (stage === 7) st.s7 = date;
  state[key] = st;
  try {
    storage.setItem(RECALL_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

/** 存储后端最小接口（复用 storage.ts 的可注入设计，避免循环依赖） */
export interface StorageLike2 {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
