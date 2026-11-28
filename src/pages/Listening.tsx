/**
 * 听力训练页（V1.0 诚实占位：功能未上线，明确标注）。
 * 当前可用：完整 40 题雅思式听力测试的手动录入（查表给参考 Band）。
 */

import { Link } from "react-router-dom";
import { useLang } from "../lib/i18n";
import { Badge, Card, SectionTitle } from "../components/ui";

const TYPES = [
  { en: "Daily conversations", zh: "日常对话" },
  { en: "Workplace conversations", zh: "职场对话" },
  { en: "Academic lectures", zh: "学术讲座" },
  { en: "News reports", zh: "新闻报道" },
  { en: "Number-specific drills", zh: "数字专项训练" },
  { en: "IELTS-style Listening", zh: "IELTS-style Listening" },
];

export default function Listening() {
  const { t, lang } = useLang();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">{t("liTitle")}</h1>
        <div className="mt-2">
          <Badge tone="neutral">{t("liV11Badge")}</Badge>
        </div>
      </div>

      <Card className="p-5">
        <p className="text-sm leading-relaxed text-ink2">{t("liBody")}</p>
        <div className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-ink2">
          <p>{t("bridgeEntryHint")}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <a href="https://tanyaqiongcode.github.io/ielts-listen-speak-7plus/practice.html" target="_blank" rel="noopener" className="text-accent underline-offset-2 hover:underline">
              {t("bridgeLinkDictation")} ↗
            </a>
            <a href="https://tanyaqiongcode.github.io/ielts-listen-speak-7plus/materials.html" target="_blank" rel="noopener" className="text-accent underline-offset-2 hover:underline">
              {t("bridgeLinkMaterials")} ↗
            </a>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            to="/assessment"
            className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            {t("asIeltsListening")} →
          </Link>
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-5">
          <SectionTitle>{t("liFlow")}</SectionTitle>
          <p className="text-sm leading-relaxed text-ink">{t("liFlowSteps")}</p>
          <p className="mt-3 text-xs leading-relaxed text-ink2">
            {lang === "zh"
              ? "首次测评隐藏原文/答案/提示；独立听力只播放一次；提前看原文记为 Assisted Listening。"
              : "First pass hides transcript/answers/hints; independent listening plays once; peeking the transcript flags the attempt as Assisted Listening."}
          </p>
        </Card>
        <Card className="p-5">
          <SectionTitle>{lang === "zh" ? "材料类型" : "Material types"}</SectionTitle>
          <ul className="space-y-1.5 text-sm text-ink">
            {TYPES.map((x) => (
              <li key={x.en}>· {x.en}{lang === "zh" ? `（${x.zh}）` : ""}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-ink2">
            {lang === "zh"
              ? "AI 生成的模拟材料将明确标记为 AI-generated practice material；真实新闻注明来源与日期。"
              : "AI-generated material will be clearly flagged; real news items always cite source and date."}
          </p>
        </Card>
      </div>
    </div>
  );
}
