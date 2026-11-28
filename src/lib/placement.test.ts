import { describe, it, expect } from "vitest";
import { placementResult, tierOf, vocabEstimate, TIER_TO_LEVEL_KEY } from "./placement";

const full = (over: Partial<Parameters<typeof placementResult>[0]> = {}) => ({
  vocabRows: [1, 1, 0, 0, 0],
  listenMarks: [2, 2, 1, 1],
  playCounts: [1, 1, 1, 1],
  speakMarks: [1, 1, 0, 0, 1, 0],
  ...over,
});

describe("tierOf（训练分组经验阈值）", () => {
  it("75/45 边界", () => {
    expect(tierOf(75)).toBe("8-9");
    expect(tierOf(74.9)).toBe("7-8");
    expect(tierOf(45)).toBe("7-8");
    expect(tierOf(44.9)).toBe("5-7");
  });
});

describe("vocabEstimate（连续「都认识」行数）", () => {
  it("连续 2 行都认识 → ≈6000（不连续即止）", () => {
    expect(vocabEstimate([1, 1, 0, 1, 1]).est).toBe("≈ 6000");
  });
  it("全部认识 → ≈12000+", () => {
    expect(vocabEstimate([1, 1, 1, 1, 1]).est).toBe("≈ 12000+");
  });
});

describe("placementResult（完成度强校验 + 短板定档）", () => {
  it("缺盲听播放记录 → incomplete 并给出缺失清单", () => {
    const r = placementResult(full({ playCounts: [1, 0, 1, 1] }));
    expect(r.complete).toBe(false);
    if (!r.complete) expect(r.missing[0]).toContain("模块 B");
  });
  it("模块 C 未答完 → incomplete", () => {
    const r = placementResult(full({ speakMarks: [1, 0, 1, 0, 1] }));
    expect(r.complete).toBe(false);
    if (!r.complete) expect(r.missing[0]).toContain("模块 C");
  });
  it("全项完成 → 按短板定档；盲听偏弱时短板在听", () => {
    const r = placementResult(full({ listenMarks: [2, 1, 1, 0], speakMarks: [1, 1, 1, 1, 1, 1], vocabRows: [1, 1, 1, 1, 1] }));
    expect(r.complete).toBe(true);
    if (r.complete) {
      expect(r.tiers.listen).toBe("7-8");
      expect(r.weakest).toBe("7-8");
      expect(TIER_TO_LEVEL_KEY[r.weakest]).toBe("obLevelB2");
    }
  });
});
