/**
 * 3 分钟水平定位测试（TS 化自 7plus placement.js / core.js）。
 *
 * 红线（勿越）：本测试是「训练分组参考，非标准化测评」——按短板给出
 * 训练起点档位；绝不自动生成 Day 1 基线综合分或 IELTS Band。
 * 完成度强校验：三个模块全部作答、盲听每句至少播放一次才出结果。
 */

export type Tier = "5-7" | "7-8" | "8-9";

export const TIER_LABELS: Record<Tier, string> = {
  "5-7": "5–7 分档",
  "7-8": "7–8 分档",
  "8-9": "8–9 分档",
};

/** 档位 → Onboarding/Settings 当前水平枚举 key（回填用，仅建议值） */
export const TIER_TO_LEVEL_KEY: Record<Tier, string> = {
  "5-7": "obLevelB1",
  "7-8": "obLevelB2",
  "8-9": "obLevelC1",
};

/** 阈值是「训练分组」经验值（短板决定起点），不是分数换算。 */
export function tierOf(pct: number): Tier {
  if (pct >= 75) return "8-9";
  if (pct >= 45) return "7-8";
  return "5-7";
}

export const VOCAB_ROWS: Array<{ band: string; words: string }> = [
  { band: "约 2000（最常用词）", words: "camera, decide, weather, agree, expensive, holiday, promise, neighbour" },
  { band: "约 2000–4000", words: "abandon, anxiety, evidence, persuade, consequence, frequent, graduate, reaction" },
  { band: "约 4000–6500", words: "ambiguous, advocate, constraint, compensate, dilemma, entrepreneur, interval, subtle" },
  { band: "约 6500–10000", words: "aggregate, coherent, dubious, inherently, plausible, stipulate, versatile, threshold" },
  { band: "约 10000–13000+", words: "atrophy, ebullient, lampoon, obfuscate, perfunctory, quixotic, sycophant, vicarious" },
];

/** 盲听句（TTS 播报；每句限播 2 遍） */
export const PLACEMENT_SENTENCES: Array<{ rate: number; text: string }> = [
  { rate: 0.95, text: "I usually take the bus to work, but today the traffic was terrible, so I arrived twenty minutes late." },
  { rate: 1.0, text: "Apparently the meeting's been put off until Thursday, which honestly suits me fine — I could do with a bit more time to prepare." },
  { rate: 1.0, text: "The study found that while caffeine improved participants' reaction times in the short term, these effects tended to wear off once tolerance developed over consecutive days." },
  { rate: 1.0, text: "To be fair, the whole scheme was a bit of a shot in the dark, but against all odds it paid off — though whether that holds up in the long run is another matter." },
];

export const SPEAK_QS: string[] = [
  "用英语描述最近一周的一件事，我能不间断说满 1 分钟。",
  "回听自己的口语录音：每个词都清晰可辨，考官几乎不用费力。",
  "说过去发生的事时，我基本不会用错时态。",
  "我能顺手用出 5 个以上习语或地道搭配（不是单词，是搭配）。",
  "随机抽象话题（如「社交媒体是否让人更孤独」），我能直接用英语展开 2 分钟。",
  "说长句时我直接用英语构思，不需要先想中文再翻译。",
];

/** 词汇量估算：从第 1 行起连续「基本都认识」的行数 → 估算区间与百分比 */
export function vocabEstimate(rowAnswers: number[]): { est: string; pct: number } {
  let consecutive = 0;
  for (const a of rowAnswers ?? []) {
    if (a === 1) consecutive++;
    else break;
  }
  const map = [
    { est: "≈ 3000 或以下", pct: 0 },
    { est: "≈ 4000", pct: 25 },
    { est: "≈ 6000", pct: 50 },
    { est: "≈ 9000", pct: 75 },
    { est: "≈ 12000+", pct: 100 },
  ];
  return map[Math.min(consecutive, map.length - 1)];
}

export interface PlacementInput {
  /** 5 行词表逐行作答：1=基本都认识 0=有生词 */
  vocabRows: number[];
  /** 4 句盲听标记：2=完全听懂 1=大意 0=没懂 */
  listenMarks: number[];
  /** 盲听每句播放次数（≥1 才允许标记） */
  playCounts: number[];
  /** 6 道口语自评：1=符合 0=不符合 */
  speakMarks: number[];
}

export type PlacementResult =
  | { complete: false; missing: string[] }
  | {
      complete: true;
      vocabEst: string;
      vocabPct: number;
      listenPct: number;
      speakPct: number;
      tiers: { vocab: Tier; listen: Tier; speak: Tier };
      weakest: Tier;
      weakestLabel: string;
    };

/** 完成度强校验 + 按三维短板定档（与 7plus core.placementResult 同口径） */
export function placementResult(input: PlacementInput): PlacementResult {
  const missing: string[] = [];
  const vocab = input.vocabRows;
  const vocabBad =
    !Array.isArray(vocab) || vocab.length !== 5 || vocab.some((v) => v !== 0 && v !== 1);
  if (vocabBad) missing.push("模块 A：5 行词表需逐行作答（基本都认识 / 有生词）");

  const listen = input.listenMarks;
  const listenBad =
    !Array.isArray(listen) || listen.length !== 4 ||
    listen.some((m, i) => (m !== 0 && m !== 1 && m !== 2) || (input.playCounts[i] ?? 0) < 1);
  if (listenBad) missing.push("模块 B：4 句盲听需每句至少播放一次并标记听懂程度");

  const speak = input.speakMarks;
  const speakBad =
    !Array.isArray(speak) || speak.length !== 6 || speak.some((v) => v !== 0 && v !== 1);
  if (speakBad) missing.push("模块 C：6 道自评需全部作答（符合 / 不符合）");

  if (missing.length) return { complete: false, missing };

  const v = vocabEstimate(vocab);
  const listenPct = Math.round((listen.reduce((a, b) => a + b, 0) / (listen.length * 2)) * 100);
  const speakPct = Math.round((speak.filter((v2) => v2 === 1).length / speak.length) * 100);
  const tiers = { vocab: tierOf(v.pct), listen: tierOf(listenPct), speak: tierOf(speakPct) };
  const order: Record<Tier, number> = { "5-7": 0, "7-8": 1, "8-9": 2 };
  const weakest = [tiers.vocab, tiers.listen, tiers.speak].sort((a, b) => order[a] - order[b])[0];

  return {
    complete: true,
    vocabEst: v.est,
    vocabPct: v.pct,
    listenPct,
    speakPct,
    tiers,
    weakest,
    weakestLabel: TIER_LABELS[weakest],
  };
}
