import type { DeleteMethod } from "../types/files";
import { useLanguage } from "../hooks/useLanguage";

type DeleteDialogProps = {
  selectedCount: number;
  protectedCount: number;
  isBusy: boolean;
  onDelete: (method: DeleteMethod) => void;
  onClose: () => void;
  isAndroid: boolean;
};

export function DeleteDialog({
  selectedCount,
  protectedCount,
  isBusy,
  onDelete,
  onClose,
  isAndroid,
}: DeleteDialogProps) {
  const { t } = useLanguage();
  const deletableCount = selectedCount - protectedCount;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isBusy) onClose();
      }}
    >
      <section
        className="delete-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
      >
        <div className="modal-icon">!</div>
        <button className="modal-close" aria-label={t("Close dialog")} onClick={onClose} disabled={isBusy}>
          ×
        </button>
        <span className="eyebrow">{t("DELETION OPTIONS")}</span>
        <h2 id="delete-title">
          {t("Remove {count} files?").replace("{count}", deletableCount.toLocaleString())}
        </h2>
        <p>
          {protectedCount
            ? t("Protected items are excluded and cannot be deleted.")
            : t(
                isAndroid
                  ? "Android will ask the folder provider to delete the selected files. Recovery depends on that provider."
                  : "Choose how these files should be removed. This action only applies to the selected files.",
              )}
        </p>
        <div className="delete-responsibility-warning">
          {t(
            isAndroid
              ? "Review the selected files before proceeding. The folder provider controls deletion and recovery."
              : "Review every selected file and path before proceeding. You are responsible for files you choose to delete; permanent deletion cannot be recovered.",
          )}
        </div>
        {protectedCount > 0 && (
          <div className="protected-warning">
            {t("{count} protected files will stay untouched.").replace("{count}", protectedCount.toLocaleString())}
          </div>
        )}
        <div className="delete-options">
          {!isAndroid && (
            <button
              className="delete-option"
              onClick={() => onDelete("trash")}
              disabled={isBusy || deletableCount === 0}
            >
              <span className="option-icon">⌑</span>
              <span><strong>{t("Move to Trash")}</strong><small>{t("Recoverable from your system’s Trash.")}</small></span>
              <span className="option-arrow">›</span>
            </button>
          )}
          <button
            className="delete-option danger-option"
            onClick={() => onDelete("permanent")}
            disabled={isBusy || deletableCount === 0}
          >
            <span className="option-icon">×</span>
            <span>
              <strong>{t(isAndroid ? "Delete with folder provider" : "Delete permanently")}</strong>
              <small>
                {t(isAndroid ? "Recovery depends on the selected provider." : "Cannot be recovered after deletion.")}
              </small>
            </span>
            <span className="option-arrow">›</span>
          </button>
        </div>
        <button className="cancel-button" onClick={onClose} disabled={isBusy}>
          {isBusy ? t("Working…") : t("Cancel")}
        </button>
      </section>
    </div>
  );
}
