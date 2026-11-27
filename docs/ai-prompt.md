# AI 评估提示词与导入 Schema（Mode B）

## 工作流

```
1. 在「综合测评」页点"复制结构化评估提示词"
2. 打开 ChatGPT（或其他对话 AI），粘贴提示词
3. 附上你的原始回答（录音转录文本 / 听力答案 / 口语逐字稿）
4. AI 返回 JSON → 回到「综合测评」页 → 粘贴 → 解析并预览 → 确认导入
5. 分数进入本地历史，趋势/雷达/报告/评分卡全部自动生成
```

平台对导入 JSON 的处理：**总分由本平台重算**（忽略外部 overall）；越界分数拒绝并按未评估处理；IELTS 听力 Band 由本平台按公开对照表重算（只采信答对题数）。提示词全文可在应用内复制，中文版见 `src/lib/prompt.ts` 的 `AI_PROMPT_ZH`，英文版 `AI_PROMPT_EN`（内容一致）。

## 导入 Schema（snake_case，兼容 camelCase）

```jsonc
{
  "assessment_type": "baseline | midpoint | final | practice",
  "assistance_status": "independent | assisted | reading_aloud | immediate_repetition | delayed_recall",
  "assessment_date": "YYYY-MM-DD（可选，缺省为今天）",
  "training_day": 1,                    // 可选，1–14
  "practice_minutes": 90,               // 可选
  "dimension_scores": {
    "fluency": 72,                       // 0–100 或 null（未评估）
    "grammar": 70,
    "vocabulary": 72,
    "listening": 75,
    "reasoning": 65
  },
  "dimension_details": {                 // 可选，评分依据
    "fluency": { "evidence": "引用原文证据", "errors": "主要错误", "suggestion": "改进建议" },
    "grammar": { "evidence": "…", "errors": "…", "suggestion": "…" }
  },
  "ielts_speaking_estimate": {           // 0–9、0.5 步进；无音频时 pronunciation 必须为 null
    "fluency_and_coherence": 5.5,
    "lexical_resource": 5.5,
    "grammatical_range_and_accuracy": 6.0,
    "pronunciation": null
  },
  "ielts_listening": { "correct": 30 },  // 仅完整 40 题测试；省略 band 字段（平台查表）
  "strengths": ["…"],
  "weaknesses": ["…"],
  "grammar_corrections": ["yesterday I go → yesterday I went"],
  "vocabulary_recommendations": ["…"],
  "improvement_suggestions": ["…"],
  "next_session_plan": ["…"],
  "assessment_limitations": ["…"]
}
```

任何多余字段会被忽略；`dimension_scores` 全空或非法 JSON 会拒绝导入并给出明确错误。

## 校验规则（平台侧）

| 字段 | 规则 |
|---|---|
| dimension_scores.* | 0–100；null = 未评估；越界 → 拒绝该维度 + 警告，不置 0 |
| overall（如外部提供） | **忽略**，总分由平台重算 |
| ielts_speaking_* | 0–9；越界 → 未评估 + 警告 |
| ielts_listening.correct | 整数 0–40；band 由平台查表，不采纳外部值 |
| assistance_status | 枚举外的值 → 回落 independent |

## 提示词使用注意

- 提示词内嵌 15 条教练原则（先评独立回答、引用原文证据、区分事实/推断/观点、不因简单准确扣分、不因复杂词汇加分等），是评分可信度的核心，**建议原样使用**；
- 前后测（基线/中期/最终）请使用**同一模型、同一提示词版本**，保证可比性；
- 手动录入的评分在报告中会标注：*本记录为手动录入/导入的评估结果，非本平台独立验证的测评*。
