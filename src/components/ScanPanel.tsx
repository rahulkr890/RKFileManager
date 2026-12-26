import { useLanguage } from "../hooks/useLanguage";

type ScanPanelProps = {
  rootPath: string;
  isScanning: boolean;
  onRootPathChange: (path: string) => void;
  onChooseFolder: () => void;
  onScanFolder: () => void;
  onScanAll: () => void;
  isAndroid: boolean;
  hasAllFilesAccess: boolean;
};

export function ScanPanel({
  rootPath,
  isScanning,
  onRootPathChange,
  onChooseFolder,
  onScanFolder,
  onScanAll,
  isAndroid,
  hasAllFilesAccess,
}: ScanPanelProps) {
  const { t } = useLanguage();
  return (
    <section className="scan-panel" aria-label={t("Scan storage")}>
      <div className="scan-copy">
        <span className="scan-icon" aria-hidden="true">⌕</span>
        <div>
          <strong>{t("Choose what to explore")}</strong>
          <span>
            {isAndroid
              ? t("All-files access is enabled. Android still protects app-private and some system folders.")
              : t("Start with your home folder or scan all accessible storage.")}
          </span>
        </div>
      </div>
      <div className="scan-controls">
        <div className="path-picker">
          <span aria-hidden="true">⌂</span>
          <input
            aria-label={t("Folder path to scan")}
            value={
              isAndroid && rootPath
                ? rootPath.startsWith("content://")
                  ? t("Android folder selected")
                  : t("Shared storage selected")
                : rootPath
            }
            readOnly={isAndroid}
            onChange={(event) => onRootPathChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") onScanFolder();
            }}
            placeholder={t(isAndroid ? "Choose an Android folder" : "Choose a folder path")}
          />
          <button className="browse-button" onClick={onChooseFolder}>{t("Browse")}</button>
        </div>
        <button
          className="button button-primary scan-button"
          onClick={onScanFolder}
          disabled={isScanning}
        >
          {isScanning ? <span className="spinner" /> : <span aria-hidden="true">⌕</span>}
          {isScanning ? t("Scanning…") : t("Scan folder")}
        </button>
        {(!isAndroid || hasAllFilesAccess) && (
          <button
            className="button button-secondary"
            onClick={onScanAll}
            disabled={isScanning}
          >
            {t("Scan all storage")}
          </button>
        )}
      </div>
    </section>
  );
}
