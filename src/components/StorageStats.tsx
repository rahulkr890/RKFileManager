import { formatBytes } from "../lib/fileFormatters";
import { useLanguage } from "../hooks/useLanguage";

type StorageStatsProps = {
  fileCount: number;
  totalSize: number;
  mediaCount: number;
  mediaSize: number;
  protectedCount: number;
  hasScan: boolean;
};

export function StorageStats({
  fileCount,
  totalSize,
  mediaCount,
  mediaSize,
  protectedCount,
  hasScan,
}: StorageStatsProps) {
  const { t } = useLanguage();
  return (
    <section className="stat-grid" aria-label={t("Storage summary")}>
      <article className="stat-card">
        <div className="stat-top"><span>{t("FILES INDEXED")}</span><span className="stat-icon cyan">◫</span></div>
        <div className="stat-value">{fileCount.toLocaleString()}</div>
        <div className="stat-foot"><span className="stat-indicator">●</span> {hasScan ? t("From latest scan") : t("Scan to build your index")}</div>
      </article>
      <article className="stat-card">
        <div className="stat-top"><span>{t("SPACE MAPPED")}</span><span className="stat-icon violet">◈</span></div>
        <div className="stat-value">{formatBytes(totalSize)}</div>
        <div className="stat-foot">{t("Across indexed files")}</div>
      </article>
      <article className="stat-card">
        <div className="stat-top"><span>{t("AUDIO + VIDEO")}</span><span className="stat-icon blue">▷</span></div>
        <div className="stat-value">{mediaCount.toLocaleString()}</div>
        <div className="stat-foot">{formatBytes(mediaSize)} {t("of media")}</div>
      </article>
      <article className="stat-card">
        <div className="stat-top"><span>{t("PROTECTED")}</span><span className="stat-icon amber">⌑</span></div>
        <div className="stat-value">{protectedCount.toLocaleString()}</div>
        <div className="stat-foot">{t("Shielded from deletion")}</div>
      </article>
    </section>
  );
}
