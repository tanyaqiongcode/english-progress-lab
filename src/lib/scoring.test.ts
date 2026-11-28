import { describe, it, expect } from "vitest";
import {
  computeOverall,
  round1,
  roundToHalf,
  sanitizeScore,
  ieltsSpeakingDisplay,
  ieltsListeningBand,
  deltaVsComparable,
  DEMO_DIMENSION_SCORES,
} from "./scoring";

describe("round1（常规四舍五入，一位小数）", () => {
  it("71.15 → 71.2（浮点修正生效）", () => {
    expect(round1(71.15)).toBe(71.2);
  });
  it("加权求和后的 71.14999999999999857 → 71.2", () => {
    const s = 72 * 0.25 + 70 * 0.2 + 72 * 0.2 + 75 * 0.2 + 65 * 0.15;
    expect(round1(s)).toBe(71.2);
  });
  it("71.14 → 71.1（不该进位的不进位）", () => {
    expect(round1(71.14)).toBe(71.1);
  });
  it("73.15 → 73.2", () => {
    expect(round1(73.15)).toBe(73.2);
  });
});

describe("computeOverall", () => {
  it("PRD 演示数据：五维加权 = 71.2（程序动态计算，非写死）", () => {
    const r = computeOverall(DEMO_DIMENSION_SCORES);
    expect(r.overall).toBe(71.2);
    expect(r.complete).toBe(true);
  });

  it("缺失维度不得按 0 分计算：权重 ≥ 0.5 时按已完成权重归一化", () => {
    // fluency 80 / grammar 70 / vocabulary 60 → 权重 0.65
    // 归一化: (80*0.25 + 70*0.20 + 60*0.20) / 0.65 = 46/0.65 = 70.7692 → 70.8
    const r = computeOverall({ fluency: 80, grammar: 70, vocabulary: 60, listening: null, reasoning: null });
    expect(r.overall).toBe(70.8);
    expect(r.complete).toBe(false);
    expect(r.assessedWeight).toBeCloseTo(0.65, 10);
  });

  it("已完成权重 < 0.5 时退化为简单平均，避免过度外推（单维 50 → 50 而非 250）", () => {
    const r = computeOverall({ fluency: null, grammar: null, vocabulary: 50, listening: null, reasoning: null });
    expect(r.overall).toBe(50);
    expect(r.complete).toBe(false);
    // 两个低权重维度：等权重下归一化与简单平均一致
    const r2 = computeOverall({ fluency: null, grammar: 60, vocabulary: 80, listening: null, reasoning: null });
    expect(r2.overall).toBe(70);
  });

  it("全部缺失 → null（Not Assessed，不是 0）", () => {
    const r = computeOverall({ fluency: null, grammar: null, vocabulary: null, listening: null, reasoning: null });
    expect(r.overall).toBeNull();
    expect(r.complete).toBe(false);
  });

  it("修改任一分数会实时改变综合分", () => {
    const base = { ...DEMO_DIMENSION_SCORES };
    const before = computeOverall(base).overall;
    base.reasoning = 75; // 65 → 75
    const after = computeOverall(base).overall;
    expect(after).not.toBe(before);
    expect(after).toBe(72.7); // +10×0.15 = +1.5 → 72.65 → 72.7
  });
});

describe("sanitizeScore", () => {
  it("null/undefined/空串 → null", () => {
    expect(sanitizeScore(null)).toBeNull();
    expect(sanitizeScore(undefined)).toBeNull();
    expect(sanitizeScore("")).toBeNull();
  });
  it("合法范围保留", () => {
    expect(sanitizeScore(0)).toBe(0);
    expect(sanitizeScore(100)).toBe(100);
    expect(sanitizeScore("72")).toBe(72);
  });
  it("越界抛出 RangeError", () => {
    expect(() => sanitizeScore(101)).toThrow(RangeError);
    expect(() => sanitizeScore(-1)).toThrow(RangeError);
    expect(() => sanitizeScore("abc")).toThrow(RangeError);
    expect(() => sanitizeScore(NaN)).toThrow(RangeError);
  });
});

describe("ieltsSpeakingDisplay（自定义百分制与 IELTS 严禁换算；这里只聚合 IELTS 四项自身）", () => {
  it("发音未评估 → 保守区间 + provisional（如 5.5/5.5/6.0 → 5.5–6.0）", () => {
    const d = ieltsSpeakingDisplay({ fluencyCoherence: 5.5, lexicalResource: 5.5, grammaticalRangeAccuracy: 6, pronunciation: null });
    expect(d.label).toBe("5.5–6.0");
    expect(d.complete).toBe(false);
  });

  it("四项齐全 → 单值对齐 0.5", () => {
    const d = ieltsSpeakingDisplay({ fluencyCoherence: 6, lexicalResource: 6, grammaticalRangeAccuracy: 6, pronunciation: 5.5 });
    expect(d.complete).toBe(true);
    expect(d.label).toBe("6.0");
  });

  it("全空 → 空标签", () => {
    const d = ieltsSpeakingDisplay({ fluencyCoherence: null, lexicalResource: null, grammaticalRangeAccuracy: null, pronunciation: null });
    expect(d.label).toBe("");
    expect(d.mean).toBeNull();
  });

  it("没有 IELTS 记录 → 空标签（不显示任何 band）", () => {
    expect(ieltsSpeakingDisplay(null).label).toBe("");
  });
});

describe("roundToHalf", () => {
  it("对齐 0.5 档", () => {
    expect(roundToHalf(6.2)).toBe(6);
    expect(roundToHalf(6.3)).toBe(6.5);
    expect(roundToHalf(8.4)).toBe(8.5);
    expect(roundToHalf(9.4)).toBe(9); // IELTS 最高 9.0，先舍入再封顶
    expect(roundToHalf(9.6)).toBe(9);
  });
});

describe("ieltsListeningBand（仅完整 40 题测试）", () => {
  it("常用档位", () => {
    expect(ieltsListeningBand(40)).toBe(9.0);
    expect(ieltsListeningBand(39)).toBe(9.0);
    expect(ieltsListeningBand(30)).toBe(7.0);
    expect(ieltsListeningBand(23)).toBe(6.0);
    expect(ieltsListeningBand(16)).toBe(5.0);
  });
  it("非法输入", () => {
    expect(ieltsListeningBand(41)).toBeNull();
    expect(ieltsListeningBand(-1)).toBeNull();
    expect(ieltsListeningBand(23.5)).toBeNull();
  });
});

describe("deltaVsComparable（可比性守门）", () => {
  const base = { rubricVersion: "1.0", assistanceStatus: "independent", overallComplete: true };
  it("基线 → 中期（同为实验前后测）可比", () => {
    const delta = deltaVsComparable(
      { overall: 73.2, assessmentType: "midpoint", ...base },
      { overall: 71.2, assessmentType: "baseline", ...base }
    );
    expect(delta).toBe(2);
  });
  it("practice 与 baseline 不可比 → null", () => {
    const delta = deltaVsComparable(
      { overall: 80, assessmentType: "practice", ...base },
      { overall: 71.2, assessmentType: "baseline", ...base }
    );
    expect(delta).toBeNull();
  });
  it("辅助条件不同不可比 → null", () => {
    const delta = deltaVsComparable(
      { overall: 80, assessmentType: "baseline", rubricVersion: "1.0", assistanceStatus: "assisted", overallComplete: true },
      { overall: 71.2, assessmentType: "baseline", rubricVersion: "1.0", assistanceStatus: "independent", overallComplete: true }
    );
    expect(delta).toBeNull();
  });
  it("规则版本不同不可比 → null", () => {
    const delta = deltaVsComparable(
      { overall: 80, assessmentType: "baseline", rubricVersion: "1.1", assistanceStatus: "independent", overallComplete: true },
      { overall: 71.2, assessmentType: "baseline", rubricVersion: "1.0", assistanceStatus: "independent", overallComplete: true }
    );
    expect(delta).toBeNull();
  });
  it("双方都是看稿朗读 → 不算能力进步（仅 independent 参与对比）", () => {
    const ra = { rubricVersion: "1.0", assistanceStatus: "reading_aloud", overallComplete: true };
    const delta = deltaVsComparable(
      { overall: 80, assessmentType: "practice", ...ra },
      { overall: 71.2, assessmentType: "practice", ...ra }
    );
    expect(delta).toBeNull();
  });
  it("部分评估与完整评分不得混比 → null", () => {
    const partial = { overall: 85, assessmentType: "midpoint", rubricVersion: "1.0", assistanceStatus: "independent", overallComplete: false };
    const delta = deltaVsComparable(
      partial,
      { overall: 71.2, assessmentType: "baseline", ...base }
    );
    expect(delta).toBeNull();
  });
  it("无历史 → null", () => {
    expect(deltaVsComparable({ overall: 80, assessmentType: "baseline", ...base }, null)).toBeNull();
  });
});
