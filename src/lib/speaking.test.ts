import { describe, it, expect } from "vitest";
import {
  SPEAKING_MODES,
  SPEAKING_QUESTIONS,
  SELF_CHECK,
  SELF_CHECK_TOTAL,
  pickQuestion,
  buildAssessmentMaterial,
} from "./speaking";

describe("口语题库完整性", () => {
  it("每个模式都有题目，id 全局唯一", () => {
    const ids = new Set(SPEAKING_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(SPEAKING_QUESTIONS.length);
    for (const m of SPEAKING_MODES) {
      expect(SPEAKING_QUESTIONS.filter((q) => q.mode === m.id).length).toBeGreaterThan(0);
    }
  });
  it("IELTS Part 2 覆盖五大母题（人物/地点/事件/物品/经历）", () => {
    const part2 = SPEAKING_QUESTIONS.filter((q) => q.mode === "ielts2");
    expect(part2).toHaveLength(5);
    expect(part2.every((q) => (q.points?.length ?? 0) >= 3)).toBe(true);
  });
  it("计时段合理：Part 2 = 60s 准备 + 120s 作答", () => {
    const p2 = SPEAKING_QUESTIONS.find((q) => q.id === "ielts2-person")!;
    expect(p2.prepSeconds).toBe(60);
    expect(p2.targetSeconds).toBe(120);
  });
  it("self-check 清单为 11 项（与雅思听口站一致）", () => {
    expect(SELF_CHECK_TOTAL).toBe(11);
    expect(SELF_CHECK).toHaveLength(4);
  });
});

describe("pickQuestion（按日期轮换 + 换一题）", () => {
  it("同一天同一模式抽到同一题，offset 换题", () => {
    const today = new Date(2026, 11, 28);
    const a = pickQuestion("ielts2", 0, today);
    const b = pickQuestion("ielts2", 0, today);
    expect(a.id).toBe(b.id);
    const c = pickQuestion("ielts2", 1, today);
    expect(c.id).not.toBe(a.id);
  });
});

describe("buildAssessmentMaterial（评估材料拼装）", () => {
  const q = SPEAKING_QUESTIONS.find((x) => x.id === "ielts2-person")!;
  const profile = {
    currentLevel: "obLevelB1",
    targetIeltsBand: "6.5",
    goals: ["obGoalsIelts"],
    accent: "obAccentUS",
    examDate: "2027-03-20",
  };
  const session = {
    mode: "ielts2" as const,
    question: q,
    customTopic: "",
    prepSeconds: 58,
    answerSeconds: 117,
    transcript: "Yesterday I go to...",
    selfCheckedCount: 6,
  };

  it("档案枚举 key 被翻译还原（B1 / 雅思备考 / 美音）", () => {
    const material = buildAssessmentMaterial(profile, session, "zh");
    expect(material).toContain("中级");
    expect(material).toContain("雅思备考");
    expect(material).toContain("美音");
  });
  it("包含题目、两段计时、转录与自评计数", () => {
    const material = buildAssessmentMaterial(profile, session, "zh");
    expect(material).toContain(q.text);
    expect(material).toContain("58s");
    expect(material).toContain("117s");
    expect(material).toContain("Yesterday I go to...");
    expect(material).toContain("6/11");
  });
  it("无转录时明确要求 AI 先索要转录，不得评分", () => {
    const material = buildAssessmentMaterial(profile, { ...session, transcript: null }, "zh");
    expect(material).toContain("索要转录");
  });
  it("包含两段式提示词的 JSON 锚点（dimension_details）", () => {
    const material = buildAssessmentMaterial(profile, session, "zh");
    expect(material).toContain("dimension_details");
  });
  it("学术模式替换自定义研究主题", () => {
    const aq = SPEAKING_QUESTIONS.find((x) => x.id === "academic-intro")!;
    const material = buildAssessmentMaterial(profile, { ...session, mode: "academic", question: aq, customTopic: "late-life translator style" }, "zh");
    expect(material).toContain("late-life translator style");
    expect(material).not.toContain("{{topic}}");
  });
});
