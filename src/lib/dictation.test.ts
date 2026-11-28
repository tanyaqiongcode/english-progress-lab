import { describe, it, expect } from "vitest";
import {
  splitTranscriptLines,
  calcDictationScore,
  readDictationHistory,
  writeDictationMark,
  markDictationAssisted,
} from "./dictation";
import type { StorageLike } from "./storage";

function mockStorage(initial: Record<string, string> = {}): StorageLike & { dump(): string } {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    dump: () => JSON.stringify(Object.fromEntries(m)),
  };
}

describe("splitTranscriptLines", () => {
  it("按行拆分、去空白、丢空行", () => {
    const lines = splitTranscriptLines("  First line. \n\nSecond line.\n");
    expect(lines.map((l) => l.text)).toEqual(["First line.", "Second line."]);
    expect(lines.every((l) => l.status === null)).toBe(true);
  });
});

describe("calcDictationScore（ok=1，close=0.5，miss=0）", () => {
  it("半分口径与 7plus core.js 一致", () => {
    const r = calcDictationScore(["ok", "close", "miss", "ok", null]);
    expect(r).toEqual({ done: 4, ok: 2, close: 1, miss: 1, acc: 63 }); // (2+0.5)/4 = 62.5 → 63
  });
  it("无已评分句子 → acc 为 null", () => {
    expect(calcDictationScore([null, null]).acc).toBeNull();
  });
});

describe("writeDictationMark（ls7-dictation 同键写回）", () => {
  it("首次计数；改判差量调整；保留 assisted 与老数据", () => {
    const existing: Record<string, { ok: number; close: number; miss: number }> = {
      "2026-11-20": { ok: 3, close: 1, miss: 2 },
    };
    const st = mockStorage({ "ls7-dictation": JSON.stringify(existing) });
    const today = new Date(2026, 11, 28);
    writeDictationMark(st, null, "ok", today);
    writeDictationMark(st, null, "close", today);
    writeDictationMark(st, "close", "ok", today); // 改判：close-1 ok+1
    markDictationAssisted(st, today);
    const hist = readDictationHistory(st);
    expect(hist["2026-11-20"]).toEqual({ ok: 3, close: 1, miss: 2 }); // 老记录不动
    expect(hist["2026-12-28"]).toEqual({ ok: 2, close: 0, miss: 0, assisted: true });
  });
  it("改判不把计数打成负数", () => {
    const st = mockStorage({});
    const today = new Date(2026, 11, 28);
    writeDictationMark(st, "ok", "miss", today); // prev 无记录也不炸
    expect(readDictationHistory(st)["2026-12-28"]).toEqual({ ok: 0, close: 0, miss: 1 });
  });
  it("损坏 JSON 按空历史处理", () => {
    expect(readDictationHistory(mockStorage({ "ls7-dictation": "{bad" }))).toEqual({});
  });
});
