import { useCallback, useEffect, useState } from "react";

// index.html reads the shared key and migrates "f1s-theme" before first paint. See docs/theme.md.
// Write the key only on a user toggle to preserve a sibling app's "auto" preference on load.
export const THEME_STORAGE_KEY = "f1stories-theme";

export function normalizeThemeMode(value) {
  if (value === "dark") return true;
  if (value === "light") return false;
  return null;
}

export default function useThemePreference() {
  // Read the theme set by theme-init.js before first paint.
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.theme === "dark");

  const persistTheme = useCallback((nextIsDark) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextIsDark ? "dark" : "light");
    } catch {}
  }, []);

  const setThemeMode = useCallback(
    (value, options = {}) => {
      const next = normalizeThemeMode(value);
      if (next === null) return false;
      setIsDark(next);
      if (options.persist) persistTheme(next);
      return true;
    },
    [persistTheme]
  );

  const toggleTheme = useCallback(() => {
    setIsDark((current) => {
      const next = !current;
      persistTheme(next);
      return next;
    });
  }, [persistTheme]);

  useEffect(() => {
    const theme = isDark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    const icon = document.querySelector("[data-brand-icon]");
    if (icon) icon.href = icon.href.replace(/favicon-(light|dark)-32\.png/, `favicon-${theme}-32.png`);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#1b1a19" : "#f2eee4");
  }, [isDark]);

  return { isDark, setThemeMode, toggleTheme };
}
