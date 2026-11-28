/**
 * 分享评分卡页：预览即所得（canvas 按真实分辨率绘制，CSS 缩放显示）。
 * 支持四种比例 / 两种主题 / 三种语言版本，用户确认后再保存。
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useStore } from "../store";
import { useLang } from "../lib/i18n";
import { progressComparison } from "../lib/progress";
import { trialDayStatuses } from "../lib/trial";
import {
  drawScoreCard,
  exportCardPng,
  RATIO_SIZES,
  type CardRatio,
  type CardTheme,
  type CardLang,
} from "../lib/sharecard";
import { Button, Card, EmptyState, inputCls } from "../components/ui";
import type { AssessmentRecord } from "../lib/types";

export default function ScoreCard() {
  const { records, trial } = useStore();
  const { t, lang } = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const sorted = useMemo(
    () => [...records].sort((a, b) => (a.assessmentDate + a.createdAt).localeCompare(b.assessmentDate + b.createdAt)),
    [records]
  );
  const [search] = useSearchParams();
  // 从报告详情跳转时带上 ?id=，分享卡默认选中该条记录
  const [selectedId, setSelectedId] = useState(search.get("id") ?? sorted[sorted.length - 1]?.id ?? "");
  const [ratio, setRatio] = useState<CardRatio>("3:4");
  const [theme, setTheme] = useState<CardTheme>("light");
  const [cardLang, setCardLang] = useState<CardLang>("bi");
  const [summary, setSummary] = useState("");
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [showTracker, setShowTracker] = useState(false);
  const trackerStrip = useMemo(
    () => (trial.joined && showTracker ? trialDayStatuses(trial, records) : undefined),
    [trial, records, showTracker]
  );
  const [savedMsg, setSavedMsg] = useState("");

  const record: AssessmentRecord | null = sorted.find((r) => r.id === selectedId) ?? sorted[sorted.length - 1] ?? null;

  // 与全站统一的可比口径（lib/progress.ts）：仅完整分 + 仅 independent
  const delta = useMemo(() => {
    if (!record || record.overall === null) return null;
    return progressComparison(sorted, record).delta;
  }, [record, sorted]);

  useEffect(() => {
    if (!record || !canvasRef.current) return;
    drawScoreCard(canvasRef.current, record, { ratio, theme, lang: cardLang, summary, delta, trackerStrip })
      .then(() => {
        // 生成 dataURL：手机端长按 <img> 即可保存到相册（<a download> 在 iOS/微信里体验差）
        try {
          setPngUrl(canvasRef.current?.toDataURL("image/png") ?? null);
        } catch {
          setPngUrl(null);
        }
      })
      .catch(() => undefined);
  }, [record, ratio, theme, cardLang, summary, delta, trackerStrip]);

  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  const canShareFiles = typeof nav.share === "function" && typeof nav.canShare === "function";

  async function shareCard() {
    if (!pngUrl) return;
    try {
      const blob = await (await fetch(pngUrl)).blob();
      const file = new File([blob], "english-progress-scorecard.png", { type: "image/png" });
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: "English Progress Lab" });
      }
    } catch {
      // 用户取消分享属正常，忽略
    }
  }

  if (records.length === 0 || !record) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-ink">{t("scTitle")}</h1>
        <EmptyState title={t("commonNoData")} body={t("dashEmptyBody")} />
      </div>
    );
  }

  const size = RATIO_SIZES[ratio];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">{t("scTitle")}</h1>
        <p className="mt-1 text-xs leading-relaxed text-ink2">{t("scPrivacyNote")}</p>
      </div>

      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-ink">{t("scChooseRecord")}</span>
            <select className={inputCls} value={record.id} onChange={(e) => setSelectedId(e.target.value)}>
              {sorted.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.assessmentDate} · {t("dashFinalScore")} {r.overall !== null ? r.overall.toFixed(1) : "–"}
                  {r.isDemo ? ` · ${t("commonDemo")}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-ink">{t("scSummaryPlaceholder")}</span>
            <input className={inputCls} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={60} />
          </label>
        </div>

        <div className="mt-4 space-y-3">
          <Choice
            label={t("scRatio")}
            value={ratio}
            onChange={(v) => setRatio(v as CardRatio)}
            options={[
              ["3:4", t("scR34")],
              ["4:5", t("scR45")],
              ["1:1", t("scR11")],
              ["16:9", t("scR169")],
            ]}
          />
          <Choice
            label={t("scTheme")}
            value={theme}
            onChange={(v) => setTheme(v as CardTheme)}
            options={[
              ["light", t("scLight")],
              ["dark", t("scDark")],
            ]}
          />
          <Choice
            label={t("scLangMode")}
            value={cardLang}
            onChange={(v) => setCardLang(v as CardLang)}
            options={[
              ["zh", t("scLzh")],
              ["en", t("scLen")],
              ["bi", t("scLbi")],
            ]}
          />
        </div>
      </Card>

      <div
        className={`overflow-hidden rounded-card border border-line ${pngUrl ? "hidden md:block" : ""}`}
        style={{ background: theme === "dark" ? "#171717" : "#FFFFFF" }}
      >
        <canvas
          ref={canvasRef}
          className="mx-auto h-auto w-full max-w-md"
          style={{ aspectRatio: `${size.w} / ${size.h}` }}
          aria-label={t("scTitle")}
        />
      </div>

      {pngUrl ? (
        <div className="md:hidden">
          {/* 手机端长按此图保存到相册（iOS Safari / 微信内置浏览器的 download 体验差） */}
          <img src={pngUrl} alt={t("scTitle")} className="w-full rounded-card border border-line" />
          <p className="mt-1.5 text-xs text-ink2">{t("cardShareHint")}</p>
        </div>
      ) : null}

      {trial.joined ? (
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={showTracker}
            onChange={(e) => setShowTracker(e.target.checked)}
            className="h-4 w-4 accent-[#7897BB]"
          />
          {t("scShowTracker")}
        </label>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => {
            exportCardPng(record, { ratio, theme, lang: cardLang, summary, delta, trackerStrip }, `english-progress-${record.assessmentDate}-${ratio.replace(":", "x")}.png`);
            setSavedMsg("PNG ✓");
            window.setTimeout(() => setSavedMsg(""), 3000);
          }}
        >
          {t("scSavePng")} ({size.w}×{size.h})
        </Button>
        {canShareFiles ? (
          <Button variant="ghost" onClick={shareCard}>
            {t("cardShareButton")}
          </Button>
        ) : null}
        <span className="text-sm text-ok">{savedMsg}</span>
      </div>
      <p className="text-xs text-ink2">{lang === "zh" ? `二维码与网址指向当前部署地址，保存后真实可扫。` : "The QR code points to the deployed URL — scannable after saving."}</p>
    </div>
  );
}

function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              value === v ? "border-accent bg-accent/10 text-accent" : "border-line bg-card text-ink2"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
