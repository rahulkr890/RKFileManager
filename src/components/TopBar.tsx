import { useEffect, useMemo, useRef, useState } from "react";
import { APP_THEMES, isAppTheme, type AppTheme } from "../hooks/useTheme";
import { APP_LANGUAGES, useLanguage } from "../hooks/useLanguage";

type TopBarProps = {
  isScanning: boolean;
  onRefresh: () => void;
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
};

export function TopBar({
  isScanning,
  onRefresh,
  theme,
  onThemeChange,
}: TopBarProps) {
  const { language, setLanguage, t } = useLanguage();
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);
  const [languageQuery, setLanguageQuery] = useState("");
  const languagePickerRef = useRef<HTMLDivElement>(null);
  const displayNames = useMemo(
    () => new Intl.DisplayNames([language], { type: "language" }),
    [language],
  );
  const filteredLanguages = APP_LANGUAGES.filter((option) => {
    const localizedName = displayNames.of(option.code) ?? option.name;
    const searchText = `${option.name} ${option.nativeName} ${localizedName} ${option.code}`;
    return searchText.toLocaleLowerCase().includes(languageQuery.trim().toLocaleLowerCase());
  });

  useEffect(() => {
    if (!languagePickerOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !languagePickerRef.current?.contains(event.target)) {
        setLanguagePickerOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [languagePickerOpen]);

  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>{t("Storage")}</span>
        <span className="crumb-slash">/</span>
        <strong>{t("Overview")}</strong>
      </div>
      <div className="topbar-right">
        <span className="local-badge"><span /> {t("ON-DEVICE")}</span>
        <div className="language-picker" ref={languagePickerRef}>
          <button
            className="language-picker-trigger"
            type="button"
            aria-label={t("Language")}
            title={t("Language")}
            aria-haspopup="listbox"
            aria-expanded={languagePickerOpen}
            onClick={() => {
              setLanguagePickerOpen((open) => !open);
              setLanguageQuery("");
            }}
          >
            <span aria-hidden="true">En/आ</span>
            {APP_LANGUAGES.find((option) => option.code === language)?.nativeName}
            <span className="language-picker-chevron" aria-hidden="true">⌄</span>
          </button>
          {languagePickerOpen && (
            <div className="language-picker-menu">
              <input
                autoFocus
                type="search"
                value={languageQuery}
                onChange={(event) => setLanguageQuery(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setLanguagePickerOpen(false);
                }}
                placeholder={t("Search languages…")}
                aria-label={t("Search languages…")}
              />
              <div role="listbox" aria-label={t("Language options")}>
                {filteredLanguages.map((option) => (
                  <button
                    key={option.code}
                    type="button"
                    role="option"
                    aria-selected={language === option.code}
                    className={language === option.code ? "selected" : ""}
                    onClick={() => {
                      setLanguage(option.code);
                      setLanguagePickerOpen(false);
                      setLanguageQuery("");
                    }}
                  >
                    <span>{option.nativeName}</span>
                    <small>{option.name}</small>
                  </button>
                ))}
                {filteredLanguages.length === 0 && (
                  <p>{t("No languages found")}</p>
                )}
              </div>
            </div>
          )}
        </div>
        <label className="theme-select">
          <span className="sr-only">{t("Color theme")}</span>
          <select
            aria-label={t("Color theme")}
            value={theme}
            onChange={(event) => {
              const selectedTheme = event.currentTarget.value;
              if (isAppTheme(selectedTheme)) onThemeChange(selectedTheme);
            }}
          >
            {APP_THEMES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="icon-button"
          title={t("Refresh scan")}
          aria-label={t("Refresh scan")}
          onClick={onRefresh}
          disabled={isScanning}
        >
          ↻
        </button>
        <div className="avatar">RK</div>
      </div>
    </header>
  );
}
