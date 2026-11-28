import { describe, it, expect } from "vitest";
import { generateDrill, isNumberDrillCorrect, normalizeAnswer, readNumberHistory, saveNumberSession } from "./numbers";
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

describe("generateDrill（六类易混数字）", () => {
  it("六类都能生成且 speak/display/accept 非空", () => {
    for (const cat of ["teen_ty", "percent", "date", "price", "duration", "big"] as const) {
      for (const seed of [1, 7, 42]) {
        const d = generateDrill(cat, seed);
        expect(d.speak.length).toBeGreaterThan(3);
        expect(d.display.length).toBeGreaterThan(0);
        expect(d.accept.length).toBeGreaterThan(0);
        expect(d.accept).toContain(normalizeAnswer(d.display));
      }
    }
  });
});

describe("isNumberDrillCorrect（数字或英文词两种形式都接受）", () => {
  it("-teen / -ty 互斥：thirteen ≠ thirty", () => {
    const d = { ...generateDrill("teen_ty", 5), display: "17", accept: [normalizeAnswer("seventeen"), "17"] };
    expect(isNumberDrillCorrect("17", d)).toBe(true);
    expect(isNumberDrillCorrect("seventeen", d)).toBe(true);
    expect(isNumberDrillCorrect("70", d)).toBe(false);
    expect(isNumberDrillCorrect("seventy", d)).toBe(false);
  });
  it("百分比：73.5% 与 words 形式都算对", () => {
    const d = generateDrill("percent", 11);
    const pctDrill = { ...d, display: "73.5%", accept: [normalizeAnswer("73.5%"), normalizeAnswer("seventy-three point five percent")] };
    expect(isNumberDrillCorrect("73.5%", pctDrill)).toBe(true);
    expect(isNumberDrillCorrect("73 point 5 percent", pctDrill)).toBe(true);
    expect(isNumberDrillCorrect("73%", pctDrill)).toBe(false);
  });
  it("价格：$12.50 接受多形式", () => {
    const d = { ...generateDrill("price", 3), display: "$12.50", accept: [normalizeAnswer("$12.50"), normalizeAnswer("12.50"), normalizeAnswer("twelve dollars and fifty cents"), normalizeAnswer("12 dollars 50")] };
    expect(isNumberDrillCorrect("$12.50", d)).toBe(true);
    expect(isNumberDrillCorrect("12.50", d)).toBe(true);
    expect(isNumberDrillCorrect("twelve dollars and fifty cents", d)).toBe(true);
    expect(isNumberDrillCorrect("12.05", d)).toBe(false);
  });
});

describe("数字训练会话存储（独立/辅助分开计）", () => {
  it("同日两轮：ind 与 asst 分桶累计", () => {
    const st = mockStorage();
    const today = new Date(2026, 11, 28);
    saveNumberSession(st, { dateKey: "", correct: 8, total: 10, assisted: false }, today);
    saveNumberSession(st, { dateKey: "", correct: 5, total: 10, assisted: true }, today);
    const hist = readNumberHistory(st);
    expect(hist["2026-12-28"]).toEqual({ ind: { c: 8, t: 10 }, asst: { c: 5, t: 10 } });
  });
});
