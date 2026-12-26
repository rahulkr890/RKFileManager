import { formatBytes } from "../lib/fileFormatters";
import type { StorageVolume } from "../types/files";
import { useLanguage } from "../hooks/useLanguage";

type DriveSelectorProps = {
  volumes: StorageVolume[];
  isLoading: boolean;
  selectedMountPoint: string | null;
  scanningMountPoint: string | null;
  onSelect: (volume: StorageVolume) => void;
};

function volumeTitle(volume: StorageVolume): string {
  if (/^[a-z]:[\\/]/i.test(volume.mountPoint)) {
    return volume.mountPoint.slice(0, 2);
  }
  if (volume.name) return volume.name;
  const segments = volume.mountPoint.split(/[\\/]+/).filter(Boolean);
  return segments[segments.length - 1] ?? volume.mountPoint;
}

export function DriveSelector({
  volumes,
  isLoading,
  selectedMountPoint,
  scanningMountPoint,
  onSelect,
}: DriveSelectorProps) {
  const { t } = useLanguage();
  return (
    <section className="drive-section" aria-label={t("Available storage volumes")}>
      <div className="drive-section-heading">
        <div>
          <h2>{t("Available drives")}</h2>
          <p>{t("Select a drive to set it as the scan location.")}</p>
        </div>
        <span className="drive-count">
          {isLoading ? t("Loading…") : `${volumes.length} ${t("mounted")}`}
        </span>
      </div>

      {volumes.length > 0 ? (
        <div className="drive-list">
          {volumes.map((volume, index) => {
            const usedBytes = Math.max(
              volume.totalBytes - volume.availableBytes,
              0,
            );
            const usedPercent =
              volume.totalBytes > 0
                ? Math.min((usedBytes / volume.totalBytes) * 100, 100)
                : 0;
            const isSelected = selectedMountPoint === volume.mountPoint;
            const isScanning = scanningMountPoint === volume.mountPoint;
            const isNearlyFull = usedPercent >= 90;
            const driveTone = index % 5;

            return (
              <button
                key={volume.mountPoint}
                className={`drive-card drive-tone-${driveTone}${isSelected ? " selected" : ""}${isNearlyFull ? " drive-near-full" : ""}${isScanning ? " scanning" : ""}`}
                type="button"
                aria-pressed={isSelected}
                aria-label={isScanning ? `${volumeTitle(volume)}, ${t("Scanning…")}` : undefined}
                onClick={() => onSelect(volume)}
              >
                <span className="drive-card-heading">
                  <span className="drive-icon" aria-hidden="true">▰</span>
                  <span className="drive-title">{volumeTitle(volume)}</span>
                  {volume.removable && (
                    <span className="drive-removable">{t("REMOVABLE")}</span>
                  )}
                  {isScanning && (
                    <span className="drive-scanning">{t("Scanning…")}</span>
                  )}
                </span>
                <span className="drive-mount-point" title={volume.mountPoint}>
                  {volume.mountPoint}
                  {volume.fileSystem && ` · ${volume.fileSystem}`}
                </span>
                <span
                  className="drive-capacity-bar"
                  role="progressbar"
                  aria-label={`${volumeTitle(volume)} ${t("storage used")}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(usedPercent)}
                  aria-valuetext={`${Math.round(usedPercent)}%${t(" used")}${isNearlyFull ? `, ${t("nearly full")}` : ""}`}
                  title={`${Math.round(usedPercent)}%${t(" used")}`}
                >
                  <span style={{ width: `${usedPercent}%` }} />
                </span>
                <span className="drive-capacity-details">
                  <span>
                    <strong>{formatBytes(usedBytes)}</strong>
                    <span>{t(" used")}</span>
                  </span>
                  <span>{formatBytes(volume.availableBytes)}{t(" free")}</span>
                </span>
                <span className="drive-total">
                  {formatBytes(volume.totalBytes)}{t(" total")}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="drive-empty">
          {isLoading
            ? t("Discovering mounted drives…")
            : t("No mounted drives are currently available.")}
        </div>
      )}
    </section>
  );
}
