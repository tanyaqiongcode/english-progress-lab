/**
 * 听写工作台数据层（TS 化自 7plus practice.js / core.js）。
 *
 * 口径与兼容约定：
 * - 历史写回 ls7-dictation（与 7plus 同键同形 {ok, close, miss}），老站与本站
 *   共享同一份数据互不丢记录；本站在该记录上可附加 assisted 标记
 *   （7plus 的渲染只读 ok/close/miss，附加字段不影响老站）；
 * - 正确率 = (ok + close×0.5) / done（拼写/单复数错计半分），acc 为 0–100 整数；
 * - 同句改判不重复累计：首次计数，改判做差量调整（与 7plus 一致）。
 */

import type { StorageLike } from "./storage";

export type DictationStatus = "ok" | "close" | "miss";

export interface DictationLine {
  text: string;
  status: DictationStatus | null;
}

export const LS7_DICTATION_KEY = "ls7-dictation";

export function splitTranscriptLines(raw: string): DictationLine[] {
  return raw
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map((text) => ({ text, status: null }));
}

export interface DictationScore {
  done: number;
  ok: number;
  close: number;
  miss: number;
  /** 0–100 整数；无已评分句子时为 null */
  acc: number | null;
}

export function calcDictationScore(statuses: Array<DictationStatus | null | undefined>): DictationScore {
  let ok = 0, close = 0, miss = 0;
  for (const st of statuses ?? []) {
    if (!st) continue;
    if (st === "ok") ok++;
    else if (st === "close") close++;
    else miss++;
  }
  const done = ok + close + miss;
  return {
    done,
    ok,
    close,
    miss,
    acc: done ? Math.round(((ok + close * 0.5) / done) * 100) : null,
  };
}

export interface DictationDayRecord {
  ok: number;
  close: number;
  miss: number;
  /** 当天曾提前查看原文（辅助听力）——7plus 渲染忽略本字段 */
  assisted?: boolean;
}

export function readDictationHistory(storage: StorageLike): Record<string, DictationDayRecord> {
  try {
    const raw = storage.getItem(LS7_DICTATION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DictationDayRecord>>;
    if (typeof parsed !== "object" || parsed === null) return {};
    // 只保留合法的日期记录（数值字段收敛，防坏数据）
    const out: Record<string, DictationDayRecord> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || typeof v !== "object" || v === null) continue;
      out[k] = {
        ok: Number(v.ok ?? 0) || 0,
        close: Number(v.close ?? 0) || 0,
        miss: Number(v.miss ?? 0) || 0,
        ...(v.assisted === true ? { assisted: true } : {}),
      };
    }
    return out;
  } catch {
    return {};
  }
}

function dayKey(d = new Date()): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** 首次标记计数；改判做差量调整（prev → next）。assisted 标记保留。 */
export function writeDictationMark(
  storage: StorageLike,
  prev: DictationStatus | null,
  next: DictationStatus,
  today = new Date()
): void {
  const history = readDictationHistory(storage);
  const k = dayKey(today);
  const rec: DictationDayRecord = history[k] ?? { ok: 0, close: 0, miss: 0 };
  if (prev) {
    if (rec[prev] > 0) rec[prev] -= 1;
  }
  rec[next] = (rec[next] ?? 0) + 1;
  history[k] = rec;
  try {
    storage.setItem(LS7_DICTATION_KEY, JSON.stringify(history));
  } catch {
    // 存储满等极端情况：静默失败，会话内状态不受影响
  }
}

/** 会话级「辅助听力」标记：提前展开整篇原文时置位（当天记录附加 assisted） */
export function markDictationAssisted(storage: StorageLike, today = new Date()): void {
  const history = readDictationHistory(storage);
  const k = dayKey(today);
  const rec: DictationDayRecord = history[k] ?? { ok: 0, close: 0, miss: 0 };
  rec.assisted = true;
  history[k] = rec;
  try {
    storage.setItem(LS7_DICTATION_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}
