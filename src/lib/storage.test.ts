import { describe, it, expect, beforeEach } from "vitest";
import {
  setStorageBackend,
  loadRecords,
  saveRecords,
  loadSettings,
  saveSettings,
  loadTrial,
  saveTrial,
  clearAllData,
  exportBundle,
  parseImported,
  loadDemoActive,
  saveDemoActive,
  loadDemoRecords,
  saveDemoRecords,
  loadDemoTrial,
  saveDemoTrial,
  type StorageLike,
} from "./storage";
import { computeOverall, DEMO_DIMENSION_SCORES } from "./scoring";
import type { AssessmentRecord } from "./types";
import { makeDemoBaseline } from "./demo";

function mockStorage(): StorageLike & { dump(): string } {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    dump: () => JSON.stringify(Object.fromEntries(m)),
  };
}

const rec = (over: Partial<AssessmentRecord> = {}): AssessmentRecord => {
  const overall = computeOverall(DEMO_DIMENSION_SCORES);
  return {
    id: "r1",
    createdAt: "2026-11-28T10:00:00Z",
    assessmentDate: "2026-11-28",
    assessmentType: "baseline",
    rubricVersion: "1.0",
    trainingDay: 1,
    source: "manual",
    assistanceStatus: "independent",
    dimensionScores: { ...DEMO_DIMENSION_SCORES },
    overall: overall.overall,
    overallComplete: true,
    ieltsSpeaking: null,
    ieltsListening: null,
    strengths: [],
    weaknesses: [],
    grammarCorrections: [],
    vocabularyRecommendations: [],
    isDemo: false,
    practiceMinutes: null,
    ...over,
  };
};

let s: ReturnType<typeof mockStorage>;
beforeEach(() => {
  s = mockStorage();
  setStorageBackend(s);
});

describe("持久化（刷新后仍在）", () => {
  it("records round-trip", () => {
    const records = [rec(), rec({ id: "r2", assessmentDate: "2026-11-29" })];
    saveRecords(records);
    expect(loadRecords()).toHaveLength(2);
    expect(loadRecords()[0].id).toBe("r1");
    expect(loadRecords()[0].overall).toBe(71.2);
  });
  it("settings / trial round-trip", () => {
    saveSettings({ ...loadSettings(), language: "en", onboarded: true });
    expect(loadSettings().language).toBe("en");
    expect(loadSettings().onboarded).toBe(true);
    saveTrial({ startDate: "2026-11-28", dailyMinutes: 45, joined: true });
    expect(loadTrial()).toEqual({ startDate: "2026-11-28", dailyMinutes: 45, joined: true });
  });
  it("损坏 JSON 按空数据处理，不崩溃", () => {
    s.setItem("epl.v1.records", "{broken json!!");
    expect(loadRecords()).toEqual([]);
  });
  it("清除全部数据", () => {
    saveRecords([rec()]);
    clearAllData();
    expect(loadRecords()).toEqual([]);
    expect(loadSettings().onboarded).toBe(false);
  });
});

describe("parseImported（AI JSON 导入校验）", () => {
  it("接受 snake_case 的 AI 输出，总分重算，不采纳外部 overall", () => {
    const r = parseImported({
      assessment_type: "practice",
      assistance_status: "independent",
      dimension_scores: { fluency: 80, grammar: 70, vocabulary: 60, listening: null, reasoning: null },
      overall: 999, // 必须忽略
    });
    expect(r.records).toHaveLength(1);
    expect(r.records[0].overall).toBe(70.8); // (80*.25+70*.2+60*.2)/0.65 = 70.77 → 70.8
    expect(r.records[0].overallComplete).toBe(false);
    expect(r.records[0].source).toBe("import");
  });

  it("越界分数按未评估处理并给出 warning，绝不静默置 0", () => {
    const r = parseImported({
      dimension_scores: { fluency: 150, grammar: -3, vocabulary: 50, listening: null, reasoning: null },
    });
    expect(r.records[0].dimensionScores.fluency).toBeNull();
    expect(r.records[0].dimensionScores.grammar).toBeNull();
    expect(r.records[0].dimensionScores.vocabulary).toBe(50);
    expect(r.warnings.some((w) => w.includes("fluency"))).toBe(true);
    // 只有一个有效维度 → 简单平均暂定分 50（不外推）
    expect(r.records[0].overall).toBe(50);
  });

  it("IELTS band 越界 → 未评估", () => {
    const r = parseImported({
      dimension_scores: { fluency: 60, grammar: null, vocabulary: null, listening: null, reasoning: null },
      ielts_speaking_estimate: { fluency_and_coherence: 9.5, lexical_resource: 6, grammatical_range_and_accuracy: 6, pronunciation: 7 },
    });
    expect(r.records[0].ieltsSpeaking?.fluencyCoherence).toBeNull();
    expect(r.records[0].ieltsSpeaking?.lexicalResource).toBe(6);
  });

  it("无音频时外部给出发音分数仍会被保留（校验由提示词约束），但 band 值非法会被拒绝", () => {
    // 合法值 0-9 内的发音可以被导入，是否可信由 assessment_limitations 声明约束
    const r = parseImported({
      dimension_scores: { fluency: 60, grammar: 60, vocabulary: 60, listening: 60, reasoning: 60 },
      ielts_speaking_estimate: { fluency_and_coherence: 6, lexical_resource: 6, grammatical_range_and_accuracy: 6, pronunciation: 6 },
    });
    expect(r.records[0].ieltsSpeaking?.pronunciation).toBe(6);
  });

  it("40 题听力查表换算，不采纳外部 band", () => {
    const r = parseImported({
      dimension_scores: { fluency: 60, grammar: 60, vocabulary: 60, listening: 60, reasoning: 60 },
      ielts_listening: { correct: 30, band: 8.5 },
    });
    expect(r.records[0].ieltsListening?.correct).toBe(30);
    expect(r.records[0].ieltsListening?.band).toBe(7.0); // 查表：30 → 7.0
  });

  it("完整备份包带回 settings 与 trial", () => {
    const demo = makeDemoBaseline();
    const bundle = exportBundle([demo], { ...loadSettings(), language: "en" }, { startDate: "2026-11-28", dailyMinutes: 60, joined: true });
    const r = parseImported(JSON.parse(JSON.stringify(bundle)));
    expect(r.records[0].id).toBe("demo-baseline-1");
    expect(r.records[0].isDemo).toBe(true);
    expect(r.settings?.language).toBe("en");
    expect(r.trial?.dailyMinutes).toBe(60);
  });

  it("非法输入抛错", () => {
    expect(() => parseImported("not an object")).toThrow();
    expect(() => parseImported({ foo: 1 })).toThrow();
    expect(() => parseImported({ dimension_scores: { fluency: null, grammar: null, vocabulary: null, listening: null, reasoning: null } })).toThrow();
  });
});

describe("导出→导入一致性", () => {
  it("备份文件解析后记录等价", () => {
    const records = [rec(), rec({ id: "r2", overall: null, overallComplete: false, dimensionScores: { ...DEMO_DIMENSION_SCORES, listening: null, reasoning: null, vocabulary: null, grammar: null } })];
    const bundle = exportBundle(records, loadSettings(), loadTrial());
    const r = parseImported(JSON.parse(JSON.stringify(bundle)));
    expect(r.records.map((x) => x.id).sort()).toEqual(["r1", "r2"]);
    const r2 = r.records.find((x) => x.id === "r2")!;
    expect(r2.overallComplete).toBe(false);
    expect(r2.overall).toBe(72); // 72/0.25 = 72 归一化
  });
});

describe("演示命名空间隔离（epl.v1.demo.*）", () => {
  let s: ReturnType<typeof mockStorage>;
  beforeEach(() => {
    s = mockStorage();
    setStorageBackend(s);
  });

  it("demo 键与真实键互不重叠", () => {
    saveRecords([{ ...makeDemoBaseline(), isDemo: false, source: "manual", id: "real-1" }]);
    saveDemoRecords([makeDemoBaseline()]);
    saveTrial({ startDate: "2026-11-01", joined: true, dailyMinutes: 90 });
    saveDemoTrial({ startDate: "2026-11-22", joined: true, dailyMinutes: 90 });
    expect(loadRecords()).toHaveLength(1);
    expect(loadRecords()[0].isDemo).toBe(false);
    expect(loadDemoRecords()).toHaveLength(1);
    expect(loadTrial().startDate).toBe("2026-11-01");
    expect(loadDemoTrial().startDate).toBe("2026-11-22");
  });

  it("clearAllData 连演示命名空间一起清", () => {
    saveDemoRecords([makeDemoBaseline()]);
    saveDemoActive(true);
    clearAllData();
    expect(loadDemoRecords()).toHaveLength(0);
    expect(loadDemoActive()).toBe(false);
    expect(loadRecords()).toHaveLength(0);
  });
});
