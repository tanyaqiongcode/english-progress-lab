/**
 * 分享评分卡 Canvas 渲染器。
 * - 3:4 1440×1920（小红书默认）/ 4:5 / 1:1 / 16:9；
 * - 极简白底 / 深色两种主题；中文 / 英文 / 双语三个语言版本；
 * - 默认不含姓名、录音、原始回答等隐私内容；
 * - 二维码指向当前部署网址（location.origin + BASE_URL），真实可达。
 */

import QRCode from "qrcode";
import { DIMENSIONS, type AssessmentRecord, type UiLanguage } from "./types";
import { ieltsSpeakingDisplay } from "./scoring";
import { translate } from "./i18n";

export type CardRatio = "3:4" | "4:5" | "1:1" | "16:9";
export type CardTheme = "light" | "dark";
export type CardLang = UiLanguage | "bi";

export const RATIO_SIZES: Record<CardRatio, { w: number; h: number }> = {
  "3:4": { w: 1440, h: 1920 },
  "4:5": { w: 1440, h: 1800 },
  "1:1": { w: 1440, h: 1440 },
  "16:9": { w: 1920, h: 1080 },
};

const T = (key: string, lang: UiLanguage) => translate(key, lang);

export interface CardOptions {
  ratio: CardRatio;
  theme: CardTheme;
  lang: CardLang;
  /** 用户输入的一句话训练总结（可选） */
  summary?: string;
  /** 与上次可比测评的变化，null 表示无可比记录 */
  delta?: number | null;
  /** 14 天打卡微缩条（可选；加入实验后才展示开关） */
  trackerStrip?: Array<{ day: number; state: "done" | "today" | "missed" | "upcoming"; overall: number | null }> | null;
}

/** 14 天打卡微缩条：done 填充蓝 / today 描边 / missed 浅灰 / upcoming 空框 */
function drawTrackerStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
  strip: NonNullable<CardOptions["trackerStrip"]>,
  p: Palette
): void {
  const size = 13 * k;
  const gap = 4 * k;
  ctx.fillStyle = p.ink2;
  ctx.font = font(16 * k, 600);
  ctx.fillText("14-DAY TRACKER", x, y - 8 * k);
  strip.forEach((d, i) => {
    const cx = x + i * (size + gap);
    if (d.state === "done") {
      ctx.fillStyle = p.accent;
      ctx.fillRect(cx, y, size, size);
    } else if (d.state === "today") {
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 2 * k;
      ctx.strokeRect(cx, y, size, size);
    } else if (d.state === "missed") {
      ctx.fillStyle = p.line;
      ctx.fillRect(cx, y, size, size);
    } else {
      ctx.strokeStyle = p.line;
      ctx.lineWidth = 1.5 * k;
      ctx.strokeRect(cx, y, size, size);
    }
    if (d.state === "done" || d.state === "today") {
      // 测评日（D1/D7/D14）画暖色下划点
      if (d.day === 1 || d.day === 7 || d.day === 14) {
        ctx.fillStyle = "#D97706";
        ctx.fillRect(cx, y + size + 2 * k, size, 2.5 * k);
      }
    }
  });
}

interface Palette {
  bg: string;
  ink: string;
  ink2: string;
  accent: string;
  line: string;
  warn: string;
}

const PALETTES: Record<CardTheme, Palette> = {
  light: { bg: "#FFFFFF", ink: "#171717", ink2: "#737373", accent: "#7897BB", line: "#E5E5E5", warn: "#C28A46" },
  dark: { bg: "#171717", ink: "#FAFAFA", ink2: "#A3A3A3", accent: "#9DB8D8", line: "#333333", warn: "#D9A96B" },
};

function font(size: number, weight = 400): string {
  return `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif`;
}

export function appUrl(): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${location.origin}${base}`;
}

export async function drawScoreCard(
  canvas: HTMLCanvasElement,
  record: AssessmentRecord,
  opts: CardOptions
): Promise<void> {
  const { w, h } = RATIO_SIZES[opts.ratio];
  const p = PALETTES[opts.theme];
  const landscape = opts.ratio === "16:9";

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);

  const pad = Math.round(w * 0.085);
  const contentW = w - pad * 2;

  // 二维码（真实部署网址）
  const qrDataUrl = await QRCode.toDataURL(appUrl(), {
    margin: 0,
    width: 240,
    color: { dark: p.ink, light: "#00000000" },
  });
  const qrImg = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error("QR render failed"));
    qrImg.src = qrDataUrl;
  });

  const dateStr = new Date(record.assessmentDate + "T00:00:00").toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const dayLine = record.trainingDay
    ? T("commonDayOf14", "en").replace("{n}", String(record.trainingDay))
    : "";

  const ielts = ieltsSpeakingDisplay(record.ieltsSpeaking);
  const isDemo = record.isDemo;

  // ---- 尺寸刻度：以 1440 宽为基准 1.0 ----
  const k = w / 1440;

  if (!landscape) {
    // ===== 竖版布局 =====
    let y = pad;

    // 品牌行
    ctx.fillStyle = p.accent;
    ctx.font = font(30 * k, 700);
    ctx.fillText("ENGLISH PROGRESS LAB", pad, y + 30 * k);
    ctx.font = font(22 * k);
    ctx.fillStyle = p.ink2;
    const dateLine = `${dateStr}${dayLine ? "  |  " + dayLine : ""}`;
    ctx.fillText(dateLine, pad, y + 68 * k);
    if (isDemo) {
      ctx.fillStyle = p.warn;
      ctx.font = font(22 * k, 600);
      ctx.fillText("DEMO DATA", w - pad - ctx.measureText("DEMO DATA").width, y + 30 * k);
    }
    y += 110 * k;

    // 分隔线
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
    y += 46 * k;

    // 左：综合分  右：IELTS
    ctx.fillStyle = p.ink2;
    ctx.font = font(26 * k);
    ctx.fillText(T("dashFinalScore", opts.lang === "en" ? "en" : "zh"), pad, y + 26 * k);
    if (ielts.label) {
      ctx.fillText(T("dashIeltsEstimate", opts.lang === "en" ? "en" : "zh"), pad + contentW * 0.55, y + 26 * k);
    }
    y += 40 * k;
    ctx.fillStyle = p.ink;
    ctx.font = font(150 * k, 700);
    const overallStr = record.overall !== null ? record.overall.toFixed(1) : "–";
    ctx.fillText(overallStr, pad - 6 * k, y + 130 * k);
    const ow = ctx.measureText(overallStr).width;
    ctx.font = font(40 * k);
    ctx.fillStyle = p.ink2;
    ctx.fillText("/100", pad - 6 * k + ow + 12 * k, y + 130 * k);

    if (ielts.label) {
      ctx.fillStyle = p.ink;
      ctx.font = font(96 * k, 700);
      ctx.fillText(ielts.label, pad + contentW * 0.55, y + 122 * k);
      ctx.fillStyle = p.ink2;
      ctx.font = font(30 * k);
      ctx.fillText(T("dashProvisional", opts.lang === "en" ? "en" : "zh"), pad + contentW * 0.55, y + 170 * k);
    }
    y += 170 * k;

    // delta
    if (typeof opts.delta === "number") {
      ctx.fillStyle = opts.delta >= 0 ? "#438D72" : p.warn;
      ctx.font = font(30 * k, 600);
      const sign = opts.delta >= 0 ? "+" : "";
      ctx.fillText(`${sign}${opts.delta.toFixed(1)} · ${T("commonCompareLast", opts.lang === "en" ? "en" : "zh")}`, pad, y + 8 * k);
      y += 40 * k;
    } else if (!record.overallComplete && record.overall !== null) {
      ctx.fillStyle = p.warn;
      ctx.font = font(28 * k, 600);
      ctx.fillText(T("commonPartial", opts.lang === "en" ? "en" : "zh"), pad, y + 8 * k);
      y += 40 * k;
    }

    y += 26 * k;
    ctx.strokeStyle = p.line;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
    y += 44 * k;

    // 五维：行高填满到页脚，避免出现空带
    const footH = 330 * k;
    const rowsTop = y;
    const rowH = Math.max(96 * k, (h - pad - footH - rowsTop) / DIMENSIONS.length);
    for (const dim of DIMENSIONS) {
      const score = record.dimensionScores[dim.id];
      const assessed = score !== null && score !== undefined;
      // 顶行统一英文名（maxWidth 防撞右侧分数）；中文名并入下方权重行
      ctx.fillStyle = assessed ? p.ink : p.ink2;
      ctx.font = font(28 * k, 500);
      ctx.fillText(dim.en, pad, y + 26 * k, contentW - 150 * k);
      // 分数
      ctx.fillStyle = assessed ? p.ink : p.ink2;
      ctx.font = font(30 * k, 600);
      const scoreStr = assessed ? `${score}/100` : T("commonNotAssessed", opts.lang === "en" ? "en" : "zh");
      ctx.fillText(scoreStr, w - pad - ctx.measureText(scoreStr).width, y + 26 * k);
      // 细条
      const barY = y + 44 * k;
      ctx.fillStyle = p.line;
      ctx.fillRect(pad, barY, contentW, 6 * k);
      if (assessed) {
        ctx.fillStyle = p.accent;
        ctx.fillRect(pad, barY, (contentW * (score as number)) / 100, 6 * k);
      }
      // 下行：中文名 · 权重（英文版只保留权重）
      ctx.fillStyle = p.ink2;
      ctx.font = font(20 * k);
      const weightText = opts.lang === "en"
        ? `${T("commonWeight", "en")}: ${Math.round(dim.weight * 100)}%`
        : `${dim.zh} · ${T("commonWeight", "zh")}: ${Math.round(dim.weight * 100)}%`;
      ctx.fillText(weightText, pad, barY + 34 * k);
      y += rowH;
    }

    // 底部：summary + URL + QR + 声明
    const footY = h - pad - footH;

    // 摘要（可换行）
    let cursorY = footY;
    if (opts.summary && opts.summary.trim()) {
      ctx.fillStyle = p.ink;
      ctx.font = font(32 * k, 500);
      const lines = wrapText(ctx, opts.summary.trim(), contentW);
      for (const ln of lines.slice(0, 3)) {
        ctx.fillText(ln, pad, cursorY + 34 * k);
        cursorY += 50 * k;
      }
    }

    // 声明
    ctx.fillStyle = p.ink2;
    ctx.font = font(21 * k);
    const disclaimer = T("disclaimerIelts", opts.lang === "en" ? "en" : "zh");
    for (const ln of wrapText(ctx, disclaimer, contentW - 300 * k)) {
      ctx.fillText(ln, pad, cursorY + 26 * k);
      cursorY += 30 * k;
    }
    if (ielts.label === "") {
      // 无 IELTS 也要有本地声明
      ctx.fillText(T("disclaimerLocal", opts.lang === "en" ? "en" : "zh"), pad, cursorY + 26 * k);
    }

    // URL
    ctx.fillStyle = p.accent;
    ctx.font = font(24 * k, 600);
    ctx.fillText(appUrl(), pad, h - pad - 20 * k);

    if (opts.trackerStrip && opts.trackerStrip.length === 14) {
      drawTrackerStrip(ctx, pad, h - pad - 86 * k, k, opts.trackerStrip, p);
    }
    // QR
    const qrSize = 170 * k;
    ctx.drawImage(qrImg, w - pad - qrSize, h - pad - qrSize - 30 * k, qrSize, qrSize);
    // 二维码旁的中文引导（bi/zh 用中文文案，小红书受众）
    ctx.fillStyle = p.ink;
    ctx.font = font(22 * k, 600);
    ctx.textAlign = "right";
    ctx.fillText(T("cardFooterPrompt", opts.lang === "en" ? "en" : "zh"), w - pad, h - pad - qrSize - 52 * k);
    ctx.textAlign = "left";
  } else {
    // ===== 16:9 横版布局：左信息 + 右五维 =====
    let y = pad;
    ctx.fillStyle = p.accent;
    ctx.font = font(30 * k, 700);
    ctx.fillText("ENGLISH PROGRESS LAB", pad, y + 30 * k);
    ctx.fillStyle = p.ink2;
    ctx.font = font(22 * k);
    ctx.fillText(`${dateStr}${dayLine ? "  |  " + dayLine : ""}`, pad, y + 66 * k);
    if (isDemo) {
      ctx.fillStyle = p.warn;
      ctx.font = font(22 * k, 600);
      ctx.fillText("DEMO DATA", w - pad - ctx.measureText("DEMO DATA").width, y + 30 * k);
    }
    y += 120 * k;

    const leftW = contentW * 0.46;
    // 左列：综合分 + IELTS + delta + summary
    ctx.fillStyle = p.ink2;
    ctx.font = font(24 * k);
    ctx.fillText(T("dashFinalScore", opts.lang === "en" ? "en" : "zh"), pad, y + 24 * k);
    y += 34 * k;
    ctx.fillStyle = p.ink;
    ctx.font = font(120 * k, 700);
    const overallStr = record.overall !== null ? record.overall.toFixed(1) : "–";
    ctx.fillText(overallStr, pad - 6 * k, y + 104 * k);
    const ow = ctx.measureText(overallStr).width;
    ctx.font = font(34 * k);
    ctx.fillStyle = p.ink2;
    const w100 = ctx.measureText("/100").width;
    ctx.fillText("/100", pad - 6 * k + ow + 10 * k, y + 104 * k);
    // delta 与大数字同行（16:9 高度有限，独立行会与底部页脚相撞）
    if (typeof opts.delta === "number") {
      ctx.fillStyle = opts.delta >= 0 ? "#438D72" : p.warn;
      ctx.font = font(30 * k, 600);
      const sign = opts.delta >= 0 ? "+" : "";
      ctx.fillText(
        `${sign}${opts.delta.toFixed(1)}`,
        pad - 6 * k + ow + 10 * k + w100 + 28 * k,
        y + 104 * k
      );
    }
    y += 150 * k;

    if (ielts.label) {
      ctx.fillStyle = p.ink2;
      ctx.font = font(24 * k);
      ctx.fillText(T("dashIeltsEstimate", opts.lang === "en" ? "en" : "zh"), pad, y + 20 * k);
      ctx.fillStyle = p.ink;
      ctx.font = font(64 * k, 700);
      ctx.fillText(ielts.label, pad, y + 84 * k);
      // 用大字号的字体测量标签宽度，避免 Provisional 文字叠到大数字上
      const labelW = ctx.measureText(ielts.label).width;
      ctx.fillStyle = p.ink2;
      ctx.font = font(24 * k);
      ctx.fillText(T("dashProvisional", opts.lang === "en" ? "en" : "zh"), pad + labelW + 24 * k, y + 84 * k);
      y += 110 * k;
    }

    // 左列底部：QR + URL + 声明（固定锚定底部，声明在 QR 右侧且不越过右列）
    const qrSize = 120 * k;
    // 摘要与底部留出安全距离
    if (opts.summary && opts.summary.trim() && y < h - pad - qrSize - 90 * k) {
      ctx.fillStyle = p.ink;
      ctx.font = font(26 * k, 500);
      const lines = wrapText(ctx, opts.summary.trim(), leftW);
      for (const ln of lines.slice(0, 2)) {
        ctx.fillText(ln, pad, y + 30 * k);
        y += 40 * k;
      }
    }
    if (opts.trackerStrip && opts.trackerStrip.length === 14) {
      drawTrackerStrip(ctx, pad, h - pad - qrSize - 64 * k, k, opts.trackerStrip, p);
    }
    ctx.fillStyle = p.accent;
    ctx.font = font(20 * k, 600);
    ctx.fillText(appUrl(), pad, h - pad - qrSize - 18 * k);
    ctx.drawImage(qrImg, pad, h - pad - qrSize, qrSize, qrSize);
    ctx.fillStyle = p.ink;
    ctx.font = font(24 * k, 600);
    ctx.fillText(T("cardFooterPrompt", opts.lang === "en" ? "en" : "zh"), pad + qrSize + 28 * k, h - pad - qrSize + 40 * k);
    ctx.fillStyle = p.ink2;
    ctx.font = font(19 * k);
    const disc = T("disclaimerIelts", opts.lang === "en" ? "en" : "zh");
    let dy = h - pad - 14 * k;
    const discX = pad + qrSize + 28 * k;
    for (const ln of wrapText(ctx, disc, w - pad - discX).reverse().slice(0, 3)) {
      ctx.fillText(ln, discX, dy);
      dy -= 26 * k;
    }

    // 右列：五维
    const rx = pad + leftW + 70 * k;
    const rw = w - pad - rx;
    let ry = pad + 30 * k;
    const rowH = (h - pad * 2 - 60 * k) / DIMENSIONS.length;
    for (const dim of DIMENSIONS) {
      const score = record.dimensionScores[dim.id];
      const assessed = score !== null && score !== undefined;
      ctx.fillStyle = assessed ? p.ink : p.ink2;
      ctx.font = font(24 * k, 500);
      ctx.fillText(dim.en, rx, ry + 24 * k, rw - 130 * k);
      ctx.font = font(26 * k, 600);
      const scoreStr = assessed ? `${score}/100` : T("commonNotAssessed", opts.lang === "en" ? "en" : "zh");
      ctx.fillStyle = assessed ? p.ink : p.ink2;
      ctx.fillText(scoreStr, w - pad - ctx.measureText(scoreStr).width, ry + 24 * k);
      const barY = ry + 40 * k;
      ctx.fillStyle = p.line;
      ctx.fillRect(rx, barY, rw, 5 * k);
      if (assessed) {
        ctx.fillStyle = p.accent;
        ctx.fillRect(rx, barY, (rw * (score as number)) / 100, 5 * k);
      }
      ctx.fillStyle = p.ink2;
      ctx.font = font(18 * k);
      const weightText = opts.lang === "en"
        ? `${T("commonWeight", "en")}: ${Math.round(dim.weight * 100)}%`
        : `${dim.zh} · ${T("commonWeight", "zh")}: ${Math.round(dim.weight * 100)}%`;
      ctx.fillText(weightText, rx, barY + 30 * k);
      ry += rowH;
    }
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  // 中文按字断行，英文按词断行
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line !== "") {
      lines.push(line);
      line = ch === " " ? "" : ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function exportCardPng(record: AssessmentRecord, opts: CardOptions, filename: string): Promise<void> {
  const canvas = document.createElement("canvas");
  await drawScoreCard(canvas, record, opts);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG export failed");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
