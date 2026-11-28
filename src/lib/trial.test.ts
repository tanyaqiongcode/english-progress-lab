import { describe, it, expect } from "vitest";
import {
  currentTrainingDay,
  scaledSchedule,
  phaseOf,
  trialCompletion,
  trainingDayOnDate,
  parseLocalDate,
  trialDayStatuses,
} from "./trial";

const trial = (startDate: string | null, joined = true, dailyMinutes: 15 | 30 | 45 | 60 | 90 = 90) => ({
  startDate,
  joined,
  dailyMinutes,
});

describe("currentTrainingDay（任意日期可作为 Day 1）", () => {
  it("开始当天 = Day 1", () => {
    const t = trial("2026-11-28");
    expect(currentTrainingDay(t, new Date(2026, 10, 28))).toBe(1);
  });
  it("13 天后 = Day 14，之后封顶", () => {
    const t = trial("2026-11-28");
    expect(currentTrainingDay(t, new Date(2026, 11, 11))).toBe(14);
    expect(currentTrainingDay(t, new Date(2026, 11, 20))).toBe(14);
  });
  it("未加入 / 未设置开始日 → null", () => {
    expect(currentTrainingDay(trial(null))).toBeNull();
    expect(currentTrainingDay(trial("2026-11-28", false))).toBeNull();
  });
  it("跨月计算正确", () => {
    const t = trial("2026-11-20");
    expect(currentTrainingDay(t, new Date(2026, 11, 2))).toBe(13);
  });
});

describe("trainingDayOnDate", () => {
  it("按记录日期定位训练日", () => {
    const t = trial("2026-11-27");
    expect(trainingDayOnDate(t, "2026-11-27")).toBe(1);
    expect(trainingDayOnDate(t, "2026-12-03")).toBe(7);
    expect(trainingDayOnDate(t, "2026-11-20")).toBeNull(); // 开始之前
  });
});

describe("phaseOf（14 天阶段划分）", () => {
  it("Day 1 基线 / 2–6 定向 / 7 中期 / 8–13 自适应 / 14 最终", () => {
    expect(phaseOf(1).phase).toBe("baseline");
    expect(phaseOf(3).phase).toBe("targeted");
    expect(phaseOf(7).phase).toBe("midpoint");
    expect(phaseOf(10).phase).toBe("adaptive");
    expect(phaseOf(14).phase).toBe("final");
  });
});

describe("scaledSchedule（日程按时长缩放，总和精确等于目标）", () => {
  it("90 分钟 = 原始安排 20/15/20/25/10", () => {
    const s = scaledSchedule(90);
    expect(s.map((m) => m.minutes)).toEqual([20, 15, 20, 25, 10]);
    expect(s.reduce((a, b) => a + b.minutes, 0)).toBe(90);
  });
  it("15/30/45/60 分钟版本总和精确且比例合理", () => {
    for (const total of [15, 30, 45, 60] as const) {
      const s = scaledSchedule(total);
      const sum = s.reduce((a, b) => a + b.minutes, 0);
      expect(sum).toBe(total);
      // 听力与跟读一直是最大模块（25/90 比例最高）
      expect(s[3].minutes).toBeGreaterThanOrEqual(s[0].minutes);
    }
    // 30/90 缩放 + 最大余数法：floors [6,5,6,8,3] 余 2 → 流利度+1、学术+1
    expect(scaledSchedule(30).map((m) => m.minutes)).toEqual([7, 5, 7, 8, 3]);
  });
  it("每模块至少 1 分钟（总时长足够时）", () => {
    const s = scaledSchedule(45);
    expect(s.every((m) => m.minutes >= 1)).toBe(true);
  });
});

describe("trialCompletion", () => {
  it("按去重训练日计数，且不超过计划天数", () => {
    const t = trial("2026-11-27");
    const today = new Date(2026, 11, 1); // Day 5
    const dates = ["2026-11-27", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-01-01"];
    const r = trialCompletion(dates, t, today);
    expect(r.daysDone).toBe(5); // 5 个不同有效日 + 1 个实验前日期被剔除
    expect(r.daysPlanned).toBe(5);
  });
  it("未加入实验 → 0/0", () => {
    expect(trialCompletion(["2026-11-27"], trial(null))).toEqual({ daysDone: 0, daysPlanned: 0 });
  });
});

describe("parseLocalDate", () => {
  it("YYYY-MM-DD 解析为本地时区", () => {
    const d = parseLocalDate("2026-11-28");
    expect(d?.getFullYear()).toBe(2026);
    expect(d?.getMonth()).toBe(10);
    expect(d?.getDate()).toBe(28);
  });
  it("非法输入", () => {
    expect(parseLocalDate("2026/11/28")).toBeNull();
    expect(parseLocalDate("")).toBeNull();
  });
});

describe("trialDayStatuses（14 格 Day Tracker）", () => {
  const t = trial("2026-11-27");
  const today = new Date(2026, 11, 1); // Day 5

  it("有记录 → done；今天 → today；已过无记录 → missed；未到 → upcoming", () => {
    const statuses = trialDayStatuses(
      t,
      [
        { assessmentDate: "2026-11-27", overall: 71.2 },
        { assessmentDate: "2026-11-28", overall: null },
      ],
      today
    );
    expect(statuses).toHaveLength(14);
    expect(statuses[0]).toMatchObject({ day: 1, state: "done", overall: 71.2, isCheckpoint: true });
    expect(statuses[1]).toMatchObject({ day: 2, state: "done", overall: null, isCheckpoint: false });
    expect(statuses[2]).toMatchObject({ day: 3, state: "missed" });
    expect(statuses[4]).toMatchObject({ day: 5, state: "today" });
    expect(statuses[5]).toMatchObject({ day: 6, state: "upcoming" });
    expect(statuses[13]).toMatchObject({ day: 14, isCheckpoint: true });
  });

  it("同一训练日多条记录取日期最新的 overall", () => {
    const statuses = trialDayStatuses(
      t,
      [
        { assessmentDate: "2026-11-27", overall: 71.2 },
        { assessmentDate: "2026-11-27", overall: 73.5 },
      ],
      today
    );
    expect(statuses[0].overall).toBe(73.5);
  });

  it("Day 1 / 7 / 14 为测评日标记", () => {
    const statuses = trialDayStatuses(t, [], today);
    expect(statuses.filter((s) => s.isCheckpoint).map((s) => s.day)).toEqual([1, 7, 14]);
  });

  it("未加入实验 → 空数组", () => {
    expect(trialDayStatuses({ startDate: null, dailyMinutes: 90, joined: false }, [], today)).toEqual([]);
  });

  it("实验结束后全部日期均过，14 天封顶", () => {
    const statuses = trialDayStatuses(t, [{ assessmentDate: "2026-12-10", overall: 75 }], new Date(2026, 11, 20));
    expect(statuses[13]).toMatchObject({ day: 14, state: "done", overall: 75 });
    expect(statuses[6]).toMatchObject({ day: 7, state: "missed" });
  });
});

describe("trainingDayOnDate（D15+ 不再归入 D14）", () => {
  it("D14 边界保持，D15+ → null", () => {
    const t = trial("2026-11-27");
    expect(trainingDayOnDate(t, "2026-12-10")).toBe(14);
    expect(trainingDayOnDate(t, "2026-12-11")).toBeNull();
    expect(trainingDayOnDate(t, "2026-12-20")).toBeNull();
  });
});


describe("trialDayStatuses 检查点口径（按测评类型取值）", () => {
  const t = trial("2026-11-27");
  const today = new Date(2026, 11, 1); // Day 5

  it("D7 只有普通练习 → 当日 done 但检查点待完成", () => {
    const statuses = trialDayStatuses(t, [
      { assessmentDate: "2026-11-27", overall: 71.2, assessmentType: "baseline" },
      { assessmentDate: "2026-12-03", overall: 72.8, assessmentType: "practice" },
    ], today);
    expect(statuses[6]).toMatchObject({ day: 7, state: "done", overall: 72.8, checkpointScore: null });
  });

  it("D7 同时有练习和中测 → 检查点取中测成绩", () => {
    const statuses = trialDayStatuses(t, [
      { assessmentDate: "2026-11-27", overall: 71.2, assessmentType: "baseline" },
      { assessmentDate: "2026-12-03", overall: 72.8, assessmentType: "practice" },
      { assessmentDate: "2026-12-03", overall: 73.2, assessmentType: "midpoint" },
    ], today);
    // 网格 overall 取当日末条记录；检查点只认中测
    expect(statuses[6].checkpointScore).toBe(73.2);
  });

  it("D15+ 记录不影响任何检查点（不再被归入 D14）", () => {
    const statuses = trialDayStatuses(t, [
      { assessmentDate: "2026-12-03", overall: 73.2, assessmentType: "midpoint" },
      { assessmentDate: "2026-12-11", overall: 80.0, assessmentType: "final" },
      { assessmentDate: "2026-12-12", overall: 90.0, assessmentType: "practice" },
    ], today);
    expect(statuses[13]).toMatchObject({ day: 14, state: "upcoming", checkpointScore: null });
    expect(trainingDayOnDate(t, "2026-12-12")).toBeNull();
  });
});
