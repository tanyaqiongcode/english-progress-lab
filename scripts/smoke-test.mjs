#!/usr/bin/env node
/**
 * 冒烟测试：node scripts/smoke-test.mjs [baseURL]
 * 需先起本地静态服务（npm run build && npm run preview → http://localhost:4173/english-progress-lab/）。
 * 使用系统 Chrome（channel: "chrome"），无需下载浏览器。
 *
 * 覆盖 PRD 第 19 节验收清单：
 * 1. 演示评分程序计算为 71.2；2. 改分实时更新；3. 缺失维度显示未评估；
 * 4. 新用户无虚假默认成绩；5. 刷新后历史仍在；7. 评分卡 canvas 渲染；
 * 9. iPhone 视口可用；10/15. 无页面 JS 错误、无失效路由。
 */
import { chromium } from "playwright";

const arg = process.argv[2] || "http://localhost:4173/english-progress-lab/";
const base = arg.endsWith("/") ? arg : arg + "/";
const failures = [];
const check = (name, cond, detail = "") => {
  const ok = Boolean(cond);
  console.log(`${ok ? "✅" : "❌"} ${name}${ok ? "" : ` — ${detail}`}`);
  if (!ok) failures.push(name);
};

const browser = await chromium.launch({ channel: "chrome", headless: true });

// ---------- 桌面端：完整流程 ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  await page.goto(base, { waitUntil: "networkidle" });

  // 4. 新用户：引导 + 空状态，绝无虚假默认成绩
  const onboarding = await page.getByText("三步设置，马上开始").count();
  check("新用户显示引导", onboarding > 0);
  await page.getByText("跳过，直接开始练习").click();
  const emptyVisible = await page.getByText("还没有测评记录").count();
  check("新用户空状态（无虚假成绩）", emptyVisible > 0);
  const noFake = await page.getByText("71.2").count();
  check("空状态下不出现演示分数", noFake === 0);

  // Mode A：载入演示数据
  await page.getByText("先看演示数据").click();
  await page.waitForTimeout(400);
  const demoBadge = await page.getByText("演示数据").count();
  check("演示数据全程标注", demoBadge > 0);
  // Dashboard 显示"最新"演示记录（中期 73.2）；基线 71.2 在报告列表中验证
  const scoreLatest = await page.locator("text=73.2").first().count();
  check("演示中期评分程序计算为 73.2", scoreLatest > 0);
  const ielts = await page.getByText("5.5–6.0").count();
  check("IELTS 预估显示 5.5–6.0", ielts > 0);
  const provisional = await page.getByText("Provisional assessment", { exact: false }).count() + (await page.getByText("非官方预估评分").count());
  check("Provisional 标注存在", provisional > 0);
  const banner = await page.getByText("演示模式").count();
  check("演示模式全局横幅可见", banner > 0);
  const evidence = await page.getByText("已评 3/4 项").count();
  check("IELTS 证据状态显示已评 3/4 项", evidence > 0);

  // 五维评分行在 Dashboard 上渲染
  const dimRows = await page.locator("li:has(.scorebar)").count();
  check("五维评分行渲染", dimRows >= 5, `got ${dimRows}`);

  // 语言切换（Dashboard 标题随语言变化）
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.waitForTimeout(200);
  const enTitle = await page.getByText("Daily English Practice Evaluation").count();
  check("中英切换生效", enTitle > 0);
  await page.getByRole("button", { name: "中", exact: true }).click();

  // 1. 基线演示记录 71.2（PRD 示例数据）——报告列表可见
  await page.goto(base + "#/reports", { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const score71 = await page.locator("text=71.2").first().count();
  check("1. 演示基线评分程序计算为 71.2", score71 > 0);


  // 2. 手动录入 → 实时计算
  await page.goto(base + "#/assessment", { waitUntil: "networkidle" });
  await page.getByLabel("流利度与连贯性").fill("80");
  await page.waitForTimeout(200);
  const live = await page.locator("text=80.0").first().count();
  check("2. 改分实时更新综合分（单维 80 → 80.0）", live > 0);
  // 3. 缺失维度未评估：IELTS 发音保持未评估
  const notAssessed = await page.getByText("未评估").count();
  check("3. 缺失项显示未评估", notAssessed > 0);
  await page.getByRole("button", { name: "保存到本地历史" }).click();
  await page.waitForTimeout(300);

  // 5. 刷新后历史仍在
  await page.reload({ waitUntil: "networkidle" });
  await page.goto(base + "#/reports", { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const reportCards = await page.locator("a[href*='/reports/']").count();
  check("5. 刷新后历史仍在（2 demo + 1 manual）", reportCards === 3, `got ${reportCards}`);

  // 详情页导出按钮齐全
  await page.locator("a[href*='/reports/']").first().click();
  await page.waitForTimeout(300);
  for (const label of ["复制报告", "打印 / 存为 PDF", "导出 Word (.doc)", "导出 PNG 评分卡"]) {
    check(`导出入口：${label}`, (await page.getByText(label).count()) > 0);
  }

  // 7. 评分卡 canvas 渲染（1440×1920）
  await page.goto(base + "#/card", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const canvasBox = await page.locator("canvas").first().boundingBox();
  check("7. 评分卡 canvas 渲染", canvasBox && canvasBox.width > 100);
  const qr = await page.getByText("二维码", { exact: false }).count();
  check("二维码说明存在", qr > 0);

  // Progress 页图表（recharts svg）
  await page.goto(base + "#/progress", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const svgCount = await page.locator("svg.recharts-surface").count();
  check("Progress 图表渲染", svgCount >= 1, `got ${svgCount}`);

  // Listening（模块 1+2）：素材流 + 听写台 + 数字训练
  await page.goto(base + "#/listening", { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const feeds = await page.getByText("每日素材（自动更新）").count();
  check("每日素材面板渲染", feeds > 0);
  const dict = await page.getByText("逐句精听听写台").count();
  check("听写工作台渲染", dict > 0);
  const numStart = await page.getByText("开始一组训练（10 题）").count();
  check("数字辨音训练入口", numStart > 0);
  const placementLink = await page.getByText("3 分钟定位测试").count();
  check("定位测试入口", placementLink > 0);
  const noV11 = await page.getByText("V1.1", { exact: false }).count();
  check("全站无 V1.1 占位标签残留（Listening 页）", noV11 === 0);

  // Placement 页：三模块 + 红线声明
  await page.goto(base + "#/placement", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const placement = await page.getByText("3 分钟水平定位测试").count();
  check("定位测试页渲染", placement > 0);
  const vocabModule = await page.getByText("模块 A · 词汇量估算").count();
  check("模块 A 渲染", vocabModule > 0);
  const disclaimer = await page.getByText("不是标准化雅思测评", { exact: false }).count();
  check("非标准化测评红线声明", disclaimer > 0);

  // Speaking 练习台（模块 3）：真实工具，不再是 V1.1 占位
  await page.goto(base + "#/speaking", { waitUntil: "networkidle" });
  const studio = await page.getByText("口语练习台").count();
  check("Speaking 练习台上线", studio > 0);
  const modeChips = await page.getByText("雅思 Part 2").count();
  check("五大场景题库可见", modeChips > 0);
  const startBtn = await page.getByText("开始准备计时").count() + await page.getByText("开始作答").count();
  check("计时/录音入口存在", startBtn > 0);
  const bridgeEntry = await page.getByText("听写工作台").count();
  check("姊妹站听写台入口存在", bridgeEntry > 0);

  // Playbook：直达处方
  await page.goto(base + "#/playbook", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const pb = await page.getByText("精听四步法").count();
  check("Playbook 渲染（精听四步法）", pb > 0);
  const tiers = await page.getByText("三档画像与毕业标准").count();
  check("Playbook 三档画像", tiers > 0);

  // 延迟回忆卡（演示基线 6 天前，语法纠错已到期）+ 执行摘要 + 编辑入口
  await page.goto(base + "#/", { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const recall = await page.getByText("今日延迟回忆激活").count();
  check("延迟回忆激活卡（演示数据已到期）", recall > 0);
  await page.goto(base + "#/reports", { waitUntil: "networkidle" });
  await page.locator("a[href*='/reports/']").first().click();
  await page.waitForTimeout(300);
  const exec = await page.getByText("执行摘要").count();
  check("报告执行摘要渲染", exec > 0);
  const editBtn = await page.getByText("编辑", { exact: true }).count();
  check("报告编辑入口", editBtn > 0);
  await page.goto(base + "#/card", { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const trackerToggle = await page.getByText("展示 14 天打卡进度格").count();
  check("分享卡 14 天微缩条开关", trackerToggle > 0);

  // P0-1 演示隔离：退出演示 → 回到真实空状态，真实数据未被污染
  await page.goto(base + "#/", { waitUntil: "networkidle" });
  await page.getByText("退出演示").first().click();
  await page.waitForTimeout(800);
  await page.waitForTimeout(200);
  const emptyAfterExit = await page.getByText("还没有测评记录").count();
  check("P0-1 退出演示回到真实空状态", emptyAfterExit > 0);
  const bannerGone = await page.getByText("演示模式").count();
  check("P0-1 退出后演示横幅消失", bannerGone === 0);
  const noFakeAfterExit = await page.getByText("73.2").count();
  check("P0-1 退出后无演示分数残留", noFakeAfterExit === 0);

  check("15. 无页面 JS 错误（桌面）", pageErrors.length === 0, pageErrors.join("; "));
  await ctx.close();
}

// ---------- 9. iPhone 视口 ----------
{
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(base, { waitUntil: "networkidle" });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  check("9. iPhone 视口无横向溢出", overflow <= 1, `overflow=${overflow}px`);
  const bottomNav = await page.locator("nav[aria-label='Primary']").count();
  check("移动端底部导航存在", bottomNav === 1);
  await page.getByText("跳过，直接开始练习").click();
  await page.waitForTimeout(300);
  const overflow2 = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  check("9. Dashboard 空状态无横向溢出", overflow2 <= 1, `overflow=${overflow2}px`);
  check("15. 无页面 JS 错误（移动端）", pageErrors.length === 0, pageErrors.join("; "));
  await ctx.close();
}

await browser.close();

if (failures.length > 0) {
  console.error(`\n${failures.length} 项失败`);
  process.exit(1);
} else {
  console.log("\n全部通过 ✓");
}
