import { convertFileSrc } from "@tauri-apps/api/core";
import { CATEGORY_LABELS, type FileEntry } from "../types/files";
import { fileGlyph, formatBytes, formatDate } from "../lib/fileFormatters";
import { useLanguage } from "../hooks/useLanguage";

type PreviewPanelProps = {
  file: FileEntry;
  onClose: () => void;
  onOpen: (path: string, reveal: boolean) => void;
  onToggleProtection: (file: FileEntry) => void;
  isAndroid: boolean;
};

export function PreviewPanel({
  file,
  onClose,
  onOpen,
  onToggleProtection,
  isAndroid,
}: PreviewPanelProps) {
  const { t } = useLanguage();
  const previewSource = file.path.startsWith("content://")
    ? file.path
    : convertFileSrc(file.path);
  return (
    <aside className="preview-panel" aria-label={t("File preview")}>
      <div className="preview-header">
        <div>
          <span className="eyebrow">{t("QUICK VIEW")}</span>
          <h2>{t("File details")}</h2>
        </div>
        <button className="icon-button" aria-label={t("Close preview")} onClick={onClose}>×</button>
      </div>
      <div className={`preview-art preview-${file.category}`}>
        {file.category === "image" ? (
          <img src={previewSource} alt={file.name} />
        ) : file.category === "video" ? (
          <video controls preload="metadata" src={previewSource} />
        ) : file.category === "audio" ? (
          <div className="audio-preview">
            <span>♫</span>
            <audio controls preload="metadata" src={previewSource} />
          </div>
        ) : (
          <span>{fileGlyph(file.category)}</span>
        )}
      </div>
      <div className="preview-file-name">{file.name}</div>
      <div className="preview-path">{file.displayPath ?? file.path}</div>
      <div className="preview-metadata">
        <div><span>{t("TYPE")}</span><strong>{file.extension || t(CATEGORY_LABELS[file.category])}</strong></div>
        <div><span>{t("SIZE")}</span><strong>{formatBytes(file.sizeBytes)}</strong></div>
        <div><span>{t("MODIFIED")}</span><strong>{formatDate(file.modifiedAt)}</strong></div>
        <div>
          <span>{t("SAFETY")}</span>
          <strong className={file.protected ? "safety-protected" : ""}>
            {t(file.protected ? "Protected" : "Unprotected")}
          </strong>
        </div>
      </div>
      <div className="preview-actions">
        <button className="button button-primary" onClick={() => onOpen(file.path, false)}>
          {t("Open file")}
        </button>
        {!isAndroid && (
          <button className="button button-secondary" onClick={() => onOpen(file.path, true)}>
            {t("Show in folder")}
          </button>
        )}
        <button className="button button-quiet" onClick={() => onToggleProtection(file)}>
          {t(file.protected ? "Remove protection" : "Protect from deletion")}
        </button>
      </div>
    </aside>
  );
}
