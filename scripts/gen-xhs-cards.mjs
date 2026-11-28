#!/usr/bin/env node
/**
 * 小红书图文物料生成器（marketing/xiaohongshu/）。
 * HTML + CSS 排版 → Playwright 截图（viewport 720×960 @2x = 1440×1920 PNG）。
 * 自带验收：PNG 尺寸、内容溢出、二维码实扫解码（jsQR）。
 * 运行：node scripts/gen-xhs-cards.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import QRCode from "qrcode";
import jsQR from "jsqr";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, "..", "marketing", "xiaohongshu");
const SITE_URL = "https://tanyaqiongcode.github.io/english-progress-lab/";

const C = {
  bg: "#FAFAFA", card: "#FFFFFF", line: "#E5E5E5",
  ink: "#171717", ink2: "#737373",
  accent: "#7897BB", ok: "#438D72", hint: "#C28A46",
};

const CSS = `
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 720px; height: 960px; overflow: hidden; }
body { background: ${C.bg}; color: ${C.ink};
  font-family: -apple-system, "PingFang SC", "Segoe UI", "Microsoft YaHei", sans-serif;
  -webkit-font-smoothing: antialiased; }
.page { height: 100%; padding: 55px 48px 48px; display: flex; flex-direction: column; }
.hdr { display: flex; justify-content: space-between; align-items: center;
  font-size: 11px; letter-spacing: .12em; color: ${C.ink2}; }
.hdr .brand { font-weight: 700; color: ${C.accent}; }
.ftr { margin-top: auto; display: flex; justify-content: space-between;
  font-size: 10.5px; color: #9E9E9E; letter-spacing: .04em; }
h1 { font-size: 33px; line-height: 1.32; letter-spacing: .01em; }
h1 .em { color: ${C.accent}; }
.sub { margin-top: 10px; font-size: 14.5px; line-height: 1.6; color: ${C.ink2}; }
.card { background: ${C.card}; border: 1px solid ${C.line}; border-radius: 14px; }
.section-label { font-size: 11px; font-weight: 700; letter-spacing: .18em; color: ${C.ink2}; }
.chip { display: inline-block; border: 1px solid ${C.line}; border-radius: 999px;
  padding: 5px 12px; font-size: 11.5px; color: ${C.ink2}; background: ${C.card}; }
.mono { font-variant-numeric: tabular-nums; }
`;

function chrome(inner, pageNo) {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8"><style>${CSS}</style></head>
<body><div class="page">
  <div class="hdr">
    <span class="brand">ENGLISH PROGRESS LAB · 英语进阶实验室</span>
    <span>${pageNo}</span>
  </div>
  ${inner}
  <div class="ftr">
    <span>把看得懂的词，变成听得出的词、说得出的句</span>
    <span>数据仅存本机 · 免下载</span>
  </div>
</div></body></html>`;
}

// ---------- P1 封面：一体化白底双轨评分卡 ----------
function coverCardHtml() {
  const dims = [
    { en: "Fluency and coherence", zh: "流利度与连贯性 · 权重 25%", score: 75, w: 75 },
    { en: "Grammatical accuracy and range", zh: "语法准确性与丰富度 · 权重 20%", score: 71, w: 71 },
    { en: "Active vocabulary and retrieval", zh: "主动词汇与提取能力 · 权重 20%", score: 74, w: 74 },
    { en: "Listening comprehension", zh: "听力理解 · 权重 20%", score: 76, w: 76 },
    { en: "Independent reasoning and paraphrasing", zh: "独立思考与复述 · 权重 15%", score: 68, w: 68 },
  ];
  const rows = dims.map((d) => `
    <div style="padding:9px 0;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;">
        <span style="font-size:13px;color:${C.ink};">${d.en}</span>
        <span style="font-size:13px;font-weight:600;color:${C.ink};white-space:nowrap;">${d.score}<span style="font-size:10px;font-weight:400;color:${C.ink2};">/100</span></span>
      </div>
      <div style="margin-top:5px;height:5px;border-radius:99px;background:#EFEFEF;">
        <div style="width:${d.w}%;height:100%;border-radius:99px;background:${C.accent};"></div>
      </div>
      <p style="margin-top:4px;font-size:10.5px;color:${C.ink2};">${d.zh}</p>
    </div>`).join("");

  // D1–D14 微缩格：D1 done / D2–D6 missed / D7 today(done) / D8–D13 upcoming / D14 upcoming+检查点
  let cells = "";
  for (let day = 1; day <= 14; day++) {
    const done = day === 1 || day === 7;
    const today = day === 7;
    const missed = !done && day < 7;
    const bg = done ? C.accent : missed ? "#ECECEC" : "transparent";
    const border = today ? `border:1.5px solid ${C.accent};` : `border:1px solid ${C.line};`;
    const color = done ? "#FFFFFF" : missed ? "#BDBDBD" : C.ink2;
    const dot = day === 1 || day === 7 || day === 14 ? `<div style="width:60%;height:2.5px;border-radius:99px;background:${C.hint};margin:2px auto 0;"></div>` : `<div style="height:4.5px;"></div>`;
    cells += `<div style="width:30px;text-align:center;">
      <div style="width:30px;height:30px;border-radius:6px;background:${bg};${border}display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:600;color:${color};">${day}</div>
      ${dot}
    </div>`;
  }

  return `
  <div class="card" style="padding:26px 28px 20px;">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">
      <div>
        <p style="font-size:11.5px;color:${C.ink2};">综合能力评分 <span style="font-size:10px;">· 五维加权</span></p>
        <p class="mono" style="margin-top:6px;font-size:52px;font-weight:700;line-height:1;color:${C.ink};">73.2<span style="font-size:16px;font-weight:400;color:${C.ink2};">/100</span></p>
        <p class="mono" style="margin-top:10px;font-size:13px;font-weight:600;color:${C.ok};">+2.0 <span style="font-weight:400;color:${C.ink2};">较 D1 基线</span></p>
      </div>
      <div style="border-left:1px solid ${C.line};padding-left:24px;">
        <p style="font-size:11.5px;color:${C.ink2};">IELTS 口语预估</p>
        <p class="mono" style="margin-top:6px;font-size:40px;font-weight:700;line-height:1.15;color:${C.ink};">5.5–6.0<span style="font-size:11px;font-weight:400;color:${C.ink2};"> · 暂定参考</span></p>
        <p style="margin-top:8px;font-size:10.5px;color:${C.ink2};">已评 3/4 项 · 发音未评估（仅有文字转录）<br/>非官方预估评分</p>
      </div>
    </div>
    <div style="margin-top:14px;border-top:1px solid ${C.line};padding-top:4px;">${rows}</div>
    <div style="margin-top:10px;border-top:1px solid ${C.line};padding-top:12px;">
      <p style="font-size:10px;font-weight:700;letter-spacing:.14em;color:${C.ink2};">14-DAY TRACKER · D1/D7/D14 = 测评日</p>
      <div style="display:flex;justify-content:space-between;margin-top:8px;">${cells}</div>
    </div>
  </div>`;
}

const PAGE1 = `
  <div>
    <p class="section-label">真实学习实践 · 独立开发</p>
    <h1 style="margin-top:12px;">把自用的 <span class="em">GPT 口语评分表</span><br/>做成了免费公开的英语实验室</h1>
    <p class="sub">不止打分——更帮你分清「看稿会读」与「真实能说」。<br/>每一次评分都必须引用你自己答案里的原文证据。</p>
  </div>
  <div style="margin-top:20px;">${coverCardHtml()}</div>
  <div style="margin-top:auto;padding-top:14px;display:flex;gap:10px;flex-wrap:wrap;">
    <span class="chip">网页版免下载</span>
    <span class="chip">无需 API Key 可用</span>
    <span class="chip">数据仅存本机浏览器</span>
  </div>`;

// ---------- P2 痛点：三个常见假象 ----------
function painRow(num, titleZh, titleEn, bodyZh, bodyEn) {
  return `
  <div class="card" style="padding:18px 20px;margin-top:14px;">
    <p style="font-size:11px;font-weight:700;color:${C.hint};letter-spacing:.1em;">假象 ${num}</p>
    <p style="margin-top:5px;font-size:16.5px;font-weight:700;color:${C.ink};">${titleZh}<span style="font-size:11px;font-weight:400;color:${C.ink2};">　${titleEn}</span></p>
    <p style="margin-top:6px;font-size:12.5px;line-height:1.65;color:${C.ink2};">${bodyZh}</p>
    <p style="margin-top:4px;font-size:11px;line-height:1.5;color:${C.accent};">→ ${bodyEn}</p>
  </div>`;
}

const PAGE2 = `
  <div>
    <p class="section-label">痛点共鸣</p>
    <h1 style="margin-top:12px;">为什么刷了无数题，<br/>真到开口还是<span class="em">卡壳</span>？</h1>
    <p class="sub">不是词汇量不够——是把三种「感觉学会了」误当成了「真的会了」。</p>
  </div>
  <div style="margin-top:6px;">
    ${painRow("1", "把「看稿流利朗读」当成口语水平", "Reading aloud ≠ speaking",
      "对着提示词很流畅，离开稿子立刻断电。因为大脑练的是「阅读 + 复述」，不是「独立组织语言」。",
      "本工具严格隔离 Independent 独立表达与 Assisted 辅助练习——看稿朗读绝不计入能力进步。")}
    ${painRow("2", "把「眼睛认识单词」当成听力过关", "Reading ≠ listening",
      "文本看得懂，连读弱读、数字日期一快就漏。「眼睛词汇」不会自动变成「耳朵词汇」。",
      "逐句盲听 + 听写台专治这一层：先暴露盲区，再归错因，最后跟读转成声音记忆。")}
    ${painRow("3", "被 AI 的「鼓励式夸奖」哄骗", "Flattering feedback ≠ assessment",
      "AI 光给高分不指错，每次都说进步很大——你根本不知道该练哪一项。",
      "双轨评分要求每一分引用你答案里的原文证据；证据不足的维度诚实显示 Not Assessed。")}
  </div>`;

// ---------- P3 硬核亮点 1：双轨评分 ----------
const PAGE3 = `
  <div>
    <p class="section-label">硬核亮点 ①</p>
    <h1 style="margin-top:12px;">两套独立标尺，<br/>每一分都要有<span class="em">原文证据</span></h1>
    <p class="sub">自定百分制与 IELTS Band 是两把独立的尺子——<b>不存在任何换算函数</b>，这是刻意设计。</p>
  </div>
  <div style="margin-top:18px;">
    <div class="card" style="padding:18px 20px;">
      <p style="font-size:11px;font-weight:700;letter-spacing:.14em;color:${C.accent};">尺子一 · 日常听说五维（0–100，程序加权）</p>
      <div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;font-size:12.5px;color:${C.ink};">
        <p>流利与连贯 <span class="mono" style="color:${C.ink2};">25%</span></p>
        <p>语法准确性与丰富度 <span class="mono" style="color:${C.ink2};">20%</span></p>
        <p>主动词汇与提取 <span class="mono" style="color:${C.ink2};">20%</span></p>
        <p>听力理解 <span class="mono" style="color:${C.ink2};">20%</span></p>
        <p>独立思考与复述 <span class="mono" style="color:${C.ink2};">15%</span></p>
        <p style="color:${C.ink2};">缺项标 Partial，绝不瞎凑</p>
      </div>
    </div>
    <div class="card" style="padding:18px 20px;margin-top:12px;">
      <p style="font-size:11px;font-weight:700;letter-spacing:.14em;color:${C.accent};">尺子二 · IELTS Speaking 四维预估（0–9）</p>
      <div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;font-size:12.5px;color:${C.ink};">
        <p>流利与连贯 FC</p><p>词汇资源 LR</p>
        <p>语法范围与准确 GRA</p><p>发音 P</p>
      </div>
      <p style="margin-top:8px;font-size:11.5px;line-height:1.6;color:${C.ink2};">
        两套分数独立评估、互不换算。纯文本作答时（无音频证据），<b style="color:${C.ink};">发音一项诚实显示 Not Assessed</b>，
        综合预估自动降级为保守区间——绝不编造发音分。</p>
    </div>
    <div class="card" style="padding:16px 20px;margin-top:12px;border-left:3px solid ${C.accent};">
      <p style="font-size:10.5px;font-weight:700;letter-spacing:.14em;color:${C.ink2};">评分依据示例（展开后可见）</p>
      <p style="margin-top:6px;font-size:12.5px;color:${C.ink};">原句：I very like porcelain, yesterday I go to the museum.</p>
      <p style="margin-top:3px;font-size:12.5px;color:${C.ok};">改法：I really like porcelain. / Yesterday I went to the museum.</p>
      <p style="margin-top:6px;font-size:11px;line-height:1.6;color:${C.ink2};">证据引用自学习者原始回答 → 归因（时态标记 / 搭配）→ 处方（每日 5 分钟过去时复述训练）。</p>
    </div>
  </div>`;

// ---------- P4 硬核亮点 2：零成本工作流 ----------
function stepCard(num, titleZh, bodyZh, bodyEn) {
  return `
  <div class="card" style="padding:16px 18px;display:flex;gap:14px;">
    <div style="flex-shrink:0;width:34px;height:34px;border-radius:10px;background:${C.accent};color:#FFF;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;">${num}</div>
    <div>
      <p style="font-size:14.5px;font-weight:700;color:${C.ink};">${titleZh}</p>
      <p style="margin-top:4px;font-size:12px;line-height:1.6;color:${C.ink2};">${bodyZh}</p>
      <p style="margin-top:3px;font-size:10.5px;line-height:1.5;color:${C.accent};">${bodyEn}</p>
    </div>
  </div>`;
}

const PAGE4 = `
  <div>
    <p class="section-label">硬核亮点 ②</p>
    <h1 style="margin-top:12px;">零成本用法：<span class="em">任意免费 AI</span> 都能跑通闭环</h1>
    <p class="sub">不需要绑卡、不需要配 API Key——ChatGPT / DeepSeek / Claude / 豆包都可以。</p>
  </div>
  <div style="margin-top:18px;display:flex;flex-direction:column;gap:12px;">
    ${stepCard("1", "抽题独立开口", "内置每日日记 / 雅思 Part 1–3（1 分钟准备 + 2 分钟计时）/ 求职 STAR 面试 / 自定义主题学术汇报。本地录音回听，对照 11 问自评清单。",
      "Independent answering with local timers, recording & self-check.")}
    ${stepCard("2", "一键复制评估包", "自动打包你的目标档位 + 当前题目 + 准备/作答用时 + 转录文本 + 15 条严苛教练准则提示词。",
      "One click assembles question, timings, transcript and a strict coaching prompt.")}
    ${stepCard("3", "发给任意对话 AI", "先正常对话看点评与追问（验证 AI 最没把握的判断），评估材料末尾自动附上可导入的 JSON。",
      "Chat naturally first; the importable JSON lands at the end of the reply.")}
    ${stepCard("4", "粘贴回填生成档案", "总分由程序重算（不采纳 AI 输出的总分），沉淀五维雷达、14 天前后测对比，以及 +1/+3/+7 天错句与地道词汇延迟回忆卡。",
      "Scores are recomputed locally; progress radar, 14-day deltas and spaced-recall cards build up automatically.")}
  </div>`;

// ---------- P5 硬核亮点 3：内置训练工具 2×2 ----------
function toolCard(icon, titleZh, bodyZh, tagZh) {
  return `
  <div class="card" style="padding:16px 18px;">
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <p style="font-size:14.5px;font-weight:700;color:${C.ink};">${icon} ${titleZh}</p>
      <span style="font-size:9.5px;font-weight:700;letter-spacing:.1em;color:${C.accent};border:1px solid ${C.accent};border-radius:99px;padding:2px 8px;white-space:nowrap;">${tagZh}</span>
    </div>
    <p style="margin-top:6px;font-size:12px;line-height:1.65;color:${C.ink2};">${bodyZh}</p>
  </div>`;
}

const PAGE5 = `
  <div>
    <p class="section-label">硬核亮点 ③</p>
    <h1 style="margin-top:12px;">不只是记录看板，<br/>内置<span class="em">四大听说训练工具</span></h1>
    <p class="sub">评估之外，练的动作也全在这一站——纯前端实现，数据不出本机。</p>
  </div>
  <div style="margin-top:18px;display:grid;grid-template-columns:1fr;gap:12px;">
    ${toolCard("🎯", "3 分钟快速摸底定档", "词频词汇估算 + TTS 盲听（每句限播 2 遍）+ 口语自评，三个模块全部完成才出结果，按木桶短板定起点档位。",
      "5–7 / 7–8 / 8–9 档")}
    ${toolCard("📡", "BBC / CNN 每日播客流", "GitHub Actions 每天自动同步最新一期 BBC 6 Minute English / Global News / CNN 10，只放行官方 https 音频。",
      "每日自动更新")}
    ${toolCard("🎧", "逐句精听听写工作台", "本地拖入任意音频 + 粘贴逐字稿：0.5–2× 变速、A-B 区间循环、三档错因统计；提前展开原文会诚实记为辅助听力。",
      "历史与雅思听口站互通")}
    ${toolCard("🔢", "7 类易混数字盲听特训", "专治 -teen/-ty、百分比与百分点、日期、金额、时长、大数字反应慢。英 / 美 / 澳音可切，独立模式每题限播 1 遍。",
      "独立 / 辅助分开统计")}
  </div>
  <p style="margin-top:14px;font-size:11px;line-height:1.6;color:${C.ink2};">
    配套训练指南 Playbook：精听四步法、影子跟读三步、复述训练、三档画像与毕业标准——短板评估结果会直接关联到处方与对应练习台。</p>`;

// ---------- P6 行动卡：二维码 + 指引 ----------
const PAGE6 = (qrDataUrl) => `
  <div>
    <p class="section-label">开始 Day 1</p>
    <h1 style="margin-top:12px;">免下载 · 免注册 ·<br/>打开浏览器就能<span class="em">练起来</span></h1>
    <p class="sub">保存本图长按识别，或用微信 / 小红书 / 系统相机扫码，也可以直接访问下方链接。</p>
  </div>
  <div class="card" style="margin-top:20px;padding:28px 24px;text-align:center;">
    <img class="qr" src="${qrDataUrl}" alt="QR code" style="width:260px;height:260px;" />
    <p class="mono" style="margin-top:14px;font-size:12px;font-weight:600;color:${C.accent};word-break:break-all;line-height:1.5;">${SITE_URL}</p>
    <p style="margin-top:8px;font-size:12px;color:${C.ink2};">电脑 / 手机浏览器直接访问 · 网页工具无需安装</p>
    <div style="margin-top:16px;border-top:1px solid ${C.line};padding-top:14px;text-align:left;">
      <p style="font-size:12px;line-height:1.7;color:${C.ink};">🔒 <b>隐私说明</b>：Local-first 架构——练习录音与历史记录默认只存在你自己的设备浏览器里，不上传服务器；支持一键导出 JSON 备份。</p>
      <p style="margin-top:8px;font-size:12px;line-height:1.7;color:${C.ink};">📸 <b>打卡彩蛋</b>：每次测完可一键生成同款 3:4 极简评分卡（白底 / 深色 / 中英双语可选），记录你的 14 天真实进阶。</p>
    </div>
    <div style="margin-top:16px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
      <span class="chip">IELTS 预估 · 非官方</span>
      <span class="chip">区分独立表达与辅助练习</span>
      <span class="chip">免费 · 开源方法</span>
    </div>
  </div>`;

// ---------- 生成与验收 ----------
const PAGES = [
  { file: "01-cover.png", no: "01 / 06", html: () => chrome(PAGE1, "01 / 06") },
  { file: "02-pain-points.png", no: "02 / 06", html: () => chrome(PAGE2, "02 / 06") },
  { file: "03-dual-scoring.png", no: "03 / 06", html: () => chrome(PAGE3, "03 / 06") },
  { file: "04-zero-cost-workflow.png", no: "04 / 06", html: () => chrome(PAGE4, "04 / 06") },
  { file: "05-listening-and-tools.png", no: "05 / 06", html: () => chrome(PAGE5, "05 / 06") },
  { file: "06-try-now.png", no: "06 / 06", html: (qr) => chrome(PAGE6(qr), "06 / 06") },
];

/** PNG 尺寸校验：直接读 IHDR（宽高位于第 16–24 字节，大端） */
function pngSize(file) {
  const buf = readFileSync(file);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

/** QR 实扫解码：把页面里的 <img class="qr"> 绘制到 canvas，取像素交给 jsQR */
async function decodeQr(page) {
  return page.evaluate(() => {
    const img = document.querySelector("img.qr");
    if (!img) return null;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    const { data, width, height } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    return { data: Array.from(data), width, height };
  }).then((r) => (r ? jsQR(new Uint8ClampedArray(r.data), r.width, r.height) : null));
}

async function main() {
  if (!existsSync(join(__dirname, "..", "node_modules"))) {
    console.error("请先 npm install");
    process.exit(1);
  }
  mkdirSync(OUT_DIR, { recursive: true });
  const qrDataUrl = await QRCode.toDataURL(SITE_URL, {
    width: 560, margin: 1, errorCorrectionLevel: "M",
    color: { dark: "#171717", light: "#FFFFFF" },
  });

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 720, height: 960 }, deviceScaleFactor: 2 });
  const failures = [];
  const check = (name, cond, detail = "") => {
    console.log(`${cond ? "✅" : "❌"} ${name}${cond ? "" : ` — ${detail}`}`);
    if (!cond) failures.push(name);
  };

  for (const spec of PAGES) {
    const html = spec.html(qrDataUrl);
    await page.setContent(html, { waitUntil: "load" });

    // 内容溢出校验：横向 / 纵向都不得超出 720×960
    const m = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      sh: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
    }));
    check(`${spec.file} 无横向溢出`, m.sw <= 720, `scrollWidth=${m.sw}`);
    check(`${spec.file} 无纵向截断`, m.sh <= 960, `scrollHeight=${m.sh}`);

    await page.screenshot({ path: join(OUT_DIR, spec.file), clip: { x: 0, y: 0, width: 720, height: 960 } });

    // PNG 尺寸（@2x → 1440×1920）
    const file = join(OUT_DIR, spec.file);
    const size = pngSize(file);
    check(`${spec.file} 分辨率 1440×1920`, size.w === 1440 && size.h === 1920, `${size.w}×${size.h}`);
  }

  // 二维码实扫解码（P6）
  await page.setContent(PAGES[5].html(qrDataUrl), { waitUntil: "load" });
  const decoded = await decodeQr(page);
  check("P6 二维码实扫解码指向站点", decoded?.data === SITE_URL, `decoded=${decoded?.data}`);
  await browser.close();

  console.log(`\n输出目录：${OUT_DIR}`);
  if (failures.length > 0) {
    console.error(`${failures.length} 项验收未通过`);
    process.exit(1);
  }
  console.log("全部验收通过 ✓");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
