import { useLayoutEffect } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useTheme } from "@/components/layout/useTheme";
import "@/components/layout/layout.css";
import { ROUTES } from "./routes";

const TITLES: Record<string, string> = {
  "/": "ChessWise · a free chess coach that runs in your browser",
  "/play": "Play the coach · ChessWise",
  "/puzzles": "Puzzles · ChessWise",
  "/openings": "Openings · ChessWise",
  "/review": "Game review · ChessWise",
  "/about": "About · ChessWise",
};

export function AppLayout() {
  const { theme, toggle } = useTheme();
  const { pathname } = useLocation();
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  // Layout effect so a page that sets its own, more specific title (in a normal effect) wins.
  useLayoutEffect(() => {
    document.title = TITLES[path] ?? "Square not found · ChessWise";
  }, [path]);

  return (
    <div className="cw-shell">
      <a className="cw-skip" href="#main">
        Skip to content
      </a>
      <SiteHeader items={ROUTES} theme={theme} onToggleTheme={toggle} />
      <main id="main" className="cw-main" tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}
