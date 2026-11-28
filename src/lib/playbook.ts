/**
 * Playbook 训练指南（结构化数据，来自 7plus 方法论的核心浓缩）。
 * Dashboard 短板卡按维度 ID 关联到处方锚点与本地练习台。
 */

export interface PlaybookStep {
  title: { zh: string; en: string };
  body: { zh: string; en: string };
}

export interface PlaybookSection {
  id: string;
  title: { zh: string; en: string };
  intro: { zh: string; en: string };
  steps: PlaybookStep[];
}

export const PLAYBOOK_SECTIONS: PlaybookSection[] = [
  {
    id: "intensive",
    title: { zh: "精听四步法", en: "Four-step intensive listening" },
    intro: {
      zh: "每天只精听一个短素材（3–6 分钟），但必须做完四步。「精听 15 分钟 × 每天坚持」远胜「精听 3 小时 × 每周一次」。",
      en: "One short source per day (3–6 min), all four steps. Daily 15 minutes beats a weekly 3-hour session.",
    },
    steps: [
      { title: { zh: "盲听 + 听写", en: "Blind listen & transcribe" }, body: { zh: "逐句听写，每句最多放 3 遍，放不出来先空着继续。目标不是全对，而是暴露听力盲区。", en: "Transcribe sentence by sentence (max 3 plays). The goal is exposing blind spots, not perfection." } },
      { title: { zh: "对答案、归错因", en: "Compare & classify errors" }, body: { zh: "逐词核对，把错误归入四类：① 词汇不认识 ② 认识但听不出 ③ 听出但拼写/单复数错 ④ 反应慢或走神。四类对应四种处方。", en: "Classify every error: unknown word / known-but-inaudible / spelling or plural slip / slow reaction." } },
      { title: { zh: "跟读模仿", en: "Shadow the sentence" }, body: { zh: "把听不出的句子跟读到和录音语气一致——记「声音」而不是字母，跳过这步精听效果减半。", en: "Shadow until it matches the recording's intonation — learn the sound, not the letters." } },
      { title: { zh: "48 小时内重听", en: "Relisten within 48h" }, body: { zh: "第二天先盲听昨天的素材（不写），全部听懂才过关；周末把本周错句合并重听。", en: "Next day, relisten without writing. Weekend: retest the week's missed sentences." } },
    ],
  },
  {
    id: "shadowing",
    title: { zh: "影子跟读三步法", en: "Shadowing in three steps" },
    intro: {
      zh: "语音语调的主训练。口语 6→7 的差距不在「说得多难」，而在流利展开、地道搭配、无错句——都指向「开口 + 回听 + 修正」循环。",
      en: "The main drill for pronunciation and intonation. The 6→7 gap closes through speak → listen back → fix loops.",
    },
    steps: [
      { title: { zh: "盲听抓大意", en: "Blind listen for gist" }, body: { zh: "先完整听一遍素材，只抓大意和结构，不看文本。", en: "Listen once for structure — no transcript." } },
      { title: { zh: "逐句暂停跟读", en: "Pause-and-shadow" }, body: { zh: "逐句暂停，模仿语音、语调、连读与节奏，直到和录音难以区分。", en: "Shadow sentence by sentence until indistinguishable from the recording." } },
      { title: { zh: "同步影子", en: "Sync shadowing" }, body: { zh: "落后原声 1–2 个词持续跟读整段；用口语练习台录音回听，对照 11 问自评。", en: "Shadow continuously 1–2 words behind; record and run the 11-point self-check." } },
    ],
  },
  {
    id: "retell",
    title: { zh: "复述训练", en: "Retelling" },
    intro: {
      zh: "把「输入」变成「输出」的桥梁：听完/读完一段，用自己的话重讲，不许回看原文。",
      en: "The bridge from input to output: retell in your own words, no peeking.",
    },
    steps: [
      { title: { zh: "独立复述", en: "Independent retell" }, body: { zh: "听完一段（先听一段材料），合上文本用自己的话复述 60–90 秒。", en: "Listen to a passage, then retell for 60–90 seconds in your own words." } },
      { title: { zh: "对比原文", en: "Compare with source" }, body: { zh: "回看原文找出信息缺失与表达差距，记进错题本。", en: "Diff against the source; log gaps into the error book." } },
      { title: { zh: "二次复述", en: "Second retell" }, body: { zh: "吸收差距后再复述一次，要求覆盖全部关键信息。", en: "Retell again covering all key points." } },
    ],
  },
  {
    id: "tiers",
    title: { zh: "三档画像与毕业标准", en: "Three tiers & graduation criteria" },
    intro: {
      zh: "同一套「听写 + 跟读 + 复述」，三档的重点完全不同。定位测试只决定起点；达到毕业标准就升档，4 周没达标回常见坑排查。",
      en: "Same drills, different focus per tier. The placement test only sets the starting tier; graduate by criteria, not by time.",
    },
    steps: [
      { title: { zh: "第一档 · 5–7（筑基突破）", en: "Tier 1 · 5–7 (Foundation)" }, body: { zh: "听力 19–29 / 口语 5.0–6.5。主要矛盾：语音辨识 + 开口量。核心动作：语料库听写、一句三遍、Part 1 条件反射。毕业标准：真题稳定 30+，Part 2 撑满 2 分钟。", en: "L 19–29 / S 5.0–6.5. Focus: sound recognition + speaking volume. Graduate at steady 30+ and a full 2-minute Part 2." } },
      { title: { zh: "第二档 · 7–8（强化精进）", en: "Tier 2 · 7–8 (Refinement)" }, body: { zh: "听力 30–36 / 口语 7.0–8.0。主要矛盾：精度（同义替换/小错）+ 地道度。核心动作：真题错题归因、替换体系、口语四项逐项破。毕业标准：真题 37+，口语四项自评 8。", en: "L 30–36 / S 7.0–8.0. Focus: precision (paraphrase, small slips) + naturalness. Graduate at 37+ and self-rated 8 across criteria." } },
      { title: { zh: "第三档 · 8–9（满分冲刺）", en: "Tier 3 · 8–9 (Mastery)" }, body: { zh: "听力 37–40 / 口语 8.0–9.0。主要矛盾：抗噪（口音/语用）+ 毫不费力感。核心动作：母语者内容浸泡、即兴论述、月度标定。毕业标准：满分画像全达成。", en: "L 37–40 / S 8.0–9.0. Focus: accent noise immunity + effortlessness. Graduate at the official band-9 profile." } },
    ],
  },
  {
    id: "materials",
    title: { zh: "分级素材精选", en: "Curated materials" },
    intro: {
      zh: "素材宁精勿多：每个阶段吃透 2–3 个固定来源，比追新素材有效得多。「每日素材」面板提供当日 BBC / CNN 直达。",
      en: "Depth beats novelty: master 2–3 fixed sources per tier. The daily panel links today's BBC / CNN episodes.",
    },
    steps: [
      { title: { zh: "入门（5–7 档）", en: "Starter (tier 5–7)" }, body: { zh: "BBC 6 Minute English（每日素材面板）· 王陆语料库第 3/4/5/11 章 · Friends 语速片段。", en: "BBC 6 Minute English (daily panel) · Wang Lu corpus ch.3/4/5/11 · Friends clips." } },
      { title: { zh: "进阶（7–8 档）", en: "Intermediate (tier 7–8)" }, body: { zh: "BBC Global News / CNN 10（每日面板）· 真题 Section 3 错题段 · TED 5 分钟演讲。", en: "BBC Global News / CNN 10 (daily panel) · Section-3 error clips · 5-min TED talks." } },
      { title: { zh: "冲刺（8–9 档）", en: "Advanced (tier 8–9)" }, body: { zh: "The Daily（NYT）· The Intelligence（Economist）· 无字幕英美剧（选语速快、口音杂的）。", en: "The Daily (NYT) · The Intelligence (Economist) · unsubtitled fast-paced shows." } },
    ],
  },
];

/** 五维短板 → 处方锚点 + 本地练习台 */
export interface Prescription {
  anchor: string;
  tool: "/listening" | "/speaking";
  label: { zh: string; en: string };
}

export const DIMENSION_PRESCRIPTION: Record<string, Prescription> = {
  fluency: { anchor: "shadowing", tool: "/listening", label: { zh: "影子跟读三步法", en: "Three-step shadowing" } },
  grammar: { anchor: "intensive", tool: "/listening", label: { zh: "精听四步法（对答案归错因）", en: "Four-step intensive + error classification" } },
  vocabulary: { anchor: "intensive", tool: "/listening", label: { zh: "精听四步法 + 延迟回忆", en: "Four-step intensive + delayed recall" } },
  listening: { anchor: "intensive", tool: "/listening", label: { zh: "听写台 + 精听四步法", en: "Dictation bench + four-step intensive" } },
  reasoning: { anchor: "retell", tool: "/speaking", label: { zh: "复述训练", en: "Retelling drill" } },
};
