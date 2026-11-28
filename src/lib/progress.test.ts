import { describe, it, expect } from "vitest";
import { progressComparison } from "./progress";
import type { AssessmentRecord } from "./types";

function rec(partial: Partial<AssessmentRecord>): AssessmentRecord {
  return {
    id: partial.id ?? Math.random().toString(36).slice(2),
    createdAt: partial.createdAt ?? "2026-11-01T09:00:00.000Z",
    assessmentDate: partial.assessmentDate ?? "2026-11-01",
    assessmentType: partial.assessmentType ?? "practice",
    rubricVersion: partial.rubricVersion ?? "1.0",
    trainingDay: partial.trainingDay ?? null,
    source: partial.source ?? "import",
    assistanceStatus: partial.assistanceStatus ?? "independent",
    dimensionScores: {
      fluency: 72,
      grammar: 70,
      vocabulary: 72,
      listening: 75,
      reasoning: 65,
    },
    dimensionDetails: undefined,
    overall: partial.overall ?? 71.2,
    overallComplete: partial.overallComplete ?? true,
    ieltsSpeaking: null,
    ieltsListening: null,
    strengths: [],
    weaknesses: [],
    grammarCorrections: [],
    vocabularyRecommendations: [],
    notes: undefined,
    isDemo: partial.isDemo ?? false,
    practiceMinutes: null,
  };
}

describe("progressComparison（三页共用比较口径）", () => {
  const base = rec({ assessmentDate: "2026-11-22", overall: 71.2, assessmentType: "baseline", trainingDay: 1 });
  const mid = rec({ assessmentDate: "2026-11-28", overall: 73.2, assessmentType: "midpoint", trainingDay: 7 });

  it("中期 vs 基线 → +2.0，比较对象 = D1 基线", () => {
    const c = progressComparison([base, mid], mid);
    expect(c.delta).toBe(2);
    expect(c.subject?.zh).toBe("D1 基线");
    expect(c.subject?.en).toBe("D1 baseline");
  });

  it("practice 只与 practice 可比", () => {
    const p1 = rec({ assessmentDate: "2026-11-23", overall: 70, assessmentType: "practice" });
    const p2 = rec({ assessmentDate: "2026-11-25", overall: 74, assessmentType: "practice" });
    const c = progressComparison([base, p1, p2], p2);
    expect(c.previous?.id).toBe(p1.id);
    expect(c.delta).toBe(4);
  });

  it("辅助条件不同 → 不可比，delta=null", () => {
    const assisted = rec({ assessmentDate: "2026-11-25", overall: 80, assessmentType: "midpoint", assistanceStatus: "assisted" });
    const c = progressComparison([base, assisted], assisted);
    expect(c.delta).toBeNull();
    expect(c.previous).toBeNull();
  });

  it("规则版本不同 → 不可比", () => {
    const v2 = rec({ assessmentDate: "2026-11-25", overall: 80, assessmentType: "midpoint", rubricVersion: "2.0" });
    const c = progressComparison([base, v2], v2);
    expect(c.delta).toBeNull();
  });

  it("无历史 → previous 为 null", () => {
    const c = progressComparison([base], base);
    expect(c.previous).toBeNull();
    expect(c.delta).toBeNull();
    expect(c.subject).toBeNull();
  });

  it("部分评估与完整评分不得混比 → delta=null（PRD 口径）", () => {
    const p = rec({ assessmentDate: "2026-11-25", overall: 74, assessmentType: "midpoint", overallComplete: false });
    const c = progressComparison([base, p], p);
    expect(c.delta).toBeNull();
  });

  it("辅助表达（assisted）记录之间不算能力进步", () => {
    const a1 = rec({ assessmentDate: "2026-11-23", overall: 70, assessmentType: "practice", assistanceStatus: "assisted" });
    const a2 = rec({ assessmentDate: "2026-11-25", overall: 80, assessmentType: "practice", assistanceStatus: "assisted" });
    const c = progressComparison([base, a1, a2], a2);
    expect(c.delta).toBeNull();
  });
});
