/**
 * 口语训练页（V1.0 诚实占位：功能未上线，明确标注，不伪装可用）。
 * 给出当前即可用的 Mode B 工作流作为替代路径。
 */

import { Link } from "react-router-dom";
import { useLang } from "../lib/i18n";
import { Badge, Card, SectionTitle } from "../components/ui";

const MODES: Array<{ key: string; en: string; zh: string }> = [
  { key: "spModeDiary", en: "Daily Diary", zh: "每日日记：用英语独立描述当天的生活、工作、学习、情绪和计划" },
  { key: "spModeIelts", en: "IELTS Speaking", zh: "IELTS Speaking：Part 1 / 2 / 3 交互式问答" },
  { key: "spModeJob", en: "Job Interview", zh: "求职面试：自我介绍、优劣势、行为面试、STAR、追问" },
  { key: "spModeAcademic", en: "Academic Speaking", zh: "学术口语：研究介绍、研究缺口、方法、结果与讨论、审稿人问题" },
  { key: "spModeFree", en: "Free Conversation", zh: "自由对话：任选话题与 AI 交流" },
];

export default function Speaking() {
  const { t, lang } = useLang();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">{t("spTitle")}</h1>
        <div className="mt-2">
          <Badge tone="neutral">{t("spV11Badge")}</Badge>
        </div>
      </div>

      <Card className="p-5">
        <p className="text-sm leading-relaxed text-ink2">{t("spBody")}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            to="/assessment"
            className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            {t("asCopyPrompt")} →
          </Link>
        </div>
        <div className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-ink2">
          <p>{t("bridgeEntryHint")}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <a href="https://tanyaqiongcode.github.io/ielts-listen-speak-7plus/speaking.html" target="_blank" rel="noopener" className="text-accent underline-offset-2 hover:underline">
              {t("bridgeLinkSpeaking")} ↗
            </a>
            <a href="https://tanyaqiongcode.github.io/ielts-listen-speak-7plus/practice.html" target="_blank" rel="noopener" className="text-accent underline-offset-2 hover:underline">
              {t("bridgeLinkDictation")} ↗
            </a>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle>{t("spModes")}</SectionTitle>
        <ul className="space-y-2.5 text-sm">
          {MODES.map((m) => (
            <li key={m.key} className="border-b border-line/50 pb-2.5 last:border-0">
              <span className="font-medium text-ink">{m.en}</span>
              <span className="ml-2 text-xs text-ink2">{lang === "zh" ? m.zh : ""}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-ink2">
          {lang === "zh"
            ? "独立测评期间会给用户充分的思考和表达时间，不提前提供参考答案、不在回答过程中纠错——这些交互原则将在 V1.1 实现。"
            : "During independent assessment you will get ample thinking and speaking time — no early reference answers, no mid-answer corrections. These interaction rules arrive with V1.1."}
        </p>
      </Card>
    </div>
  );
}
