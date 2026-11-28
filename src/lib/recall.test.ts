import { describe, it, expect } from "vitest";
import { collectRecallDue, readRecallState, markRecallActivated } from "./recall";
import type { AssessmentRecord } from "./types";
import type { StorageLike2 } from "./recall";

function rec(partial: Partial<AssessmentRecord>): AssessmentRecord {
  return {
    id: partial.id ?? "r1",
    createdAt: "2026-11-01T09:00:00Z",
    assessmentDate: partial.assessmentDate ?? "2026-11-01",
    assessmentType: "practice",
    rubricVersion: "1.0",
    trainingDay: null,
    source: "manual",
    assistanceStatus: "independent",
    dimensionScores: { fluency: 70, grammar: 70, vocabulary: 70, listening: 70, reasoning: 70 },
    overall: 70,
    overallComplete: true,
    ieltsSpeaking: null,
    ieltsListening: null,
    strengths: [],
    weaknesses: [],
    grammarCorrections: partial.grammarCorrections ?? [],
    vocabularyRecommendations: partial.vocabularyRecommendations ?? [],
    isDemo: partial.isDemo ?? false,
    practiceMinutes: null,
  };
}

function mock(data: Record<string, string> = {}): StorageLike2 {
  const m = new Map(Object.entries(data));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

describe("collectRecallDue（三阶窗口）", () => {
  const r = rec({ assessmentDate: "2026-11-01", grammarCorrections: ["yesterday I go → yesterday I went"] });

  it("评估当天不出现；+1 天进入第 1 阶", () => {
    expect(collectRecallDue([r], {}, new Date(2026, 10, 1))).toHaveLength(0);
    const due = collectRecallDue([r], {}, new Date(2026, 10, 2));
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ stage: 1, wrong: "yesterday I go", right: "yesterday I went" });
  });

  it("s1 已激活：+3 天内不再出现，+3 天进入第 2 阶", () => {
    const st = mock();
    const key = collectRecallDue([r], readRecallState(st), new Date(2026, 10, 2))[0].key;
    markRecallActivated(st, key, 1, new Date(2026, 10, 2));
    expect(collectRecallDue([r], readRecallState(st), new Date(2026, 10, 3))).toHaveLength(0);
    const due = collectRecallDue([r], readRecallState(st), new Date(2026, 10, 4));
    expect(due).toHaveLength(1);
    expect(due[0].stage).toBe(3);
  });

  it("三阶全部激活后不再出现", () => {
    const st = mock();
    const key = collectRecallDue([r], readRecallState(st), new Date(2026, 10, 2))[0].key;
    markRecallActivated(st, key, 1, new Date(2026, 10, 2));
    markRecallActivated(st, key, 3, new Date(2026, 10, 4));
    markRecallActivated(st, key, 7, new Date(2026, 11, 1));
    expect(collectRecallDue([r], readRecallState(st), new Date(2026, 11, 10))).toHaveLength(0);
  });

  it("hiddenKeys 覆盖隐藏（演示模式激活只记内存）", () => {
    const demo = rec({ assessmentDate: "2026-11-01", grammarCorrections: ["a → b"], isDemo: true });
    const due = collectRecallDue([demo], {}, new Date(2026, 10, 5));
    expect(due).toHaveLength(1);
    const hidden = new Set(due.map((d) => d.key));
    expect(collectRecallDue([demo], {}, new Date(2026, 10, 5), hidden)).toHaveLength(0);
  });
});

describe("词汇条目解析与持久化", () => {
  it("「地道表达 (instead of 直译)」→ wrong 取直译部分", () => {
    const r = rec({ assessmentDate: "2026-11-01", vocabularyRecommendations: ["a significant improvement (instead of a big good change)"] });
    const due = collectRecallDue([r], {}, new Date(2026, 10, 2));
    expect(due[0]).toMatchObject({ kind: "vocab", wrong: "a big good change" });
  });
  it("markRecallActivated 持久化到存储", () => {
    const st = mock();
    const key = "k1";
    markRecallActivated(st, key, 1, new Date(2026, 10, 2));
    expect(readRecallState(st)[key].s1).toBe("2026-11-02");
  });
});
