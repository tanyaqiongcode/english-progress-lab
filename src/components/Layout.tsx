/**
 * 全局布局：顶栏（品牌 + 语言切换 + 全部页面菜单）+ 移动端底部导航（5 项）。
 * 移动端优先；iPhone 小屏安全区适配（env(safe-area-inset-bottom)）。
 */

import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useLang } from "../lib/i18n";
import { useStore } from "../store";

const NAV = [
  { to: "/", key: "navDashboard", icon: "◎", bottom: true },
  { to: "/speaking", key: "navSpeaking", icon: "🗣", bottom: true },
  { to: "/assessment", key: "navAssessment", icon: "✎", bottom: true },
  { to: "/progress", key: "navProgress", icon: "↗", bottom: true },
  { to: "/reports", key: "navReports", icon: "▤", bottom: true },
  { to: "/settings", key: "navSettings", icon: "⚙", bottom: false },
  { to: "/listening", key: "navListening", icon: "🎧", bottom: false },
];

export function Layout({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useLang();
  const { demoActive, clearDemoData } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-page/95 backdrop-blur no-print">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-white text-sm font-bold" aria-hidden>
              EP
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-semibold text-ink">English Progress Lab</span>
              <span className="text-[11px] text-ink2">{t("appName")}</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <nav className="hidden items-center gap-1 lg:flex" aria-label={t("navDashboard")}>
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  className={({ isActive }) =>
                    `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${
                      isActive ? "bg-accent/10 font-medium text-accent" : "text-ink2 hover:text-ink"
                    }`
                  }
                >
                  {t(n.key)}
                </NavLink>
              ))}
            </nav>
            <div className="flex items-center rounded-lg border border-line bg-card text-xs" role="group" aria-label="Language">
              <button
                type="button"
                aria-pressed={lang === "zh"}
                onClick={() => setLang("zh")}
                className={`rounded-l-lg px-2.5 py-1.5 font-medium ${lang === "zh" ? "bg-accent text-white" : "text-ink2"}`}
              >
                中
              </button>
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => setLang("en")}
                className={`rounded-r-lg px-2.5 py-1.5 font-medium ${lang === "en" ? "bg-accent text-white" : "text-ink2"}`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-card text-ink2 lg:hidden"
              aria-label="Menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              ☰
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav className="border-t border-line bg-card px-4 py-2 lg:hidden" aria-label="Menu">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setMenuOpen(false)}
                className={`block rounded-lg px-3 py-2.5 text-sm ${
                  location.pathname === n.to ? "bg-accent/10 font-medium text-accent" : "text-ink"
                }`}
              >
                <span aria-hidden className="mr-2">{n.icon}</span>
                {t(n.key)}
                {(n.to === "/speaking" || n.to === "/listening") && (
                  <span className="ml-2 text-xs text-ink2">V1.1</span>
                )}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      {demoActive ? (
        <div className="border-b border-warn/30 bg-warn/5 no-print">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-1.5 text-xs text-warn">
            <span className="leading-relaxed">※ {t("demoBannerText")}</span>
            <button
              type="button"
              onClick={clearDemoData}
              className="shrink-0 rounded-full border border-warn/40 px-2.5 py-0.5 font-medium hover:bg-warn/10"
            >
              {t("demoExit")}
            </button>
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-5 md:pb-10">{children}</main>

      {/* 移动端底部导航（5 项核心入口） */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur md:hidden no-print"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Primary"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5">
          {NAV.filter((n) => n.bottom).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-[11px] ${
                  isActive ? "font-medium text-accent" : "text-ink2"
                }`
              }
            >
              <span aria-hidden className="text-base leading-none">{n.icon}</span>
              {t(n.key)}
            </NavLink>
          ))}
        </div>
      </nav>

      <footer className="hidden border-t border-line py-4 text-center text-xs text-ink2 md:block no-print">
        <span className="font-medium text-ink2">{t("appTagline")}</span>
        <span className="mx-2 text-line">·</span>
        {t("slogan")} · {t("disclaimerLocal")}
      </footer>
    </div>
  );
}
