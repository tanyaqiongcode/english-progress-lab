/**
 * Playbook 训练指南：7plus 方法论的结构化呈现（精听四步法 / 影子跟读 /
 * 复述 / 三档画像 / 分级素材）。Dashboard 短板卡会直达对应处方锚点。
 */

import { Link, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { useLang } from "../lib/i18n";
import { PLAYBOOK_SECTIONS } from "../lib/playbook";
import { SisterSwitch } from "./Listening";
import { Card, SectionTitle } from "../components/ui";

export default function Playbook() {
  const { t, lang } = useLang();
  const [search] = useSearchParams();

  // HashRouter 下不能用 href="#anchor"（会把地址改写成 #intensive 触发路由回首页）；
  // 目录用 scrollIntoView 按钮，Dashboard 直达链接带 ?sec= 参数自动定位。
  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  useEffect(() => {
    const sec = search.get("sec");
    if (sec) {
      window.setTimeout(() => scrollTo(sec), 150);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">{lang === "zh" ? "训练指南 Playbook" : "Training Playbook"}</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink2">
            {lang === "zh"
              ? "方法论核心浓缩：每一节都能直接落到当天的训练动作上。先定位，再按短板取处方。"
              : "The core methodology, distilled. Locate first, then take the prescription for your weakest dimension."}
          </p>
        </div>
        <SisterSwitch active="listening" />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {PLAYBOOK_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollTo(sec.id)}
              className="text-accent underline-offset-2 hover:underline"
            >
              {lang === "zh" ? sec.title.zh : sec.title.en}
            </button>
          ))}
          <Link to="/placement" className="text-accent underline-offset-2 hover:underline">{t("liPlacementLink")}</Link>
        </div>
      </Card>

      {PLAYBOOK_SECTIONS.map((sec) => (
        <Card key={sec.id} className="p-5">
          <div id={sec.id} className="-mt-16 pt-16" aria-hidden /> {/* 锚点偏移，避开 sticky 头部 */}
          <SectionTitle hint={`#${sec.id}`}>{lang === "zh" ? sec.title.zh : sec.title.en}</SectionTitle>
          <p className="text-sm leading-relaxed text-ink2">{lang === "zh" ? sec.intro.zh : sec.intro.en}</p>
          <ol className="mt-3 space-y-3">
            {sec.steps.map((st, i) => (
              <li key={i} className="rounded-lg border border-line bg-page p-3.5">
                <p className="text-sm font-semibold text-ink">
                  {i + 1}. {lang === "zh" ? st.title.zh : st.title.en}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink2">{lang === "zh" ? st.body.zh : st.body.en}</p>
              </li>
            ))}
          </ol>
        </Card>
      ))}

      <Card className="p-5 text-sm leading-relaxed text-ink2">
        <p>
          {lang === "zh" ? "训练动作就绪后，回到 " : "Ready to train? Head to "}
          <Link to="/listening" className="text-accent hover:underline">{t("navListening")}</Link>
          {" / "}
          <Link to="/speaking" className="text-accent hover:underline">{t("navSpeaking")}</Link>
          {lang === "zh" ? "，完成当天动作后到综合测评页导入 AI 评分。" : ", then import the AI assessment on the Assessment page."}
        </p>
      </Card>
    </div>
  );
}
