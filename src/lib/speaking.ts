/**
 * 口语练习台（模块 3）：题库、计时配置、录音自评清单与评估材料拼装。
 *
 * 设计约束：
 * - 题库是静态数据，不伪造 AI 评分——评分仍然走 Mode B（复制提示词 → 导入）；
 * - 独立作答阶段必须隐藏 points/followUps/hint（评估真实性红线）；
 * - 评估材料 = 用户档案（Settings 枚举 key 翻译还原）+ 本次训练事实 + 两段式提示词。
 */

import { translate } from "./i18n";
import { promptFor } from "./prompt";
import { RUBRIC_VERSION, type UiLanguage } from "./types";

export type SpeakingMode =
  | "diary"
  | "ielts1"
  | "ielts2"
  | "ielts3"
  | "job"
  | "academic"
  | "free";

export interface SpeakingModeDef {
  id: SpeakingMode;
  en: string;
  zh: string;
  desc: { zh: string; en: string };
}

export const SPEAKING_MODES: SpeakingModeDef[] = [
  { id: "diary", en: "Daily Diary", zh: "每日日记", desc: { zh: "用英语独立描述当天的生活与观察", en: "Describe your day independently" } },
  { id: "ielts1", en: "IELTS Part 1", zh: "雅思 Part 1", desc: { zh: "快问快答 · 三句公式", en: "Quick Q&A, three-sentence formula" } },
  { id: "ielts2", en: "IELTS Part 2", zh: "雅思 Part 2", desc: { zh: "五大母题 cue card · 1 分钟准备 + 2 分钟作答", en: "Five cue-card themes, 1-min prep + 2-min talk" } },
  { id: "ielts3", en: "IELTS Part 3", zh: "雅思 Part 3", desc: { zh: "抽象讨论 · PEEL 结构", en: "Abstract discussion, PEEL structure" } },
  { id: "job", en: "Job Interview", zh: "求职面试", desc: { zh: "自我介绍、优劣势、STAR 行为面试", en: "Intro, strengths, STAR behavioural" } },
  { id: "academic", en: "Academic Speaking", zh: "学术口语", desc: { zh: "研究介绍 / 缺口 / 方法 / 结果（自定义研究主题）", en: "Research intro, gap, method, results (custom topic)" } },
  { id: "free", en: "Free Conversation", zh: "自由对话", desc: { zh: "任选话题与 AI 交流", en: "Any topic, free conversation" } },
];

export interface SpeakingQuestion {
  id: string;
  mode: SpeakingMode;
  /** 英文题目（academic 模式可含 {{topic}} 占位符，由用户自定义研究主题替换） */
  text: string;
  zh: string;
  /** 准备秒数（0 = 无准备阶段） */
  prepSeconds: number;
  /** 建议作答秒数（计时器只提示不强制） */
  targetSeconds: number;
  /** cue card 要点 / 结构提示——独立作答阶段必须隐藏 */
  points?: string[];
  /** 考官式追问（作答结束后显示，用于二次训练） */
  followUps?: string[];
  hint?: { zh: string; en: string };
}

export const SPEAKING_QUESTIONS: SpeakingQuestion[] = [
  // ---------- Daily Diary ----------
  { id: "diary-1", mode: "diary", text: "Describe the most productive hour you had today. What did you get done, and how did it feel?", zh: "描述你今天效率最高的一个小时", prepSeconds: 0, targetSeconds: 60,
    hint: { zh: "观点 → 细节 → 感受/影响", en: "Point → detail → feeling/impact" } },
  { id: "diary-2", mode: "diary", text: "Tell me about one small thing that annoyed you today. Why did it matter?", zh: "说一件今天让你烦心的小事", prepSeconds: 0, targetSeconds: 60 },
  { id: "diary-3", mode: "diary", text: "What is your plan for tomorrow, and why is it realistic (or not)?", zh: "明天的计划，以及它是否现实", prepSeconds: 0, targetSeconds: 60 },

  // ---------- IELTS Part 1（三句公式：直接回答 → 理由/细节 → 小尾巴） ----------
  { id: "ielts1-1", mode: "ielts1", text: "Where is your hometown, and do you like living there?", zh: "家乡与是否喜欢", prepSeconds: 0, targetSeconds: 40,
    hint: { zh: "三句公式：直接回答 → 加一个理由/细节 → 收个小尾巴（感受或对比）", en: "Direct answer → reason/detail → small tail" } },
  { id: "ielts1-2", mode: "ielts1", text: "Do you work, or are you a student? What do you find most interesting about it?", zh: "工作还是学习", prepSeconds: 0, targetSeconds: 40 },
  { id: "ielts1-3", mode: "ielts1", text: "What do you do in your free time? Has it changed in the last few years?", zh: "空闲时间做什么，近年有没有变化", prepSeconds: 0, targetSeconds: 40 },
  { id: "ielts1-4", mode: "ielts1", text: "How often do you use your phone for study or work? Is it too much?", zh: "手机在学习和工作中的使用频率", prepSeconds: 0, targetSeconds: 40 },

  // ---------- IELTS Part 2 五大母题（人物 / 地点 / 事件 / 物品 / 经历） ----------
  { id: "ielts2-person", mode: "ielts2", text: "Describe a person who has influenced the way you work or study.", zh: "影响你工作或学习方式的人", prepSeconds: 60, targetSeconds: 120,
    points: ["who this person is and how you know them", "what they did or said", "how it changed the way you work or study", "and explain why this influence has lasted"],
    followUps: ["Are such role models common in your country?", "Is influence always positive?"] },
  { id: "ielts2-place", mode: "ielts2", text: "Describe a city (not your own) that you would like to live in for a while.", zh: "想暂住一段时间的一座城市", prepSeconds: 60, targetSeconds: 120,
    points: ["where it is and how you first heard about it", "what makes it different from where you live", "what you would do there day to day", "and explain what might be the hardest part of living there"],
    followUps: ["Do young people move to cities more than before?", "What makes a city livable?"] },
  { id: "ielts2-event", mode: "ielts2", text: "Describe a challenge you faced recently and how you handled it.", zh: "最近面对的一次挑战及应对", prepSeconds: 60, targetSeconds: 120,
    points: ["what the challenge was", "why it felt difficult at the time", "what you actually did, step by step", "and explain what you would do differently now"],
    followUps: ["Should employers give staff harder problems?", "Do people learn more from failure than success?"] },
  { id: "ielts2-object", mode: "ielts2", text: "Describe an item you use every day that you would find hard to replace.", zh: "一件每天在用、难以替代的物品", prepSeconds: 60, targetSeconds: 120,
    points: ["what it is and how long you have had it", "what you use it for", "why it matters more than alternatives", "and explain how you would cope without it for a week"],
    followUps: ["Are people too dependent on devices?", "What makes an object feel personal?"] },
  { id: "ielts2-experience", mode: "ielts2", text: "Describe a skill you learned recently and how you learned it.", zh: "最近学会的一项技能", prepSeconds: 60, targetSeconds: 120,
    points: ["what the skill is", "why you decided to learn it", "how you practised and what was hard", "and explain what you would tell someone starting the same skill"],
    followUps: ["Are practical skills undervalued compared to degrees?", "How does adult learning differ from childhood learning?"] },

  // ---------- IELTS Part 3（PEEL：Point → Explain → Example → Link） ----------
  { id: "ielts3-tech", mode: "ielts3", text: "Has technology made people better or worse at communicating with each other?", zh: "技术让人更擅长还是更不擅长沟通", prepSeconds: 20, targetSeconds: 75,
    hint: { zh: "PEEL：观点 → 解释 → 例子 → 回扣观点", en: "PEEL: Point → Explain → Example → Link" },
    followUps: ["Will voice messages replace text?", "What is lost when communication becomes asynchronous?"] },
  { id: "ielts3-edu", mode: "ielts3", text: "Should universities teach job-specific skills, or focus on how to think?", zh: "大学该教职业技能还是思维方式", prepSeconds: 20, targetSeconds: 75,
    hint: { zh: "PEEL：先表态，再解释机制，给一个具体例子，最后回扣", en: "PEEL with a concrete example" } },
  { id: "ielts3-env", mode: "ielts3", text: "Who bears more responsibility for pollution: companies or individuals?", zh: "污染责任更多在企业还是个人", prepSeconds: 20, targetSeconds: 75 },

  // ---------- Job Interview（STAR：Situation → Task → Action → Result） ----------
  { id: "job-intro", mode: "job", text: "Walk me through your background in about 90 seconds, ending with why this role fits you.", zh: "90 秒自我介绍，收尾落在为什么适合这个岗位", prepSeconds: 20, targetSeconds: 90,
    hint: { zh: "背景一句 → 关键经历两段 → 与岗位的匹配一句", en: "One line of background → two key experiences → fit" } },
  { id: "job-failure", mode: "job", text: "Tell me about a project that failed or went badly. What did you own, and what changed afterwards?", zh: "一次失败的项目：你的责任与后续改变", prepSeconds: 30, targetSeconds: 90,
    hint: { zh: "STAR：情境 → 任务 → 行动 → 结果（诚实但聚焦可控部分）", en: "STAR, honest but focused on what you controlled" } },
  { id: "job-strength", mode: "job", text: "What is a strength of yours that takes people by surprise, and where has it shown up in real work?", zh: "一个让人意外的优势及其真实案例", prepSeconds: 20, targetSeconds: 90 },

  // ---------- Academic Speaking（{{topic}} 由用户自定义研究主题替换） ----------
  { id: "academic-intro", mode: "academic", text: "Introduce your research on {{topic}} to a smart audience outside your field: what question you ask, why it matters, and how you approach it.", zh: "向外行听众介绍你的研究：问题、意义与方法", prepSeconds: 30, targetSeconds: 90,
    hint: { zh: "一句人话版本的问题 → 为什么没人回答过 → 你的切入点", en: "Plain-language question → why unanswered → your angle" } },
  { id: "academic-gap", mode: "academic", text: "For your work on {{topic}}, what is the research gap, and what would change if your question were answered?", zh: "研究缺口，以及问题被回答后的改变", prepSeconds: 30, targetSeconds: 90 },
  { id: "academic-method", mode: "academic", text: "Explain the method behind your {{topic}} work without jargon, as if to a journalist.", zh: "不用术语向记者解释你的研究方法", prepSeconds: 30, targetSeconds: 90 },

  // ---------- Free Conversation ----------
  { id: "free-1", mode: "free", text: "If you could instantly master one non-job skill, what would it be and why?", zh: "如果立刻掌握一个非职业技能，选什么", prepSeconds: 0, targetSeconds: 60 },
  { id: "free-2", mode: "free", text: "What is an opinion you hold that most people around you do not share?", zh: "一个与身边大多数人不同的观点", prepSeconds: 0, targetSeconds: 60 },
  { id: "free-3", mode: "free", text: "Describe your ideal Sunday from morning to night.", zh: "理想中的一天怎么过", prepSeconds: 0, targetSeconds: 60 },
];

/** 按日期轮换抽题（与 7plus 的「今日推荐」同思路），offset 供「换一题」使用 */
export function pickQuestion(mode: SpeakingMode, offset = 0, today = new Date()): SpeakingQuestion {
  const pool = SPEAKING_QUESTIONS.filter((q) => q.mode === mode);
  if (pool.length === 0) throw new Error(`No questions for mode: ${mode}`);
  const dayIndex = Math.floor(today.getTime() / 86400000);
  return pool[(dayIndex + offset) % pool.length];
}

/** 录音自评清单（11 问，来自雅思听口站 speaking.html，逐条回听勾选） */
export interface SelfCheckGroup {
  group: { zh: string; en: string };
  items: Array<{ zh: string; en: string }>;
}

export const SELF_CHECK: SelfCheckGroup[] = [
  { group: { zh: "流利度", en: "Fluency" }, items: [
    { zh: "有没有超过 3 秒的空白？共几处？", en: "Any pauses over 3 seconds? How many?" },
    { zh: "我用了哪些连接词？只用 and/because 得打回重录", en: "Which connectors did I use? If only and/because, re-record" },
    { zh: "有没有自我修正超过一次的句子？", en: "Any sentence I self-corrected more than once?" },
  ] },
  { group: { zh: "语言质量", en: "Language" }, items: [
    { zh: "时态对了吗？（说过去的事 → 过去时；假设 → would）", en: "Are tenses right? Past events → past; hypotheticals → would" },
    { zh: "有没有中文直译痕迹的表达？查一下地道说法", en: "Any calque from Chinese? Look up the natural phrasing" },
    { zh: "今天用了几个「新学的搭配」？没机会用就造一句", en: "How many new collocations did I use?" },
  ] },
  { group: { zh: "发音", en: "Pronunciation" }, items: [
    { zh: "回听能否 100% 听清每个词？（听不清 = 别人也听不清）", en: "Can I hear every word clearly on playback?" },
    { zh: "语调是「波浪」还是「平线」？找一句打样", en: "Is intonation varied or flat? Find one model sentence" },
    { zh: "重音错位的词：record / present / difficulty…", en: "Mis-stressed words: record / present / difficulty…" },
  ] },
  { group: { zh: "内容结构", en: "Structure" }, items: [
    { zh: "回答有没有「观点 + 解释 + 例子」完整一圈？", en: "Did the answer complete point + explanation + example?" },
    { zh: "Part 2 有没有撑满时间？缺的是细节还是逻辑？", en: "Did Part 2 fill the time? Missing detail or logic?" },
  ] },
];

export const SELF_CHECK_TOTAL = SELF_CHECK.reduce((a, g) => a + g.items.length, 0); // 11

// ---------- 评估材料拼装 ----------

export interface SpeakingProfile {
  /** Settings 里的枚举 key（obLevelB1 / obGoalsIelts…）或自定义原文 */
  currentLevel: string;
  targetIeltsBand: string;
  goals: string[];
  accent: string;
  examDate: string;
}

export interface SpeakingSession {
  mode: SpeakingMode;
  question: SpeakingQuestion;
  /** 学术模式的自定义研究主题（替换 {{topic}}） */
  customTopic: string;
  prepSeconds: number | null;
  answerSeconds: number;
  transcript: string | null;
  selfCheckedCount: number;
}

function renderEnum(value: string, lang: UiLanguage): string {
  // Settings 存的是 i18n key（obLevelB1 等）；自定义原文原样保留
  return translate(value, lang);
}

function modeLabel(mode: SpeakingMode, lang: UiLanguage): string {
  const def = SPEAKING_MODES.find((m) => m.id === mode);
  return def ? (lang === "zh" ? def.zh : def.en) : mode;
}

/** 组装评估材料：档案 + 本次训练事实 + 两段式提示词（复制给 ChatGPT 后导入 JSON 即闭环） */
export function buildAssessmentMaterial(
  profile: SpeakingProfile,
  session: SpeakingSession,
  lang: UiLanguage
): string {
  const L: string[] = [];
  const questionText = session.question.text.replace("{{topic}}", session.customTopic || "（学习者自定义的研究主题）");
  L.push(lang === "zh" ? "【背景信息 · 由 English Progress Lab 自动生成】" : "[Learner background · generated by English Progress Lab]");
  if (profile.currentLevel) L.push(`- ${lang === "zh" ? "当前水平" : "Level"}: ${renderEnum(profile.currentLevel, lang)}`);
  if (profile.targetIeltsBand) L.push(`- ${lang === "zh" ? "目标分数" : "Target"}: IELTS Band ${profile.targetIeltsBand}`);
  if (profile.goals.length > 0) {
    L.push(`- ${lang === "zh" ? "学习目标" : "Goals"}: ${profile.goals.map((g) => renderEnum(g, lang)).join(" / ")}`);
  }
  if (profile.accent) L.push(`- ${lang === "zh" ? "偏好口音" : "Accent preference"}: ${renderEnum(profile.accent, lang)}`);
  if (profile.examDate) L.push(`- ${lang === "zh" ? "考试日期" : "Exam date"}: ${profile.examDate}`);
  L.push(`- ${lang === "zh" ? "训练场景" : "Scenario"}: ${modeLabel(session.mode, lang)} · rubric v${RUBRIC_VERSION}`);
  L.push(`- ${lang === "zh" ? "题目" : "Question"}: ${questionText}`);
  if (session.prepSeconds !== null) {
    L.push(`- ${t2("spPrepDuration", lang)}: ${session.prepSeconds}s`);
  }
  L.push(`- ${t2("spDuration", lang)}: ${session.answerSeconds}s`);
  L.push(`- ${lang === "zh" ? "作答转录" : "Transcript"}: ${session.transcript ? `\n"""\n${session.transcript}\n"""` : (lang === "zh" ? "（未提供——请先向学习者索要转录文本，拿到之前不要评分）" : "(not provided — ask the learner for the transcript before scoring)")}`);
  L.push(`- ${lang === "zh" ? "录音自评" : "Self-check"}: ${session.selfCheckedCount}/${SELF_CHECK_TOTAL}`);
  L.push("");
  L.push(lang === "zh" ? "【评估提示词 · 两段式：先正文评估与追问，末尾附 JSON】" : "[Assessment prompt · two parts: body first, JSON at the end]");
  L.push(promptFor(lang));
  return L.join("\n");
}

/** 轻量 t：避免循环依赖的翻译取值 */
function t2(key: string, lang: UiLanguage): string {
  return translate(key, lang);
}
