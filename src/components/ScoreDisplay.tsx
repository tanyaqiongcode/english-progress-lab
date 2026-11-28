/**
 * 核心评分展示：严格还原参考截图的布局——
 * 左侧大号综合分，右侧 IELTS 预估 + Provisional assessment，
 * 下方五行维度（名称 / 细蓝条 / 分数 / 权重 / 可展开依据）。
 */

import { DIMENSIONS, type AssessmentRecord } from "../lib/types";
import { ieltsSpeakingDisplay } from "../lib/scoring";
import { useLang } from "../lib/i18n";
import { Badge, Card, Disclosure } from "./ui";

export function DimensionRows({
  record,
  showWeights = true,
}: {
  record: AssessmentRecord;
  showWeights?: boolean;
}) {
  const { t, lang } = useLang();
  return (
    <ul className="divide-y divide-line/60">
      {DIMENSIONS.map((dim) => {
        const score = record.dimensionScores[dim.id];
        const detail = record.dimensionDetails?.[dim.id];
        const assessed = score !== null && score !== undefined;
        return (
          <li key={dim.id} className="py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] text-ink">{dim.en}</span>
              <span className="shrink-0 text-[15px] font-semibold text-ink" aria-label={assessed ? `${score}` : t("commonNotAssessed")}>
                {assessed ? (
                  <>
                    {score}
                    <span className="text-xs font-normal text-ink2">/100</span>
                  </>
                ) : (
                  <span className="text-xs font-normal text-ink2">{t("commonNotAssessed")}</span>
                )}
              </span>
            </div>
            <div className="scorebar mt-2" role="img" aria-label={assessed ? `${dim.en} ${score}/100` : dim.en}>
              <span style={{ width: assessed ? `${score}%` : "0%" }} />
            </div>
            {showWeights ? (
              <p className="mt-1.5 text-xs text-ink2">
                {lang === "zh" ? `${dim.zh} · ` : ""}{t("commonWeight")}: {Math.round(dim.weight * 100)}%
              </p>
            ) : null}
            {assessed && (detail?.evidence || detail?.errors || detail?.suggestion) ? (
              <Disclosure summary={t("asEvidenceTitle")}>
                {detail?.evidence ? (
                  <p>
                    <span className="font-medium text-ink">{t("asEvidence")}：</span>
                    {detail.evidence}
                  </p>
                ) : null}
                {detail?.errors ? (
                  <p>
                    <span className="font-medium text-ink">{t("asErrors")}：</span>
                    {detail.errors}
                  </p>
                ) : null}
                {detail?.suggestion ? (
                  <p>
                    <span className="font-medium text-ink">{t("asSuggestion")}：</span>
                    {detail.suggestion}
                  </p>
                ) : null}
              </Disclosure>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function OverallPanel({
  record,
  delta,
  scoreLabel,
  comparableText,
  deltaSubject,
  embedded = false,
}: {
  record: AssessmentRecord;
  delta: number | null;
  /** 缺省为"综合能力评分"；报告页可传入更具体的标签 */
  scoreLabel?: string;
  comparableText?: string;
  /** 比较对象说明（如 “D1 基线”），有 delta 时显示在数值旁 */
  deltaSubject?: { zh: string; en: string } | null;
  /** true = 不渲染外层卡片（嵌入更大的合体卡使用） */
  embedded?: boolean;
}) {
  const { t, lang } = useLang();
  const ielts = ieltsSpeakingDisplay(record.ieltsSpeaking);
  const isPartial = !record.overallComplete;
  const ieltsAssessed = [record.ieltsSpeaking?.fluencyCoherence, record.ieltsSpeaking?.lexicalResource, record.ieltsSpeaking?.grammaticalRangeAccuracy, record.ieltsSpeaking?.pronunciation]
    .filter((v) => v !== null && v !== undefined).length;

  const inner = (
    <>
      <div className="grid grid-cols-2 gap-6">
        <div>
          <p className="text-sm text-ink2">
            {scoreLabel ?? t("overallScoreLabel")}
            <span className="ml-1.5 text-xs">· {t("overallWeightedHint")}</span>
          </p>
          <p className="big-number mt-1.5 text-5xl text-ink sm:text-6xl">
            {record.overall !== null ? record.overall.toFixed(1) : "–"}
            <span className="ml-1 text-lg font-normal text-ink2">/100</span>
          </p>
          {isPartial ? (
            <div className="mt-2">
              <Badge tone="warn">{t("commonPartial")}</Badge>
              <p className="mt-1.5 text-xs leading-relaxed text-ink2">{t("dashPartialNote")}</p>
            </div>
          ) : null}
        </div>
        <div>
          <p className="text-sm text-ink2">{t("dashIeltsEstimate")}</p>
          <p className="big-number mt-1.5 text-4xl text-ink sm:text-5xl" aria-label={ielts.label || t("commonNotAssessed")}>
            {ielts.label || <span className="text-2xl font-normal text-ink2">{t("commonNotAssessed")}</span>}
            {ielts.label && !ielts.complete ? (
              <span className="ml-2 align-middle text-xs font-normal text-ink2">· {t("bandProvisionalRef")}</span>
            ) : null}
          </p>
          {ielts.label ? (
            <p className="mt-2 text-sm text-ink2">
              {t("ieltsEvidenceCount", { n: ieltsAssessed })}
              {!ielts.complete && record.ieltsSpeaking && record.ieltsSpeaking.pronunciation === null ? (
                <span> · {t("ieltsPronMissing")}</span>
              ) : null}
            </p>
          ) : null}
          {ielts.label ? (
            <p className="mt-1 text-xs text-ink2">{t("ieltsUnofficial")}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-ink2">
        {delta !== null ? (
          <p className={delta >= 0 ? "text-ok" : "text-warn"}>
            {delta >= 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
            {deltaSubject ? (
              <> · {t("commonCompareSubject", { subject: lang === "zh" ? deltaSubject.zh : deltaSubject.en })}</>
            ) : (
              <> · {t("commonCompareLast")}</>
            )}
          </p>
        ) : (
          <p>{comparableText ?? t("commonNotComparable")}</p>
        )}
        {ielts.label ? <p className="mt-1">{t("disclaimerIelts")}</p> : null}
        {record.isDemo ? (
          <p className="mt-1 font-medium text-warn">※ {t("commonDemo")}</p>
        ) : null}
      </div>
    </>
  );
  if (embedded) return inner;
  return <Card className="p-5 sm:p-7">{inner}</Card>;
}
