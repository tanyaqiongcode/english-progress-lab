/**
 * 全局状态：records / settings / trial，全部持久化到 localStorage（local-first）。
 */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  loadRecords,
  saveRecords,
  loadSettings,
  saveSettings,
  loadTrial,
  saveTrial,
  genId,
} from "./lib/storage";
import { demoRecords } from "./lib/demo";
import type { AssessmentRecord, Settings, TrialConfig } from "./lib/types";

interface AppStore {
  records: AssessmentRecord[];
  settings: Settings;
  trial: TrialConfig;
  addRecord: (r: Omit<AssessmentRecord, "id" | "createdAt">) => AssessmentRecord;
  replaceRecords: (records: AssessmentRecord[]) => void;
  mergeRecords: (records: AssessmentRecord[]) => void;
  deleteRecord: (id: string) => void;
  clearDemoData: () => void;
  loadDemoData: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  updateTrial: (patch: Partial<TrialConfig>) => void;
}

const StoreContext = createContext<AppStore | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState<AssessmentRecord[]>(() => loadRecords());
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [trial, setTrial] = useState<TrialConfig>(() => loadTrial());

  useEffect(() => saveRecords(records), [records]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveTrial(trial), [trial]);

  const store = useMemo<AppStore>(() => {
    return {
      records,
      settings,
      trial,
      addRecord(r) {
        const full: AssessmentRecord = {
          ...r,
          id: genId(),
          createdAt: new Date().toISOString(),
        };
        setRecords((prev) => [full, ...prev]);
        return full;
      },
      replaceRecords(rs) {
        setRecords(rs);
      },
      mergeRecords(rs) {
        setRecords((prev) => {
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
        setRecords((prev) => prev.filter((r) => r.id !== id));
      },
      clearDemoData() {
        setRecords((prev) => prev.filter((r) => !r.isDemo));
      },
      loadDemoData() {
        setRecords((prev) => {
          const keep = prev.filter((r) => !r.isDemo);
          return [...demoRecords(), ...keep];
        });
        // 演示模式配套：未加入实验时按演示时间线开启（基线 6 天前 = Day 1），
        // 让 14 格 Tracker 一起展示；用户已自行加入实验时不动其配置。
        if (!trial.joined) {
          const d = new Date();
          d.setDate(d.getDate() - 6);
          const mm = String(d.getMonth() + 1).padStart(2, "0");
          const dd = String(d.getDate()).padStart(2, "0");
          setTrial((prev) =>
            prev.joined
              ? prev
              : { ...prev, joined: true, startDate: `${d.getFullYear()}-${mm}-${dd}` }
          );
        }
      },
      updateSettings(patch) {
        setSettings((prev) => ({ ...prev, ...patch }));
      },
      updateTrial(patch) {
        setTrial((prev) => ({ ...prev, ...patch }));
      },
    };
  }, [records, settings, trial]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): AppStore {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
