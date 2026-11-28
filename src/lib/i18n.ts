/**
 * 极简 i18n：全部文案集中于此，key → {zh, en}。
 * 组件通过 useLang() 拿到 { lang, t } 使用。
 */

import { createContext, useContext } from "react";
import type { UiLanguage } from "./types";

export type Bi = { zh: string; en: string };

export const STR: Record<string, Bi> = {
  // ---------- 品牌 / 全局 ----------
  appName: { zh: "英语进阶实验室", en: "English Progress Lab" },
  appTagline: { zh: "AI 英语听说能力训练与评估", en: "AI English Listening & Speaking Assessment" },
  slogan: { zh: "量化每一次进步，让英语真正成为你的沟通能力。", en: "Measure your progress. Speak with confidence." },

  navDashboard: { zh: "能力总览", en: "Dashboard" },
  navSpeaking: { zh: "口语训练", en: "Speaking" },
  navListening: { zh: "听力训练", en: "Listening" },
  navAssessment: { zh: "综合测评", en: "Assessment" },
  navProgress: { zh: "进步追踪", en: "Progress" },
  navReports: { zh: "历史报告", en: "Reports" },
  navSettings: { zh: "设置", en: "Settings" },
  navPlaybook: { zh: "训练指南", en: "Playbook" },
  dashPrescription: { zh: "处方：{name}", en: "Prescription: {name}" },
  recallTitle: { zh: "今日延迟回忆激活", en: "Today's delayed recall" },
  recallHint: {
    zh: "先自己回忆正确/地道表达，再点击核对。三阶节奏：+1 天 → +3 天 → +7 天（Measure improvement, not memorization）。",
    en: "Recall the correct phrasing yourself, then reveal. Spaced stages: +1d → +3d → +7d.",
  },
  recallReveal: { zh: "核对", en: "Reveal" },
  recallActivate: { zh: "已激活 ✓", en: "Activated ✓" },
  recallStage: { zh: "{stage}/3 阶", en: "stage {stage}/3" },
  recallEmptyDone: { zh: "今日无到期回忆项——保持节奏。", en: "Nothing due today — keep the rhythm." },

  commonDemo: { zh: "演示数据", en: "Demo Data" },
  commonSave: { zh: "保存", en: "Save" },
  commonCancel: { zh: "取消", en: "Cancel" },
  commonDelete: { zh: "删除", en: "Delete" },
  commonClose: { zh: "关闭", en: "Close" },
  commonCopy: { zh: "复制", en: "Copy" },
  commonCopied: { zh: "已复制", en: "Copied" },
  commonDownload: { zh: "下载", en: "Download" },
  commonImport: { zh: "导入", en: "Import" },
  commonExport: { zh: "导出", en: "Export" },
  commonNotAssessed: { zh: "未评估", en: "Not Assessed" },
  commonPartial: { zh: "部分评估（暂定分）", en: "Partial Assessment" },
  commonWeight: { zh: "权重", en: "Weight" },
  commonDay: { zh: "第 {n} 天", en: "Day {n}" },
  commonDayOf14: { zh: "14 天实验 · 第 {n} 天", en: "Day {n} of the 14-day trial" },
  dayOf14Short: { zh: "第 {n} 天 / 14", en: "Day {n} / 14" },
  overallScoreLabel: { zh: "综合能力评分", en: "Overall score" },
  ieltsUnofficial: { zh: "非官方预估评分", en: "Provisional assessment" },
  commonNoData: { zh: "暂无数据", en: "No data yet" },
  commonIndependent: { zh: "独立表达", en: "Independent" },
  commonAssisted: { zh: "辅助表达", en: "Assisted" },
  commonReadingAloud: { zh: "看稿朗读", en: "Reading aloud" },
  commonImmediateRep: { zh: "即时复述", en: "Immediate repetition" },
  commonDelayedRecall: { zh: "延迟回忆", en: "Delayed recall" },
  commonBaseline: { zh: "基线测评", en: "Baseline" },
  commonMidpoint: { zh: "中期测评", en: "Midpoint" },
  commonFinal: { zh: "最终测评", en: "Final" },
  commonPractice: { zh: "日常练习", en: "Practice" },
  commonManual: { zh: "手动录入", en: "Manual entry" },
  commonImported: { zh: "导入", en: "Imported" },
  commonCompareLast: { zh: "与上次可比测评相比", en: "vs last comparable assessment" },
  commonNotComparable: { zh: "无可比历史记录（条件不同时不计算变化）", en: "No comparable history (differences in conditions are never counted as change)" },
  commonYes: { zh: "是", en: "Yes" },
  commonNo: { zh: "否", en: "No" },
  commonMinutes: { zh: "分钟", en: "min" },

  disclaimerIelts: {
    zh: "AI 辅助预估，仅供学习参考，并非雅思官方考试成绩。",
    en: "AI-generated provisional estimate. Not an official IELTS result.",
  },
  disclaimerLocal: {
    zh: "你的数据仅保存在本机浏览器中，不会被上传。",
    en: "Your data stays in this browser only. Nothing is uploaded.",
  },

  // ---------- Dashboard ----------
  dashTitle: { zh: "每日英语练习评估", en: "Daily English Practice Evaluation" },
  dashHello: { zh: "今天也要开口说英语", en: "Another day of speaking English" },
  dashTrainDays: { zh: "累计训练 {n} 天", en: "{n} days of training" },
  dashFinalScore: { zh: "当前综合评分", en: "Current overall score" },
  dashBaselineScore: { zh: "基线评分", en: "Baseline score" },
  dashIeltsEstimate: { zh: "IELTS 口语预估", en: "Estimated IELTS Speaking" },
  dashProvisional: { zh: "暂定评估", en: "Provisional assessment" },
  dashEmptyTitle: { zh: "还没有测评记录", en: "No assessment yet" },
  dashEmptyBody: {
    zh: "完成一次基线测评后，这里会显示你的综合评分、五维能力和 14 天进步曲线。演示数据不会被当作你的真实成绩。",
    en: "Complete a baseline assessment to see your overall score, five dimensions and 14-day progress here. Demo data is never counted as your real score.",
  },
  dashStartBaseline: { zh: "开始基线测评", en: "Start baseline assessment" },
  dashLoadDemo: { zh: "先看演示数据", en: "View demo first" },
  dashWeakness: { zh: "当前主要短板", en: "Current main weakness" },
  dashTodayTasks: { zh: "今日训练任务", en: "Today's training tasks" },
  dashTrialProgress: { zh: "14 天训练进度", en: "14-day trial progress" },
  trackerTitle: { zh: "14-Day Progress Tracker", en: "14-Day Progress Tracker" },
  trackerPending: { zh: "待完成", en: "Pending" },
  trackerAssessmentDay: { zh: "测评日", en: "Assessment day" },
  dashStartPractice: { zh: "开始今日练习", en: "Start Today's Practice" },
  dashGenerateReport: { zh: "生成报告", en: "Generate Report" },
  dashJoinTrial: { zh: "加入 14 天训练计划", en: "Join the 14-day trial" },
  dashDeltaUp: { zh: "较上次可比测评 +{n}", en: "+{n} vs last comparable" },
  dashDeltaDown: { zh: "较上次可比测评 {n}", en: "{n} vs last comparable" },
  dashOpenReport: { zh: "查看完整评分依据", en: "Open full evidence" },
  dashPartialNote: {
    zh: "此为部分评估的归一化暂定分，与完整评分不可直接比较。",
    en: "This is a normalised provisional score from a partial assessment. Do not compare it directly with complete scores.",
  },

  // ---------- Assessment ----------
  asTitle: { zh: "综合测评", en: "Assessment" },
  asIntro: {
    zh: "录入来自 ChatGPT 等对话 AI 的实际评分，或按结构化提示词获取评分后导入。所有评分都需要可核验的证据支持。",
    en: "Enter scores from ChatGPT or another conversational AI, or obtain them via the structured prompt and import the result. Every score needs verifiable evidence.",
  },
  asModeBTitle: { zh: "Mode B · 本地 / 手动评估", en: "Mode B · Local / Manual assessment" },
  asModeATitle: { zh: "Mode A · 演示", en: "Mode A · Demo" },
  asModeCTitle: { zh: "Mode C · AI 后端评估", en: "Mode C · AI-powered assessment" },
  asModeCOff: { zh: "未启用（V1.0 未部署后端，V1.1 计划支持）", en: "Not enabled (no backend in V1.0; planned for V1.1)" },
  asCopyPrompt: { zh: "复制结构化评估提示词", en: "Copy structured assessment prompt" },
  asCopyPromptHint: {
    zh: "把提示词粘贴给 ChatGPT，附上你的回答录音转录或文本，得到 JSON 后在此导入。",
    en: "Paste the prompt into ChatGPT together with your transcript; import the returned JSON here.",
  },
  asImportJson: { zh: "导入评分 JSON", en: "Import score JSON" },
  asManualTitle: { zh: "手动录入评分", en: "Manual score entry" },
  asDate: { zh: "测评日期", en: "Assessment date" },
  asType: { zh: "测评类型", en: "Assessment type" },
  asAssistance: { zh: "学习行为", en: "Learning behaviour" },
  asAssistanceHint: {
    zh: "只有「独立表达」计入独立能力对比；看稿朗读、即时复述不参与评分对比。",
    en: "Only independent performance counts towards comparable progress; reading aloud and repetition do not.",
  },
  asTrainingDay: { zh: "训练天数（第 X 天）", en: "Training day (Day X)" },
  asPracticeMinutes: { zh: "本次练习时长（分钟，可选）", en: "Practice duration (minutes, optional)" },
  asDimensionScores: { zh: "五维分数（0–100，留空 = 未评估）", en: "Dimension scores (0–100, blank = Not Assessed)" },
  asIeltsSpeaking: { zh: "IELTS 口语预估（0–9，0.5 步进）", en: "IELTS Speaking estimate (0–9, 0.5 steps)" },
  asPronunciationNote: {
    zh: "没有音频证据时，发音一项必须保持未评估。",
    en: "Without audio evidence, pronunciation must stay Not Assessed.",
  },
  asIeltsListening: { zh: "IELTS 听力（仅完整 40 题测试）", en: "IELTS Listening (complete 40-question tests only)" },
  asIeltsListeningCorrect: { zh: "答对题数 /40", en: "Correct answers /40" },
  asStrengths: { zh: "优势（每行一条）", en: "Strengths (one per line)" },
  asWeaknesses: { zh: "短板（每行一条）", en: "Weaknesses (one per line)" },
  asGrammar: { zh: "语法纠正（每行一条：错误 → 修改）", en: "Grammar corrections (one per line)" },
  asVocab: { zh: "词汇建议（每行一条）", en: "Vocabulary recommendations (one per line)" },
  asNotes: { zh: "备注 / 评估来源说明", en: "Notes / where scores came from" },
  asOverallLive: { zh: "综合评分（实时计算）", en: "Overall score (computed live)" },
  asOverallPartialWarn: {
    zh: "部分评估：综合分按已完成维度权重归一化，仅作暂定参考。",
    en: "Partial assessment: the overall score is renormalised over assessed dimensions — provisional only.",
  },
  asIeltsPreview: { zh: "IELTS 口语预估结果", en: "IELTS Speaking estimate" },
  asSaveRecord: { zh: "保存到本地历史", en: "Save to local history" },
  asUpdateSave: { zh: "更新并保存", en: "Update & save" },
  asUpdateSaved: { zh: "记录已更新", en: "Record updated" },
  asEditBanner: { zh: "正在编辑 {date} 的历史记录——保存后原地更新；评分依据与转录等导入字段保留。", en: "Editing the {date} record — saving updates it in place; imported evidence and transcripts are preserved." },
  asSaved: { zh: "已保存到本地历史", en: "Saved to local history" },
  asImportTitle: { zh: "导入 AI 返回的 JSON", en: "Import JSON returned by the AI" },
  asImportHint: {
    zh: "粘贴 JSON 或选择 .json 文件。越界分数将被拒绝并按未评估处理，总分由本平台重新计算。",
    en: "Paste JSON or choose a .json file. Out-of-range scores are rejected (treated as Not Assessed); the overall score is recomputed here.",
  },
  asImportParse: { zh: "解析并预览", en: "Parse & preview" },
  asImportConfirm: { zh: "确认导入", en: "Confirm import" },
  asImportOk: { zh: "解析成功：{n} 条记录", en: "Parsed {n} record(s)" },
  asImportBad: { zh: "解析失败：{msg}", en: "Parse failed: {msg}" },
  asDemoLoad: { zh: "载入演示数据（可随时在设置中清除）", en: "Load demo data (clear it any time in Settings)" },
  asDemoLoaded: { zh: "演示数据已载入，全部标记为 Demo Data", en: "Demo data loaded — every record is flagged Demo Data" },
  asEvidenceTitle: { zh: "评分依据与建议", en: "Evidence & suggestions" },
  asEvidence: { zh: "评分依据", en: "Evidence" },
  asErrors: { zh: "主要错误", en: "Main errors" },
  asSuggestion: { zh: "改进建议", en: "Suggestion" },

  // ---------- Progress ----------
  prTitle: { zh: "进步追踪", en: "Progress" },
  prFilter: { zh: "时间范围", en: "Time range" },
  pr7: { zh: "近 7 天", en: "Last 7 days" },
  pr14: { zh: "近 14 天", en: "Last 14 days" },
  pr30: { zh: "近 30 天", en: "Last 30 days" },
  pr90: { zh: "近 90 天", en: "Last 90 days" },
  prAll: { zh: "全部", en: "All time" },
  prTrend: { zh: "综合评分趋势", en: "Overall score trend" },
  prRadar: { zh: "五维能力雷达（最近一次评估）", en: "Five dimensions (latest assessment)" },
  prDailyMinutes: { zh: "每日练习时长", en: "Daily practice duration" },
  prTotalMinutes: { zh: "累计练习时长", en: "Total practice time" },
  prTrialDone: { zh: "第 {planned} 天 / 共 14 天 · 已记录 {done} 天", en: "Day {planned} / 14 · {done} days recorded" },
  prPhaseCompare: { zh: "基线 / 中期 / 最终对比", en: "Baseline / Midpoint / Final comparison" },
  prIndVsAssisted: { zh: "独立表达 vs 辅助表达（平均综合分）", en: "Independent vs assisted (mean overall)" },
  prGrammarFreq: { zh: "高频语法错误（来自导入/录入的纠正记录）", en: "Frequent grammar errors (from imported/entered corrections)" },
  prGrammarEmpty: { zh: "录入或导入含语法纠正的评估后，这里会统计高频错误。", en: "Enter or import assessments with grammar corrections to see frequent errors here." },
  prV11Note: {
    zh: "主动词汇掌握、数字听力准确率等深度统计需要语音与听力会话数据，将在 V1.1 提供。",
    en: "Active-vocabulary mastery and number-listening accuracy need speech/listening session data — coming in V1.1.",
  },
  prNeedMore: { zh: "记录还太少，多练几天再看趋势更有意义。", en: "Not enough records yet — trends become meaningful after a few sessions." },
  prDeltaNote: {
    zh: "只有规则版本、学习行为、评估角色都一致的记录之间才计算变化幅度。",
    en: "Deltas are only computed between records with the same rubric version, behaviour and assessment role.",
  },

  // ---------- Reports ----------
  rpTitle: { zh: "历史报告", en: "Reports" },
  rpDailyReview: { zh: "每日英语练习回顾与评估", en: "Daily English Practice Review & Evaluation" },
  rpExecSummary: { zh: "执行摘要", en: "Executive summary" },
  rpEdit: { zh: "编辑", en: "Edit" },
  rpReportText: { zh: "报告文本", en: "Report text" },
  rpLangZh: { zh: "中文", en: "中文" },
  rpLangEn: { zh: "EN", en: "EN" },
  rpLangBi: { zh: "双语对照", en: "Bilingual" },
  scShowTracker: { zh: "展示 14 天打卡进度格", en: "Show 14-day tracker strip" },
  rpDimensions: { zh: "五维评分", en: "Dimension scores" },
  rpIelts: { zh: "IELTS 口语预估", en: "IELTS Speaking estimate" },
  rpListening: { zh: "听力评估", en: "Listening" },
  rpStrengths: { zh: "优势", en: "Strengths" },
  rpWeaknesses: { zh: "短板", en: "Weaknesses" },
  rpCorrections: { zh: "语法与表达纠正", en: "Grammar & expression corrections" },
  rpVocab: { zh: "词汇激活", en: "Vocabulary activation" },
  rpRecommendations: { zh: "改进建议", en: "Improvement recommendations" },
  rpLimitations: { zh: "评估局限", en: "Assessment limitations" },
  rpDeleteConfirm: { zh: "删除这条记录？此操作不可撤销。", en: "Delete this record? This cannot be undone." },
  rpCopyReport: { zh: "复制报告", en: "Copy Report" },
  rpPrintPdf: { zh: "打印 / 存为 PDF", en: "Print / Save as PDF" },
  rpExportWord: { zh: "导出 Word (.doc)", en: "Export Word (.doc)" },
  rpExportPng: { zh: "导出 PNG 评分卡", en: "Export PNG score card" },
  rpShareCard: { zh: "生成分享评分卡", en: "Share Score Card" },
  rpEmpty: { zh: "还没有保存的评估记录。", en: "No saved assessments yet." },
  rpLimitationManual: {
    zh: "本记录为手动录入/导入的评估结果，非本平台独立验证的测评。",
    en: "Manually entered/imported assessment — not independently verified by this platform.",
  },
  rpLimitationDemo: {
    zh: "演示数据，仅用于了解产品形态，不代表任何真实学习者成绩。",
    en: "Demo data — illustrates the product only; not any real learner's result.",
  },
  rpLimitationNoPron: {
    zh: "仅有文字转录，发音未评估；IELTS 口语预估为低置信度暂定结果。",
    en: "Text transcript only: pronunciation Not Assessed; the IELTS estimate is provisional and low-confidence.",
  },

  // ---------- Share card ----------
  scTitle: { zh: "分享评分卡", en: "Share Score Card" },
  scRatio: { zh: "比例", en: "Ratio" },
  scR34: { zh: "3:4 小红书竖版", en: "3:4 Xiaohongshu" },
  scR45: { zh: "4:5 社交竖版", en: "4:5 social" },
  scR11: { zh: "1:1 正方形", en: "1:1 square" },
  scR169: { zh: "16:9 横版", en: "16:9 wide" },
  scTheme: { zh: "主题", en: "Theme" },
  scLight: { zh: "极简白底", en: "Minimal light" },
  scDark: { zh: "深色模式", en: "Dark" },
  scLangMode: { zh: "语言版本", en: "Language" },
  scLzh: { zh: "中文", en: "Chinese" },
  scLen: { zh: "英文", en: "English" },
  scLbi: { zh: "双语", en: "Bilingual" },
  scSavePng: { zh: "保存图片", en: "Save image" },
  scPrivacyNote: {
    zh: "评分卡默认不包含姓名、录音、原始回答等隐私内容。",
    en: "The card never includes your name, recordings, or original answers.",
  },
  scChooseRecord: { zh: "选择要分享的评估", en: "Choose assessment" },
  scSummaryPlaceholder: { zh: "一句话训练总结（可选）", en: "One-line training summary (optional)" },

  // ---------- Settings ----------
  stTitle: { zh: "设置", en: "Settings" },
  stLanguage: { zh: "界面语言", en: "Interface language" },
  stOnboarding: { zh: "学习目标设置", en: "Learning profile" },
  stCurrentLevel: { zh: "当前英语水平", en: "Current English level" },
  stTargetLevel: { zh: "目标英语水平", en: "Target level" },
  stTargetBand: { zh: "目标 IELTS Band", en: "Target IELTS Band" },
  stExamDate: { zh: "预计考试日期", en: "Expected exam date" },
  stDailyMinutes: { zh: "每日可用训练时间", en: "Daily practice time" },
  stGoals: { zh: "学习目标", en: "Learning goals" },
  stAccent: { zh: "偏好口音", en: "Preferred accent" },
  stDifficulty: { zh: "训练难度", en: "Difficulty" },
  stTrial: { zh: "14 天训练实验", en: "14-day trial" },
  stTrialJoin: { zh: "参加 14 天训练计划", en: "Join the 14-day plan" },
  stTrialStart: { zh: "我的 Day 1", en: "My Day 1" },
  stTrialNote: {
    zh: "这是个人前后测学习实验（无独立对照组），不能得出严格的科学结论。评分规则版本：{v}。",
    en: "A personal pre/post learning experiment (no control group) — not a rigorous scientific study. Rubric version: {v}.",
  },
  stData: { zh: "数据与隐私", en: "Data & privacy" },
  stExportJson: { zh: "导出 JSON 备份", en: "Export JSON backup" },
  stImportJson: { zh: "导入 JSON 备份", en: "Import JSON backup" },
  stClearDemo: { zh: "清除演示数据", en: "Clear demo data" },
  stClearAll: { zh: "清除全部本地数据", en: "Clear ALL local data" },
  stClearAllConfirm: {
    zh: "将删除本机保存的全部记录与设置，且无法恢复。确定继续？",
    en: "This deletes ALL records and settings stored in this browser. Continue?",
  },
  stCacheWarn: {
    zh: "清理浏览器缓存会丢失本地历史，请定期导出备份。",
    en: "Clearing browser storage loses local history — export backups regularly.",
  },
  stMicNote: {
    zh: "录音前会明确请求麦克风权限；音频与转录仅在你同意后才会发送给你选择的服务。",
    en: "Microphone permission is requested before recording; audio/transcripts are only sent to services you explicitly approve.",
  },
  stSaved: { zh: "设置已保存", en: "Settings saved" },

  // ---------- Speaking / Listening（V1.1 占位，诚实标注） ----------
  spTitle: { zh: "口语训练", en: "Speaking" },
  spV11Badge: { zh: "V1.1 规划中 · 当前版本未启用", en: "Planned for V1.1 · not available yet" },
  spBody: {
    zh: "语音录制、语音转录与 AI 自动评分需要浏览器音频能力与后端模型服务，属于 V1.1 范围。当前你可以：在 ChatGPT 等工具中独立完成口语回答，用「综合测评」页的结构化提示词获取评分并导入，所有图表与报告照常生成。",
    en: "Recording, transcription and AI scoring need audio APIs and a model backend — planned for V1.1. Meanwhile: answer speaking prompts independently in ChatGPT or similar tools, then import the score JSON via the structured prompt on the Assessment page. Charts and reports work as usual.",
  },
  spModes: { zh: "规划中的训练模式", en: "Planned training modes" },
  liTitle: { zh: "听力训练", en: "Listening" },
  liV11Badge: { zh: "V1.1 规划中 · 当前版本未启用", en: "Planned for V1.1 · not available yet" },
  liBody: {
    zh: "多速度听力、独立回忆、影子跟读与数字专项训练将在 V1.1 提供。当前版本支持：完整 40 题雅思式听力测试的手动录入（在「综合测评」填写答对题数），平台按公开换算表给出参考 Band。",
    en: "Multi-speed listening, independent recall, shadowing and number drills arrive in V1.1. Today you can already log a complete 40-question IELTS-style listening test on the Assessment page and get a reference band from the public conversion table.",
  },
  liFlow: { zh: "规划的完整流程", en: "Planned flow" },
  liFlowSteps: {
    zh: "听力 → 独立回忆 → 理解检测 → 原文对照 → 影子跟读 → 改述",
    en: "Listening → Independent recall → Comprehension → Transcript review → Shadowing → Paraphrasing",
  },

  // ---------- Onboarding ----------
  obTitle: { zh: "三步设置，马上开始", en: "Three quick steps, then start" },
  obSkip: { zh: "跳过，直接开始练习", en: "Skip and start practising" },
  obStep: { zh: "第 {n} 步 / 共 3 步", en: "Step {n} of 3" },
  obGoalsDaily: { zh: "日常对话", en: "Daily Conversation" },
  obGoalsIelts: { zh: "雅思备考", en: "IELTS Preparation" },
  obGoalsJob: { zh: "求职面试", en: "Job Interviews" },
  obGoalsBusiness: { zh: "商务英语", en: "Business English" },
  obGoalsAcademic: { zh: "学术英语", en: "Academic English" },
  obGoalsGeneral: { zh: "通用听说", en: "General Listening and Speaking" },
  obAccentUS: { zh: "美音", en: "American English" },
  obAccentGB: { zh: "英音", en: "British English" },
  obAccentAU: { zh: "澳音", en: "Australian English" },
  obAccentMix: { zh: "混合口音", en: "Mixed Accents" },
  obLevelA1: { zh: "入门", en: "Beginner" },
  obLevelA2: { zh: "初级", en: "Elementary" },
  obLevelB1: { zh: "中级", en: "Intermediate" },
  obLevelB2: { zh: "中高级", en: "Upper-intermediate" },
  obLevelC1: { zh: "高级", en: "Advanced" },
  obLevelC2: { zh: "精通", en: "Proficient" },
  obDiffEasy: { zh: "轻松", en: "Easy" },
  obDiffMedium: { zh: "适中", en: "Medium" },
  obDiffHard: { zh: "挑战", en: "Challenging" },

  // ---------- 口径修订（2026-11-28 线上核查反馈） ----------
  commonCompareSubject: { zh: "较 {subject}", en: "vs {subject}" },
  subjectPractice: { zh: "上次练习", en: "last practice" },
  overallWeightedHint: { zh: "五维加权", en: "Five-dimension weighted" },
  bandProvisionalRef: { zh: "暂定参考", en: "provisional reference" },
  ieltsEvidenceCount: { zh: "已评 {n}/4 项", en: "{n}/4 criteria assessed" },
  ieltsPronMissing: {
    zh: "发音未评估（仅有文字转录）",
    en: "Pronunciation not assessed (transcript only)",
  },
  demoBannerText: {
    zh: "演示模式：以下为只读示例数据，不影响你的真实实验。",
    en: "Demo mode: read-only sample data. Your real experiment is untouched.",
  },
  demoExit: { zh: "退出演示", en: "Exit demo" },
  demoEnter: { zh: "载入演示", en: "Load demo" },
  dashDayCounter: {
    zh: "第 {n} 天 / 共 14 天 · 已记录 {done} 天",
    en: "Day {n} / 14 · {done} days recorded",
  },
  asAssessEntry: { zh: "录入或导入测评", en: "Enter or import an assessment" },
  dashWeaknessAndNext: { zh: "当前短板与下一项练习", en: "Current weakness & next drill" },
  trackerLegendDone: { zh: "已完成", en: "Recorded" },
  trackerLegendToday: { zh: "今天", en: "Today" },
  trackerLegendMissed: { zh: "已过 · 无记录", en: "Past · no record" },
  trackerLegendUpcoming: { zh: "未到", en: "Upcoming" },
  trackerLegendCheckpoint: { zh: "D1/D7/D14 = 测评日", en: "D1/D7/D14 = assessment day" },
  trackerDayCounter: {
    zh: "第 {n} 天 / 共 14 天 · 已记录 {done} 天",
    en: "Day {n} / 14 · {done} days recorded",
  },
  prDeltaVsBaseline: { zh: "较基线 {delta}", en: "{delta} vs baseline" },
  // ---------- Listening 页（模块 1+2） ----------
  liFeedsTitle: { zh: "每日素材（自动更新）", en: "Daily feeds (auto-updated)" },
  liFeedsHint: {
    zh: "每天早上自动抓取 BBC / CNN 最新节目。仅放行 https 官方音频；加载失败时请前往原文链接收听。",
    en: "BBC / CNN episodes refresh daily. Only https audio is allowed; if playback fails, use the original link.",
  },
  liFeedsError: {
    zh: "素材暂不可用（本地预览属正常，推送后由 GitHub Actions 每日更新）。",
    en: "Feeds unavailable (normal in local preview — GitHub Actions updates them daily after push).",
  },
  liOfficial: { zh: "原文 ↗", en: "Original ↗" },
  liDictTitle: { zh: "逐句精听听写台", en: "Sentence dictation bench" },
  liDictHint: {
    zh: "本地音频 + 粘贴逐字稿（每行一句）。快捷键：空格播放/暂停 · Alt+Q / Alt+W 设 A/B 点 · Enter 对答案。提前展开全文会记为辅助听力。",
    en: "Local audio + transcript (one line per sentence). Keys: Space play/pause · Alt+Q / Alt+W set A/B · Enter reveal. Revealing the full transcript marks the session Assisted.",
  },
  liDictLoad: { zh: "载入原文", en: "Load transcript" },
  liDictDrop: { zh: "拖入或选择本地音频文件", en: "Drop or pick a local audio file" },
  liDictTranscript: { zh: "粘贴逐字稿（每行一句）", en: "Paste transcript (one sentence per line)" },
  liDictReveal: { zh: "对答案", en: "Reveal" },
  liDictShowAll: { zh: "展开全部原文", en: "Show full transcript" },
  liDictAssisted: {
    zh: "已提前展开原文——本次会话记为辅助听力（Assisted Listening）。",
    en: "Transcript revealed early — this session is marked Assisted Listening.",
  },
  liDictPlays: { zh: "本句已播 {n} 次", en: "played {n}× this sentence" },
  liDictLoopOn: { zh: "🔁 A-B 循环开", en: "🔁 A-B loop on" },
  liDictLoopOff: { zh: "🔁 A-B 循环关", en: "🔁 A-B loop off" },
  liDictPrev: { zh: "上一句", en: "Prev" },
  liDictNext: { zh: "下一句", en: "Next" },
  liDictEmpty: { zh: "载入音频与原文后，这里开始逐句精听。", en: "Load audio and a transcript to start sentence-by-sentence work." },
  liDictSpeed: { zh: "语速", en: "Speed" },
  liMarkOk: { zh: "✅ 全对", en: "✅ Correct" },
  liMarkClose: { zh: "🟡 拼写/单复数错", en: "🟡 Close (spelling)" },
  liMarkMiss: { zh: "❌ 未听出", en: "❌ Missed" },
  liNumTitle: { zh: "数字辨音专项", en: "Number listening drills" },
  liNumHint: {
    zh: "TTS 随机播报易混数字（-teen/-ty、百分比、日期、价格、时长、大数字）。独立模式每题限播 1 遍，重播降级为辅助听力。",
    en: "TTS reads out confusable numbers (-teen/-ty, percentages, dates, prices, durations, big numbers). Independent mode plays once; replay marks the set Assisted.",
  },
  liNumStart: { zh: "开始一组训练（10 题）", en: "Start a set (10 items)" },
  liNumPlay: { zh: "▶ 播报", en: "▶ Play" },
  liNumReplay: { zh: "重播（记为辅助）", en: "Replay (marks assisted)" },
  liNumSubmit: { zh: "提交", en: "Check" },
  liNumNext: { zh: "下一题", en: "Next" },
  liNumInput: { zh: "听到什么写什么（数字或英文均可）", en: "Type what you heard (digits or words)" },
  liNumRight: { zh: "✓ 正确", en: "✓ Correct" },
  liNumAnswer: { zh: "标准答案", en: "Answer" },
  liNumResult: { zh: "本组成绩 {c}/{t}{assisted} · 已写入进步追踪", en: "Set result {c}/{t}{assisted} · saved to Progress" },
  liNumAssistedTag: { zh: "（辅助听力）", en: " (assisted)" },
  liNumAcc: { zh: "数字辨音准确率", en: "Number drill accuracy" },
  liPlacementLink: { zh: "不确定起点？做 3 分钟定位测试 →", en: "Not sure where to start? Take the 3-minute placement →" },
  lpTitle: { zh: "3 分钟水平定位测试", en: "3-minute placement test" },
  lpIntro: {
    zh: "三个模块：词频词汇估算、TTS 盲听、口语自评。全部完成后按短板给出训练起点档位。",
    en: "Three modules: vocabulary estimation, TTS blind listening, speaking self-rating. Finish all to get a starting tier by weakness.",
  },
  lpDisclaimer: {
    zh: "本结果仅作训练分组参考（短板决定起点），不是标准化雅思测评；本站绝不据此自动生成基线综合分或 IELTS Band。档位请以官方真题与考官评定为准。",
    en: "Training-group reference only — not a standardized IELTS test. This app never turns it into a baseline score or band. Trust official past papers for real levels.",
  },
  lpModuleA: { zh: "模块 A · 词汇量估算", en: "Module A · Vocabulary" },
  lpModuleB: { zh: "模块 B · TTS 盲听（每句限播 2 遍）", en: "Module B · TTS blind listening (max 2 plays each)" },
  lpModuleC: { zh: "模块 C · 口语自评", en: "Module C · Speaking self-rating" },
  lpVocabKnown: { zh: "基本都认识", en: "Know them all" },
  lpVocabUnknown: { zh: "有生词", en: "Some unknown" },
  lpPlay: { zh: "▶ 播放", en: "▶ Play" },
  lpPlayed: { zh: "已播 {n}/2", en: "played {n}/2" },
  lpPlayFirst: { zh: "请先播放这一句，再标记听懂程度。", en: "Play the sentence first, then rate it." },
  lpMark2: { zh: "✅ 完全听懂", en: "✅ Fully understood" },
  lpMark1: { zh: "🟡 听懂大意", en: "🟡 Gist only" },
  lpMark0: { zh: "❌ 基本没懂", en: "❌ Barely anything" },
  lpYes: { zh: "符合", en: "True of me" },
  lpNo: { zh: "不符合", en: "Not true" },
  lpResultTitle: { zh: "定位结果", en: "Result" },
  lpWeakest: { zh: "短板在 {tier}——训练从这一档起步。", en: "Weakest at {tier} — start training there." },
  lpBackfill: { zh: "回填到「当前水平」", en: "Backfill my level" },
  lpBackfilled: { zh: "已回填 ✓（可在设置页修改）", en: "Backfilled ✓ (editable in Settings)" },
  lpNoTts: {
    zh: "当前浏览器不支持语音合成——盲听模块不可用，其余模块仍可作答。",
    en: "This browser has no speech synthesis — the listening module is unavailable; the rest still work.",
  },
  lpLast: { zh: "上次测试（{date}）：{tier}。状态变化后（比如精听四周）建议重测。", en: "Last attempt ({date}): {tier}. Retest after a training cycle." },
  lpSentence: { zh: "第 {n} 句", en: "Sentence {n}" },
  rpTranscript: { zh: "原始回答（转录）", en: "Original answer (transcript)" },
  rpImprovedAnswer: { zh: "地道改写", en: "Improved answer" },
  rpImprovement: { zh: "针对性改进建议", en: "Improvement suggestions" },
  rpNextSession: { zh: "下次训练计划", en: "Next session plan" },
  rpAssessLimitations: { zh: "评估局限性", en: "Assessment limitations" },
  dashOpenShareCard: { zh: "生成分享卡", en: "Generate share card" },
  cardFooterPrompt: {
    zh: "英语进阶实验室 · 网页免下载 · 扫码自测",
    en: "English Progress Lab · web app · scan to try",
  },
  cardShareHint: {
    zh: "手机端：长按上方图片可保存到相册",
    en: "On mobile: long-press the image above to save",
  },
  cardShareButton: { zh: "分享图片（系统菜单）", en: "Share image" },
  spStationTitle: { zh: "口语练习台", en: "Speaking practice studio" },
  spStationIntro: {
    zh: "本地计时 + 录音回听 + 自评清单，答完一键生成评估材料给 ChatGPT。录音只保存在本机，不上传。",
    en: "Local timers + recording playback + self-check. One click turns your answer into assessment material for ChatGPT. Recordings stay on this device.",
  },
  spPickMode: { zh: "训练场景", en: "Scenario" },
  spAnother: { zh: "换一题", en: "Another question" },
  spPrepPhase: { zh: "准备", en: "Prep" },
  spAnswerPhase: { zh: "作答", en: "Answer" },
  spStartPrep: { zh: "开始准备计时", en: "Start prep timer" },
  spStartAnswer: { zh: "开始作答", en: "Start answering" },
  spStop: { zh: "结束作答", en: "Stop" },
  spStartRecording: { zh: "开始录音", en: "Start recording" },
  spRecording: { zh: "录音中…", en: "Recording…" },
  spRerecord: { zh: "重录", en: "Re-record" },
  spMicDenied: {
    zh: "无法访问麦克风（或不支持录音）——已降级为纯文本作答，不影响评估。",
    en: "Microphone unavailable (or unsupported) — falling back to text-only answering. Assessment still works.",
  },
  spSelfCheck: { zh: "录音自评（回听后勾选，沿用雅思听口站清单）", en: "Self-check after playback (from the IELTS site)" },
  spTranscript: { zh: "作答转录（语音识别或手贴，可选）", en: "Transcript (speech-to-text or paste, optional)" },
  spTranscribe: { zh: "实时转录（Chrome）", en: "Live transcript (Chrome)" },
  spTranscribing: { zh: "转录中…", en: "Listening…" },
  spDuration: { zh: "作答时长", en: "Answer duration" },
  spPrepDuration: { zh: "准备用时", en: "Prep duration" },
  spBuildPrompt: { zh: "生成评估材料并复制", en: "Build & copy assessment material" },
  spHintsHidden: { zh: "作答进行中——提示与参考表达已隐藏，结束作答后显示。", en: "In progress — hints and follow-ups are hidden until you stop." },
  spSeconds: { zh: "{n} 秒", en: "{n}s" },
  spPart2Cue: { zh: " cue card 要点", en: " cue-card points" },
  spAgain: { zh: "再来一轮", en: "Another round" },
  spPhaseIdleHint: { zh: "先看题与提示 → 准备计时 → 独立作答（提示自动隐藏）→ 回听自评 → 生成评估材料", en: "Read the question → prep timer → answer independently (hints hidden) → playback & self-check → build material" },
  spAnswerTarget: { zh: "建议 {n} 秒", en: "target {n}s" },
  bridgeTitle: { zh: "听力工作台数据 · 来自雅思听口站", en: "Listening workbench data · from the IELTS site" },
  bridgePlacement: { zh: "定位档位", en: "Placement tier" },
  bridgeStreak: { zh: "连续打卡", en: "Check-in streak" },
  bridgeCheckinToday: { zh: "今日 {checked}/{total} 项", en: "{checked}/{total} today" },
  bridgeDictation: { zh: "听写正确率（最近 14 天）", en: "Dictation accuracy (last 14 days)" },
  bridgeDictationDays: { zh: "累计听写 {n} 天", en: "{n} days of dictation" },
  bridgeOpen: { zh: "打开听写台 ↗", en: "Open workbench ↗" },
  bridgeEntryHint: {
    zh: "想现在就开口练？姊妹站（雅思听口 7plus）提供每日更新的 BBC/CNN 素材与纯前端听写台，数据与本站同源互通。",
    en: "Want to practise right now? Our sister IELTS site serves daily BBC/CNN feeds and a zero-setup dictation workbench; data is shared on this origin.",
  },
  bridgeLinkSpeaking: { zh: "口语训练体系", en: "Speaking system" },
  bridgeLinkDictation: { zh: "听写工作台", en: "Dictation workbench" },
  bridgeLinkMaterials: { zh: "素材库", en: "Materials" },
};

export function translate(key: string, lang: UiLanguage, vars?: Record<string, string | number>): string {
  const entry = STR[key];
  let text = entry ? entry[lang] : key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(`{${k}}`, String(v));
    }
  }
  return text;
}

export function pick(bi: Bi | undefined, lang: UiLanguage): string {
  if (!bi) return "";
  return bi[lang];
}

export interface LangCtx {
  lang: UiLanguage;
  setLang: (l: UiLanguage) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

export const LangContext = createContext<LangCtx>({
  lang: "zh",
  setLang: () => undefined,
  t: (key, vars) => translate(key, "zh", vars),
});

export function useLang(): LangCtx {
  return useContext(LangContext);
}

/** 旧版本把翻译后的文本存进设置 value（切语言后下拉失配）——把存量值归一化为稳定枚举 key */
export function normalizeEnumValue(value: string, keys: string[]): string {
  if (!value || keys.includes(value)) return value;
  for (const k of keys) {
    const entry = STR[k];
    if (entry && (entry.zh === value || entry.en === value)) return k;
  }
  return value;
}

/** 维度名的双语选择 */
export function dimName(id: string, lang: UiLanguage): string {
  const d = DIMENSIONS.find((x) => x.id === id);
  if (!d) return id;
  return lang === "zh" ? d.zh : d.en;
}

import { DIMENSIONS } from "./types";
