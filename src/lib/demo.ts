/**
 * 演示数据（Mode A）：仅供新用户了解产品形态。
 * 所有记录 isDemo: true，UI 全程标注 "Demo Data"。
 * 演示数据只在用户明确点击"载入演示数据"时写入本地，且可一键清除。
 */

import { RUBRIC_VERSION, type AssessmentRecord } from "./types";
import { computeOverall, DEMO_DIMENSION_SCORES } from "./scoring";

const demoOverall = computeOverall(DEMO_DIMENSION_SCORES);
if (!demoOverall.complete || demoOverall.overall !== 71.2) {
  // 防御：演示数据总分必须由程序算得 71.2，否则说明评分引擎被改动
  // （模块加载即失败，避免带错误的演示数据上线）
  throw new Error(
    `Demo overall score must compute to 71.2, got ${demoOverall.overall}`
  );
}

const DEMO_DETAILS: AssessmentRecord["dimensionDetails"] = {
  fluency: {
    evidence: "Uses simple connectors (\"and\", \"but\", \"so\") consistently; some long pauses before abstract topics (\"...how to say, the society...”).",
    errors: "Ideas within a topic occasionally drift without clear signposting.",
    suggestion: "Practise 60-second answers with a fixed frame: point → reason → example.",
  },
  grammar: {
    evidence: "Accurate simple sentences; errors concentrated in past-tense marking (\"yesterday I go\") and articles.",
    errors: "Past tense marking; article usage; subject-verb agreement under time pressure.",
    suggestion: "Daily 5-minute past-tense retell drill of yesterday's activities.",
  },
  vocabulary: {
    evidence: "Reliable high-frequency core vocabulary; repeats \"important\", \"good\" across topics.",
    errors: "Limited range of topic-specific collocations.",
    suggestion: "Activate 5 new collocations per day by rewriting yesterday's diary sentences.",
  },
  listening: {
    evidence: "Follows slow, clear speech on familiar topics; misses numbers and dates at natural speed.",
    errors: "Numbers/dates confusion (\"thirty\" vs \"thirteen\").",
    suggestion: "Number-specific listening drills: prices, percentages, dates at natural speed.",
  },
  reasoning: {
    evidence: "Answers stay close to memorised templates; struggles when asked an unexpected follow-up question.",
    errors: "Paraphrasing tends to repeat the prompt's wording instead of restructuring the idea.",
    suggestion: "\"Say it another way\" drill: re-express each answer once without new information.",
  },
};

/** 演示数据日期相对今天生成：基线 6 天前（Day 1），中期今天（Day 7），避免出现"未来日期"的怪异记录 */
function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** 评测当天的演示记录（对应 PRD 截图示例） */
export function makeDemoBaseline(dateStr = daysAgo(6)): AssessmentRecord {
  const overall = computeOverall(DEMO_DIMENSION_SCORES);
  return {
    id: "demo-baseline-1",
    createdAt: `${dateStr}T09:00:00.000Z`,
    assessmentDate: dateStr,
    assessmentType: "baseline",
    rubricVersion: RUBRIC_VERSION,
    trainingDay: 1,
    source: "demo",
    assistanceStatus: "independent",
    dimensionScores: { ...DEMO_DIMENSION_SCORES },
    dimensionDetails: DEMO_DETAILS,
    overall: overall.overall,
    overallComplete: overall.complete,
    // 截图示例：Estimated IELTS Speaking 5.5–6.0（发音未评估 → 保守区间 + Provisional）
    ieltsSpeaking: {
      fluencyCoherence: 5.5,
      lexicalResource: 5.5,
      grammaticalRangeAccuracy: 6,
      pronunciation: null,
    },
    ieltsListening: null,
    strengths: [
      "Consistent use of basic connectors in everyday topics",
      "Clear pronunciation of common high-frequency words",
    ],
    weaknesses: [
      "Past-tense marking under time pressure",
      "Number recognition at natural speed",
      "Handling unexpected follow-up questions",
    ],
    grammarCorrections: [
      "yesterday I go to... → yesterday I went to...",
      "I very like it → I really like it",
    ],
    vocabularyRecommendations: [
      "a significant improvement (instead of a big good change)",
      "keep up with (instead of chase the progress)",
    ],
    notes: "Demo baseline generated from the sample evaluation screenshot.",
    isDemo: true,
    practiceMinutes: 90,
  };
}

/** 演示用的第 7 天中期记录，展示可比进步流程（同为前后测条件、同规则版本） */
export function makeDemoMidpoint(dateStr = daysAgo(0)): AssessmentRecord {
  const scores = { fluency: 75, grammar: 71, vocabulary: 74, listening: 76, reasoning: 68 };
  const overall = computeOverall(scores);
  return {
    id: "demo-midpoint-1",
    createdAt: `${dateStr}T09:00:00.000Z`,
    assessmentDate: dateStr,
    assessmentType: "midpoint",
    rubricVersion: RUBRIC_VERSION,
    trainingDay: 7,
    source: "demo",
    assistanceStatus: "independent",
    dimensionScores: scores,
    dimensionDetails: DEMO_DETAILS,
    overall: overall.overall,
    overallComplete: overall.complete,
    ieltsSpeaking: {
      fluencyCoherence: 5.5,
      lexicalResource: 6,
      grammaticalRangeAccuracy: 6,
      pronunciation: null,
    },
    ieltsListening: { correct: 26, band: 6.5 },
    strengths: ["Longer turns without switching to Chinese", "Fewer article errors"],
    weaknesses: ["Reasoning still template-bound", "Advanced connectors overused"],
    grammarCorrections: ["He don't know → He doesn't know"],
    vocabularyRecommendations: ["hold a different view (paraphrase of disagree)"],
    notes: "Demo midpoint record with comparable conditions to the baseline.",
    isDemo: true,
    practiceMinutes: 90,
  };
}

export function demoRecords(): AssessmentRecord[] {
  return [makeDemoBaseline(), makeDemoMidpoint()];
}
