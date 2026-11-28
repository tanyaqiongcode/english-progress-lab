# English Progress Lab · 英语进阶实验室

**Measure your progress. Speak with confidence.**

一个 local-first 的 AI 英语听说训练与能力评估 Web App。五维能力评分、IELTS 口语预估、14 天进阶实验、小红书分享评分卡——所有数据默认保存在你自己的浏览器里，无需注册。

> **V1.1（合并版）** 已上线：`https://tanyaqiongcode.github.io/english-progress-lab/`

---

## 它解决什么问题

能流利朗读参考答案 ≠ 能独立表达。本产品严格区分**独立表达 / 辅助表达 / 即时复述 / 看稿朗读 / 延迟回忆**五种学习行为，只有具备可核验证据（你的真实回答）的评估才会进入历史与趋势；证据不足时如实显示 **Not Assessed（未评估）**，绝不生成虚假评分。

## 三种运行模式

| 模式 | 状态 | 说明 |
|---|---|---|
| **A · Demo** | ✅ 可用 | 一键载入演示数据体验完整流程，全程标注 Demo Data，可在设置中一键清除 |
| **B · Local / Manual** | ✅ 可用 | 复制结构化评估提示词 → 粘贴给 ChatGPT → 导入返回的 JSON；或直接手动录入。无需 API Key，零模型成本 |
| **C · AI 后端** | ❌ 未启用 | V1.0 未部署后端。页面上明确显示"未启用"，不伪装（V1.1 计划） |

## 快速开始

```bash
npm install
npm run dev          # 本地开发 http://localhost:5173
npm test             # 单元测试（评分引擎/存储/14 天逻辑）
npm run build        # 产出 dist/（base = /english-progress-lab/）
npm run preview      # 预览生产构建
npm run smoke        # Playwright 冒烟测试（需先 build + preview）
```

部署目标为 GitHub Pages 项目站点（子路径 `/english-progress-lab/`）。本地想用根路径调试时：`BASE_PATH=/ npm run build`。

## 技术栈

- React 18 + TypeScript + Vite + Tailwind CSS
- Recharts（趋势 / 雷达 / 柱状图）
- qrcode（评分卡二维码，运行时指向真实部署地址）
- HashRouter（GitHub Pages 静态托管友好，刷新不 404）
- localStorage 持久化（local-first，无账号体系）
- Vitest（108 个单元测试）+ Playwright（45 项冒烟测试）

## 目录结构

```
src/
  lib/
    types.ts        # 领域类型：五维定义/评估记录/辅助状态/规则版本
    scoring.ts      # 评分引擎：加权计算/部分评估归一化/IELTS 展示/可比性守门
    storage.ts      # localStorage 持久化 + 导入导出 + 全量校验
    trial.ts        # 14 天实验：训练日/阶段/日程缩放（最大余数法）
    prompt.ts       # Mode B 结构化评估提示词（中/英，内嵌 15 条教练原则）
    report.ts       # 报告文本生成（复制 / Word）
    sharecard.ts    # 小红书评分卡 Canvas 渲染器（4 比例 × 2 主题 × 3 语言版）
    demo.ts         # 演示数据（加载即校验总分=71.2，防评分引擎被改坏）
    i18n.ts         # 中英全量文案
  pages/            # Dashboard / Assessment / Progress / Reports / ScoreCard / Settings / Onboarding / Speaking / Listening
  components/       # ScoreDisplay（还原截图的评分组件）/ Layout / 基础 UI
docs/
  scoring-rules.md  # 评分规则文档（分档锚点/权重/舍入/可比性）
  ai-prompt.md      # AI 评估提示词与导入 JSON Schema
  privacy.md        # 隐私说明
  sample-assessment.json  # 可直接导入的示例评估
scripts/smoke-test.mjs   # Playwright 冒烟测试
```

## 评分体系（两套，永不互转）

1. **自定义五维百分制**：流利连贯 25% / 语法 20% / 主动词汇 20% / 听力理解 20% / 独立思考复述 15%。综合分由程序动态计算（71.15 → 显示 71.2，含浮点修正的常规四舍五入）。缺项时按已完成权重归一化（权重 < 0.5 时退化为简单平均以防过度外推），明确标注 **Partial Assessment**。
2. **IELTS Speaking 预估**：官方四维等权、0–9、0.5 步进。仅有文字转录时**发音必须为 Not Assessed**，综合结果自动降级为保守区间（如 5.5–6.0）并标注 Provisional。与百分制之间没有任何换算函数——这是刻意的设计。

详见 [docs/scoring-rules.md](docs/scoring-rules.md)。

## 已实现（V1.0 → V1.1 合并版）

- ✅ 响应式首页（iPhone 视口验证无横向溢出），移动端底部导航 + 平板/桌面顶栏
- ✅ **演示/真实数据完全隔离**（演示走独立命名空间，退出即清除；真实实验日期/记录/趋势不被触碰）
- ✅ **统一可比口径**（完整↔完整、仅 independent、同规则版本；Dashboard/报告/进步页/分享卡共用）
- ✅ **口语练习台**：7 场景 25 题题库、准备/作答计时器、本地录音回听（iOS 兼容）、11 问自评、一键生成评估材料
- ✅ **听力训练页**：BBC/CNN 每日素材流（定时 Action 自动更新）+ 逐句精听听写台（变速 / A-B 循环 / 三档错因 / Assisted 标记，历史与雅思听口站互通）+ 数字辨音专项（7 类易混数字、独立限播、独立/辅助分开统计）
- ✅ **3 分钟定位测试**（词频 + TTS 盲听 + 口语自评，完成度强校验，按短板定档并可回填当前水平——仅训练分组参考，绝不生成基线分）
- ✅ **训练指南 Playbook**（精听四步法 / 影子跟读 / 复述 / 三档画像与毕业标准 / 分级素材），短板卡直达处方
- ✅ **延迟回忆激活队列**（语法纠错与词汇建议按 +1/+3/+7 天三阶到期，遮挡回忆 → 核对 → 激活）
- ✅ **报告编辑**（回填原记录原地更新，导入字段保留）+ 执行摘要 + 中文/EN/双语对照报告文本
- ✅ **分享卡 14 天打卡微缩条**（可选开关）+ 二维码旁中文引导
- ✅ IELTS 证据状态展示（已评 n/4 项 · 发音未评估说明）、非官方预估标注
- ✅ 五维评分界面（还原参考截图：大数字 / 细蓝条 / 权重 / 可展开评分依据）
- ✅ IELTS 口语预估展示（Provisional 标注 + 官方免责声明）
- ✅ 手动录入 + AI JSON 导入（越界分数拒绝并按未评估处理，总分一律程序重算）
- ✅ 自动加权计算（实时预览，演示数据 71.15→71.2 由引擎算出）
- ✅ 14 天训练进度（任意日起 Day 1、五阶段、15/30/45/60/90 分钟日程缩放）
- ✅ 本地历史（刷新/重启浏览器后仍在）+ 单条删除 + JSON 备份导出/导入 + 清除全部
- ✅ 评分趋势折线 / 五维雷达 / 每日时长 / 基线-中期-最终对比 / 独立 vs 辅助对比 / 高频语法错误
- ✅ 时间筛选（7/14/30/90/全部）；只有可比条件的记录才计算变化幅度
- ✅ 复制 AI 评估提示词（中/英）
- ✅ 小红书评分卡：3:4 1440×1920 默认，4:5 / 1:1 / 16:9，白底/深色，中/英/双语，真实二维码
- ✅ 真实导出：复制报告 / 打印存 PDF / Word (.doc) / PNG 评分卡（全部可打开）
- ✅ 中英文切换（全量 UI 文案）
- ✅ 新用户引导（三步可跳过）、空状态引导基线测试、演示数据永不混入真实记录
- ✅ 新用户无虚假成绩；演示模式全局横幅 + 一键退出

## 未实现（roadmap）

- ❌ 发音客观分析（音频特征评分；当前发音维度诚实显示 Not Assessed）
- ❌ Mode C AI 后端（OpenAI-compatible 代理、限流、成本控制）
- ❌ 交互式口语问答（考官式实时追问）/ 听力全真模拟播放器
- ❌ 多设备同步 / 雅思全真模拟 / 自适应出题
- ❌ 主动词汇掌握追踪（延迟回忆队列之上的长期词汇状态机）

## 测试

- `npm test`：**108 个单元测试全部通过**（加权/归一化/浮点修正/范围校验/可比性守门/日程缩放/导入校验/备份一致性/演示隔离/检查点口径/延迟回忆/定位校验）
- `npm run smoke`：**45 项冒烟测试全部通过**（PRD 第 19 节验收清单 + 演示隔离 + 口语练习台 + 听力三模块 + 定位测试 + Playbook + 延迟回忆 + 执行摘要 + 移动端视口）
- 演示数据模块加载时自校验总分必须等于 71.2，防止评分引擎回归

## 隐私

local-first：训练历史只保存在本机浏览器。无账号、无追踪、无上传。清理浏览器缓存会丢失本地历史，请定期在设置页导出 JSON 备份。详见 [docs/privacy.md](docs/privacy.md)。

## License

MIT
