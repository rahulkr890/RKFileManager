import {
  FILE_CATEGORIES,
  type CategoryFilter,
} from "../types/files";
import { useLanguage } from "../hooks/useLanguage";

type SidebarProps = {
  activeCategory: CategoryFilter;
  categoryCounts: Record<CategoryFilter, number>;
  protectedCount: number;
  onCategoryChange: (category: CategoryFilter) => void;
};

export function Sidebar({
  activeCategory,
  categoryCounts,
  protectedCount,
  onCategoryChange,
}: SidebarProps) {
  const { t } = useLanguage();
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div>
          <div className="brand-name">RK File</div>
          <div className="brand-caption">{t("STORAGE INTELLIGENCE")}</div>
        </div>
      </div>

      <div className="side-label">{t("LIBRARY")}</div>
      <nav className="category-nav" aria-label={t("File categories")}>
        {FILE_CATEGORIES.map((category) => (
          <button
            className={`nav-item ${activeCategory === category.id ? "active" : ""}`}
            key={category.id}
            onClick={() => onCategoryChange(category.id)}
          >
            <span className="nav-glyph" aria-hidden="true">
              {category.glyph}
            </span>
            <span>{t(category.label)}</span>
            <span className="nav-count">
              {categoryCounts[category.id].toLocaleString()}
            </span>
          </button>
        ))}
      </nav>

      <div className="side-label protected-label">{t("SAFETY")}</div>
      <div className="protection-note">
        <span className="lock-glyph" aria-hidden="true">⌑</span>
        <div>
          <strong>{t("Protected files")}</strong>
          <span>{t("Cannot be deleted")}</span>
        </div>
        <span className="protected-total">{protectedCount}</span>
      </div>

      <div className="sidebar-footer">
        <span className="status-dot" />
        <span>{t("LOCAL INDEX · PRIVATE")}</span>
      </div>
    </aside>
  );
}
