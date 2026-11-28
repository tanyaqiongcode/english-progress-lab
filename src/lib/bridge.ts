/**
 * 同源数据桥：读取雅思听口站（ielts-listen-speak-7plus）在同源
 * localStorage 里已有的训练数据。两站同属 tanyaqiongcode.github.io
 * origin，localStorage 天然互通，零迁移成本。
 *
 * 数据结构以 7plus 的写入端为准（勿单方面改约定）：
 * - ls7-checkin    { "YYYY-MM-DD": [bool, …] }     每日打卡勾选，≥3 项为打卡日
 * - ls7-dictation  { "YYYY-MM-DD": { ok, close, miss } }  每日听写三档计数
 * - ls7-placement  { tier, date }                  3 分钟定位测试结果
 *
 * 只读：桥永远不写 7plus 的键。
 */

import type { StorageLike } from "./storage";

export interface Ls7DictationDay {
  date: string;
  ok: number;
  close: number;
  miss: number;
  /** (ok + close×0.5) / (ok+close+miss)——与 7plus core.js 同口径（拼写/单复数错计半分）；总数为 0 时为 null */
  accuracy: number | null;
}

export interface Ls7Bridge {
  /** 定位测试档位（7plus core.TIER_LABELS 的 key）与日期 */
  placement: { tier: string; date: string } | null;
  /** 今日打卡 [已勾选数, 勾选项总数]（未打卡日为 [0, 0]）；无数据为 null */
  checkinToday: { date: string; checked: number; total: number } | null;
  /** 连续打卡天数（与 7plus 同口径：≥3 项勾选算打卡日） */
  streak: number;
  /** 听写历史（按日期升序，最多取最近 14 天） */
  dictation: Ls7DictationDay[];
  /** 听写总天数 */
  dictationDays: number;
}

function readJson(storage: StorageLike, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null; // 损坏数据按不存在处理
  }
}

function dateKey(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * 连续打卡天数（与 7plus main.js 同口径：当日 ≥3 项勾选记为打卡日）。
 * 今天尚未勾满 3 项时从昨天起算——早上打开不应显示 0 天。
 */
function calcStreak(checkin: Record<string, boolean[]>, today = new Date()): number {
  let streak = 0;
  const d = new Date(today);
  const todayRec = checkin[dateKey(d)];
  if (!(todayRec && todayRec.filter(Boolean).length >= 3)) {
    d.setDate(d.getDate() - 1);
  }
  for (let i = 0; i < 3650; i++) {
    const rec = checkin[dateKey(d)];
    if (rec && rec.filter(Boolean).length >= 3) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else break;
  }
  return streak;
}

export function readLs7Bridge(storage: StorageLike, today = new Date()): Ls7Bridge | null {
  const checkinRaw = readJson(storage, "ls7-checkin") as Record<string, boolean[]> | null;
  const dictationRaw = readJson(storage, "ls7-dictation") as Record<string, { ok?: number; close?: number; miss?: number }> | null;
  const placementRaw = readJson(storage, "ls7-placement") as { tier?: string; date?: string } | null;

  const hasCheckin = checkinRaw !== null && typeof checkinRaw === "object";
  const hasDictation = dictationRaw !== null && typeof dictationRaw === "object";
  const hasPlacement = placementRaw !== null && typeof placementRaw.tier === "string";
  if (!hasCheckin && !hasDictation && !hasPlacement) return null;

  // 今日打卡
  let checkinToday: Ls7Bridge["checkinToday"] = null;
  if (hasCheckin) {
    const todayStr = dateKey(today);
    const rec = (checkinRaw![todayStr] ?? []) as boolean[];
    checkinToday = { date: todayStr, checked: rec.filter(Boolean).length, total: rec.length };
  }

  // 听写历史：升序取最近 14 天
  const dictation: Ls7DictationDay[] = [];
  if (hasDictation) {
    const dates = Object.keys(dictationRaw!).sort();
    for (const date of dates.slice(-14)) {
      const d = dictationRaw![date];
      const ok = Number(d?.ok ?? 0);
      const close = Number(d?.close ?? 0);
      const miss = Number(d?.miss ?? 0);
      const total = ok + close + miss;
      dictation.push({
        date,
        ok,
        close,
        miss,
        // 7plus core.js 口径：close（拼写/单复数错）计半分
        accuracy: total > 0 ? (ok + close * 0.5) / total : null,
      });
    }
  }

  return {
    placement: hasPlacement ? { tier: placementRaw!.tier as string, date: String(placementRaw!.date ?? "") } : null,
    checkinToday,
    streak: hasCheckin ? calcStreak(checkinRaw!, today) : 0,
    dictation,
    dictationDays: hasDictation ? Object.keys(dictationRaw!).length : 0,
  };
}
