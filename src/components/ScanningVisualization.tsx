import { useEffect, useState } from "react";
import { useLanguage } from "../hooks/useLanguage";

type ScanningVisualizationProps = {
  scanRoot: string | null;
  scannedFileCountRef: { current: number };
};

export function ScanningVisualization({
  scanRoot,
  scannedFileCountRef,
}: ScanningVisualizationProps) {
  const { t } = useLanguage();
  const [scannedFileCount, setScannedFileCount] = useState(
    scannedFileCountRef.current,
  );

  useEffect(() => {
    const updateCount = () => {
      const nextCount = scannedFileCountRef.current;
      setScannedFileCount((current) => current === nextCount ? current : nextCount);
    };
    updateCount();
    const timer = window.setInterval(updateCount, 300);
    return () => window.clearInterval(timer);
  }, [scannedFileCountRef]);

  return (
    <div
      className="scan-visualization"
      role="status"
      aria-live="polite"
      aria-label={`${t("Scanning")} ${scanRoot ?? t("Storage").toLocaleLowerCase()}, ${scannedFileCount.toLocaleString()}${t(" found")}`}
    >
      <div className="scan-brand-loader" aria-hidden="true">
        <span className="scan-brand-track">RK File</span>
        <span className="scan-brand-fill">RK File</span>
      </div>

      {scanRoot && (
        <div className="scan-target" title={scanRoot}>
          {t("Scanning")} <strong>{scanRoot}</strong>
        </div>
      )}

      <div className="scan-progress-readout">
        <span>{t("INDEXING YOUR STORAGE")}<span className="scan-ellipsis">...</span></span>
        <strong>{scannedFileCount.toLocaleString()}{t(" found")}</strong>
      </div>
      <div className="scan-progress-track" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
