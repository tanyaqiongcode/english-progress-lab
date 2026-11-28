import { describe, it, expect } from "vitest";
import { readLs7Bridge } from "./bridge";
import type { StorageLike } from "./storage";

function mockStorage(data: Record<string, string>): StorageLike {
  const m = new Map<string, string>(Object.entries(data));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

describe("readLs7Bridge（同源数据桥，只读 7plus 键）", () => {
  it("无 7plus 数据 → null", () => {
    expect(readLs7Bridge(mockStorage({}))).toBeNull();
    expect(readLs7Bridge(mockStorage({ "epl.v1.records": "[]" }))).toBeNull();
  });

  it("打卡：今日勾选数与连续天数（≥3 项算打卡日，与 7plus 同口径）", () => {
    const today = new Date(2026, 11, 28);
    const store: Record<string, boolean[]> = {
      "2026-12-28": [true, true, true, false], // 今天，3 项
      "2026-12-27": [true, true, false, false], // 2 项 → 打卡链断
      "2026-12-26": [true, true, true, true],
    };
    const b = readLs7Bridge(mockStorage({ "ls7-checkin": JSON.stringify(store) }), today);
    expect(b).not.toBeNull();
    expect(b!.checkinToday).toEqual({ date: "2026-12-28", checked: 3, total: 4 });
    expect(b!.streak).toBe(1); // 27 日只有 2 项，链条到今天为止
  });

  it("听写：准确率与 14 天窗口", () => {
    const today = new Date(2026, 11, 28);
    const store: Record<string, { ok: number; close: number; miss: number }> = {};
    for (let i = 1; i <= 20; i++) {
      const mm = String(11).padStart(2, "0");
      const dd = String(i).padStart(2, "0");
      store[`2026-${mm}-${dd}`] = { ok: 8, close: 2, miss: i % 3 };
    }
    const b = readLs7Bridge(mockStorage({ "ls7-dictation": JSON.stringify(store) }), today);
    expect(b!.dictationDays).toBe(20);
    expect(b!.dictation).toHaveLength(14); // 只取最近 14 天
    expect(b!.dictation[0].date).toBe("2026-11-07");
    expect(b!.dictation[0].accuracy).toBeCloseTo(9 / 11, 5); // i=7 → miss=1；(8+2×0.5)/11 与 7plus 同口径
  });

  it("placement 结构映射", () => {
    const b = readLs7Bridge(mockStorage({ "ls7-placement": JSON.stringify({ tier: "t57", date: "2026-12-01" }) }));
    expect(b!.placement).toEqual({ tier: "t57", date: "2026-12-01" });
  });

  it("损坏 JSON 按不存在处理", () => {
    expect(readLs7Bridge(mockStorage({ "ls7-checkin": "{broken" }))).toBeNull();
  });

  it("早晨场景：今天未打满 3 项 → 从昨天起算连续天数", () => {
    const today = new Date(2026, 11, 28);
    const store: Record<string, boolean[]> = {
      "2026-12-28": [true, false, false], // 今天只勾了 1 项
      "2026-12-27": [true, true, true],
      "2026-12-26": [true, true, true],
    };
    const b = readLs7Bridge(mockStorage({ "ls7-checkin": JSON.stringify(store) }), today);
    expect(b!.streak).toBe(2); // 不因早上没打满而显示 0
  });
});
