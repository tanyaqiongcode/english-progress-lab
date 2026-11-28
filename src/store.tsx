/**
 * 全局状态：records / settings / trial，全部持久化到 localStorage（local-first）。
 *
 * 演示隔离（2026-11-28 口径修订）：演示记录与演示时间线写入独立命名空间
 * （epl.v1.demo.*），退出演示整体清除；真实实验的 joined / startDate /
 * 记录 / 趋势从头到尾不被触碰。载入演示不再写入真实 trial。
 */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  loadRecords,
  saveRecords,
  loadSettings,
  saveSettings,
  loadTrial,
  saveTrial,
  loadDemoActive,
  saveDemoActive,
  loadDemoRecords,
  saveDemoRecords,
  loadDemoTrial,
  saveDemoTrial,
  clearDemoStorage,
  genId,
} from "./lib/storage";
import { demoRecords } from "./lib/demo";
import type { AssessmentRecord, Settings, TrialConfig } from "./lib/types";

interface AppStore {
  /** 有效记录：演示模式下是演示沙箱内容，否则是真实记录 */
  records: AssessmentRecord[];
  settings: Settings;
  /** 有效 trial：演示模式下是演示时间线，否则是真实实验配置 */
  trial: TrialConfig;
  demoActive: boolean;
  /** 真实记录条数（退出演示后可见；供 UI 判断真实实验是否已开始） */
  realRecordCount: number;
  addRecord: (r: Omit<AssessmentRecord, "id" | "createdAt">) => AssessmentRecord;
  replaceRecords: (records: AssessmentRecord[]) => void;
  mergeRecords: (records: AssessmentRecord[]) => void;
  deleteRecord: (id: string) => void;
  clearDemoData: () => void;
  loadDemoData: () => void;
  updateRecord: (id: string, patch: Partial<AssessmentRecord>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  updateTrial: (patch: Partial<TrialConfig>) => void;
}

const StoreContext = createContext<AppStore | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [demoActive, setDemoActive] = useState<boolean>(() => loadDemoActive());
  const [realRecords, setRealRecords] = useState<AssessmentRecord[]>(() => {
    const real = loadRecords();
    // 一次性迁移：V1.0 曾把演示记录混入真实记录列表（同数组 + isDemo 标记）。
    // 搬进演示命名空间（不自动激活演示）；真实列表从此只存真实记录。
    const demo = real.filter((r) => r.isDemo);
    if (demo.length > 0) {
      if (loadDemoRecords().length === 0) saveDemoRecords(demo);
      const cleaned = real.filter((r) => !r.isDemo);
      saveRecords(cleaned);
      return cleaned;
    }
    return real;
  });
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [realTrial, setRealTrial] = useState<TrialConfig>(() => loadTrial());
  const [demoRecordsState, setDemoRecordsState] = useState<AssessmentRecord[]>(() => loadDemoRecords());
  const [demoTrial, setDemoTrial] = useState<TrialConfig>(() => loadDemoTrial());

  useEffect(() => saveRecords(realRecords), [realRecords]);
  useEffect(() => saveTrial(realTrial), [realTrial]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveDemoRecords(demoRecordsState), [demoRecordsState]);
  useEffect(() => saveDemoTrial(demoTrial), [demoTrial]);
  useEffect(() => saveDemoActive(demoActive), [demoActive]);

  const store = useMemo<AppStore>(() => {
    const active = demoActive;
    return {
      records: active ? demoRecordsState : realRecords,
      settings,
      trial: active ? demoTrial : realTrial,
      demoActive: active,
      realRecordCount: realRecords.length,
      addRecord(r) {
        const full: AssessmentRecord = {
          ...r,
          // 沙箱内新增的记录永远标记 isDemo，防止沙箱内容被误当作真实成绩
          isDemo: active || r.isDemo,
          id: genId(),
          createdAt: new Date().toISOString(),
        };
        if (active) setDemoRecordsState((prev) => [full, ...prev]);
        else setRealRecords((prev) => [full, ...prev]);
        return full;
      },
      replaceRecords(rs) {
        if (active) setDemoRecordsState(rs);
        else setRealRecords(rs);
      },
      mergeRecords(rs) {
        const target = active ? setDemoRecordsState : setRealRecords;
        target((prev) => {
          const byId = new Map(prev.map((r) => [r.id, r]));
          for (const r of rs) byId.set(r.id, r);
          return [...byId.values()].sort((a, b) =>
            a.assessmentDate === b.assessmentDate
              ? b.createdAt.localeCompare(a.createdAt)
              : b.assessmentDate.localeCompare(a.assessmentDate)
          );
        });
      },
      deleteRecord(id) {
        if (active) setDemoRecordsState((prev) => prev.filter((r) => r.id !== id));
        else setRealRecords((prev) => prev.filter((r) => r.id !== id));
      },
      clearDemoData() {
        setDemoActive(false);
        clearDemoStorage();
      },
      loadDemoData() {
        // 只播种演示命名空间；真实 records / trial 一概不动
        setDemoRecordsState(demoRecords());
        setDemoTrial({ joined: true, startDate: demoStartDate(), dailyMinutes: 90 });
        setDemoActive(true);
      },
      updateRecord(id, patch) {
        const dispatch = active ? setDemoRecordsState : setRealRecords;
        dispatch((prev) =>
          prev.map((r) => (r.id === id ? { ...r, ...patch, id: r.id, createdAt: r.createdAt } : r))
        );
      },
      updateSettings(patch) {
        setSettings((prev) => ({ ...prev, ...patch }));
      },
      updateTrial(patch) {
        if (active) setDemoTrial((prev) => ({ ...prev, ...patch }));
        else setRealTrial((prev) => ({ ...prev, ...patch }));
      },
    };
  }, [demoActive, demoRecordsState, demoTrial, realRecords, realTrial, settings]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

/** 演示时间线的 Day 1 = 6 天前（与 demo.ts 的记录日期保持一致） */
function demoStartDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function useStore(): AppStore {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
