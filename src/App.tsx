import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import { StoreProvider, useStore } from "./store";
import { LangContext, translate } from "./lib/i18n";
import type { UiLanguage } from "./lib/types";
import { Layout } from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Assessment from "./pages/Assessment";
const Progress = lazy(() => import("./pages/Progress"));
import Reports from "./pages/Reports";
import SettingsPage from "./pages/Settings";
import Speaking from "./pages/Speaking";
import Listening from "./pages/Listening";
import Placement from "./pages/Placement";
import Playbook from "./pages/Playbook";
const ScoreCard = lazy(() => import("./pages/ScoreCard"));
import Onboarding from "./pages/Onboarding";

function Shell() {
  const { settings, updateSettings, records } = useStore();
  const [showOnboarding, setShowOnboarding] = useState(!settings.onboarded);

  // 首次访问且无任何记录时显示引导；老用户直接进入应用
  useEffect(() => {
    if (settings.onboarded) setShowOnboarding(false);
  }, [settings.onboarded]);

  const langCtx = {
    lang: settings.language,
    setLang: (l: UiLanguage) => updateSettings({ language: l }),
    t: (key: string, vars?: Record<string, string | number>) =>
      translate(key, settings.language, vars),
  };

  return (
    <LangContext.Provider value={langCtx}>
      <Layout>
        {showOnboarding && records.length === 0 ? (
          <Onboarding onDone={() => setShowOnboarding(false)} />
        ) : (
          <Suspense fallback={<div className="p-10 text-center text-sm text-ink2">…</div>}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/assessment" element={<Assessment />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/:id" element={<Reports />} />
            <Route path="/card" element={<ScoreCard />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/speaking" element={<Speaking />} />
            <Route path="/listening" element={<Listening />} />
            <Route path="/placement" element={<Placement />} />
            <Route path="/playbook" element={<Playbook />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        )}
      </Layout>
    </LangContext.Provider>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </StoreProvider>
  );
}
