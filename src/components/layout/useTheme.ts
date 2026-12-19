import { useCallback, useEffect, useState } from "react";
import { save } from "@/lib/storage";

export type Theme = "light" | "dark";

function currentTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/**
 * Light/dark theme. The initial value is applied before paint by the inline script in
 * index.html; this hook keeps <html data-theme> and localStorage ("chesswise:theme") in sync.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute("content", theme === "dark" ? "#0f1823" : "#2c3e50");
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next: Theme = t === "dark" ? "light" : "dark";
      save("theme", next);
      return next;
    });
  }, []);

  return { theme, toggle } as const;
}
