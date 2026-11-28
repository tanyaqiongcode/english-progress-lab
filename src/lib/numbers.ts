/**
 * 数字辨音专项训练（PRD 第 8 节）：浏览器 TTS 播报易混数字，
 * 前端精确判分。独立模式限播 1 遍，重播即降级为辅助听力（Assisted）。
 *
 * 判分：答案按「归一化字符串 ∈ 可接受集合 ∨ 数字序列一致」判定——
 * 用户可输数字（"17"）或英文词（"seventeen"），两种形式都预置。
 * 会话结果写入 epl.v1.numbers（本站自有键，独立/辅助分开计）。
 */

import type { StorageLike } from "./storage";

export type NumberCategory = "teen_ty" | "percent" | "points" | "date" | "price" | "duration" | "big";

export interface NumberDrill {
  id: string;
  category: NumberCategory;
  /** 交给 TTS 朗读的英文文本 */
  speak: string;
  /** 标准答案展示 */
  display: string;
  /** 可接受答案（调用方先 normalizeAnswer 再比对） */
  accept: string[];
}

const TEEN: Record<number, string> = {
  13: "thirteen", 14: "fourteen", 15: "fifteen", 16: "sixteen",
  17: "seventeen", 18: "eighteen", 19: "nineteen",
};
const TENS: Record<number, string> = {
  30: "thirty", 40: "forty", 50: "fifty", 60: "sixty", 70: "seventy", 80: "eighty", 90: "ninety",
};
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve"];
const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

export function normalizeAnswer(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function digitsOf(s: string): string {
  return (s.match(/\d/g) ?? []).join("");
}

export function isNumberDrillCorrect(input: string, drill: NumberDrill): boolean {
  const norm = normalizeAnswer(input);
  if (!norm) return false;
  if (drill.accept.includes(norm)) return true;
  // 数字序列兜底：input 与 display 的数字串完全一致也算对（用户敲数字形式）
  const dd = digitsOf(drill.display);
  if (dd.length > 0 && digitsOf(input) === dd) return true;
  return false;
}

function wordsOf(n: number): string {
  if (n in TEEN) return TEEN[n];
  if (n in TENS) return TENS[n];
  if (n < 13) return ONES[n];
  return String(n);
}

/** 确定性生成器：seed 由调用方传入（会话内递增），保证同一批可复现 */
export function generateDrill(category: NumberCategory, seed: number): NumberDrill {
  const rng = (lo: number, hi: number) => {
    const x = Math.abs(Math.sin(seed * 9301 + category.length * 49297) * 10000);
    return lo + Math.floor((x - Math.floor(x)) * (hi - lo + 1));
  };
  const id = `${category}-${seed}`;
  if (category === "teen_ty") {
    // -teen / -ty 易混对：从 13–19 与整十数里随机抽
    const values = [13, 14, 15, 16, 17, 18, 19, 30, 40, 50, 60, 70, 80, 90];
    const value = values[rng(0, values.length - 1)];
    const word = wordsOf(value);
    return { id, category, speak: `The number is ${word}.`, display: String(value), accept: [normalizeAnswer(word), String(value)] };
  }
  if (category === "percent") {
    const whole = rng(21, 97);
    const withPoint = rng(0, 1) === 0;
    const point = [5][rng(0, 0)];
    const display = withPoint ? `${whole}.${point}%` : `${whole}%`;
    const words = withPoint ? `${wordsOf(whole)} point ${ONES[point]} percent` : `${wordsOf(whole)} percent`;
    return {
      id, category, speak: words, display,
      accept: [normalizeAnswer(display), normalizeAnswer(words), normalizeAnswer(`${display.replace("%", " percent")}`)],
    };
  }
  if (category === "points") {
    // 百分比 vs 百分点（percentage points）：PRD 第 8 节要求的最易混对
    const base = rng(10, 60);
    const shift = rng(2, 8);
    const up = rng(0, 1) === 0;
    const display = up ? `+${shift} percentage points` : `-${shift} percentage points`;
    const spoken = `support ${up ? "rose" : "fell"} from ${base} percent to ${base + (up ? shift : -shift)} percent — a change of ${shift} percentage ${shift === 1 ? "point" : "points"}`;
    return {
      id, category, speak: spoken, display,
      accept: [normalizeAnswer(display), normalizeAnswer(`${shift} percentage points`), normalizeAnswer(`${shift} points`)],
    };
  }
  if (category === "date") {
    const month = rng(0, 11);
    const day = rng(1, 28);
    const year = rng(2019, 2027);
    const display = `${day} ${MONTHS[month]} ${year}`;
    const mm = String(month + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return {
      id, category,
      speak: `The report was published on ${MONTHS[month]} the ${day}, ${year}.`,
      display,
      accept: [
        normalizeAnswer(display), normalizeAnswer(`${MONTHS[month]} ${day} ${year}`),
        normalizeAnswer(`${MONTHS[month]} the ${day} ${year}`), normalizeAnswer(`${year}-${mm}-${dd}`),
        normalizeAnswer(`${dd}/${mm}/${year}`), normalizeAnswer(`${day}/${month + 1}/${year}`),
        normalizeAnswer(`the ${day} of ${MONTHS[month]} ${year}`), normalizeAnswer(`${MONTHS[month]} ${day}`),
      ],
    };
  }
  if (category === "price") {
    const dollars = rng(3, 98);
    const cents = [50, 25, 75, 5, 99][rng(0, 4)];
    const display = `$${dollars}.${String(cents).padStart(2, "0")}`;
    const centsWord = { 5: "five", 25: "twenty-five", 50: "fifty", 75: "seventy-five", 99: "ninety-nine" }[cents] ?? String(cents);
    const words = `${wordsOf(dollars)} dollars and ${centsWord} cents`;
    return {
      id, category, speak: `That comes to ${words}.`, display,
      accept: [normalizeAnswer(display), normalizeAnswer(`${dollars}.${cents}`), normalizeAnswer(words),
        normalizeAnswer(`${dollars} dollars ${cents}`), normalizeAnswer(`${dollars} point ${cents}`)],
    };
  }
  if (category === "duration") {
    const hours = rng(1, 3);
    const minutes = [15, 30, 45, 50][rng(0, 3)];
    const display = `${hours} h ${minutes} min`;
    const minutesWord = { 15: "fifteen", 30: "thirty", 45: "forty-five", 50: "fifty" }[minutes] ?? String(minutes);
    const words = `${wordsOf(hours)} hour${hours > 1 ? "s" : ""} and ${minutesWord} minutes`;
    return {
      id, category, speak: `The flight took ${words}.`, display,
      accept: [normalizeAnswer(`${hours} ${minutes}`), normalizeAnswer(display), normalizeAnswer(words),
        normalizeAnswer(`${hours}h${minutes}min`), normalizeAnswer(`${hours}h${minutes}`)],
    };
  }
  // big
  const millions = rng(1, 9);
  const thousands = [50, 250, 300, 500, 750][rng(0, 4)];
  const value = millions * 1_000_000 + thousands * 1000;
  const display = value.toLocaleString("en-US");
  const thousandsWord = thousands === 50 ? "fifty" : thousands === 250 ? "two hundred and fifty" : thousands === 300 ? "three hundred" : thousands === 500 ? "five hundred" : "seven hundred and fifty";
  const words = `${wordsOf(millions)} million ${thousandsWord} thousand`;
  return {
    id, category, speak: `The city recorded ${words} visitors last year.`, display,
    accept: [normalizeAnswer(String(value)), normalizeAnswer(display), normalizeAnswer(`${millions} million ${thousands} thousand`)],
  };
}

export interface NumberSessionResult {
  dateKey: string;
  correct: number;
  total: number;
  assisted: boolean;
}

const NUMBERS_KEY = "epl.v1.numbers";

export function readNumberHistory(storage: StorageLike): Record<string, { ind: { c: number; t: number }; asst: { c: number; t: number } }> {
  try {
    const raw = storage.getItem(NUMBERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as typeof parsed & Record<string, never>) : {};
  } catch {
    return {};
  }
}

export function saveNumberSession(storage: StorageLike, result: NumberSessionResult, today = new Date()): void {
  const k = result.dateKey || (() => {
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    return `${today.getFullYear()}-${mm}-${dd}`;
  })();
  const history = readNumberHistory(storage);
  const prev = history[k] ?? { ind: { c: 0, t: 0 }, asst: { c: 0, t: 0 } };
  const bucket = result.assisted ? "asst" : "ind";
  history[k] = {
    ind: prev.ind,
    asst: prev.asst,
    [bucket]: { c: prev[bucket].c + result.correct, t: prev[bucket].t + result.total },
  };
  try {
    storage.setItem(NUMBERS_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}
