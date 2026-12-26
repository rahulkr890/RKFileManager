import { useLayoutEffect, useState } from "react";

export const APP_THEMES = [
  { value: "dark", label: "Midnight" },
  { value: "light", label: "Arctic Light" },
  { value: "aurora", label: "Aurora" },
  { value: "nebula", label: "Nebula" },
  { value: "dusk", label: "Dusk" },
  { value: "dawn", label: "Dawn" },
  { value: "sunset", label: "Sunset" },
] as const;

export type AppTheme = (typeof APP_THEMES)[number]["value"];

const THEME_STORAGE_KEY = "rk-filestorage-theme-v2";
const LEGACY_THEME_STORAGE_KEY = "rk-filestorage-theme";

export function isAppTheme(value: string | null): value is AppTheme {
  return APP_THEMES.some((theme) => theme.value === value);
}

export function useTheme() {
  const [theme, setTheme] = useState<AppTheme>(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isAppTheme(savedTheme)) return savedTheme;

    const legacyTheme = window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    return isAppTheme(legacyTheme) && legacyTheme !== "dark"
      ? legacyTheme
      : "light";
  });

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  return { theme, setTheme };
}
