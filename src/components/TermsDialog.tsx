import { useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../hooks/useLanguage";

type TermsDialogProps = {
  blocking: boolean;
  isChecking: boolean;
  error: string;
  onAccept: () => void;
  onClose: () => void;
};

export function TermsDialog({
  blocking,
  isChecking,
  error,
  onAccept,
  onClose,
}: TermsDialogProps) {
  const { t } = useLanguage();
  const [acknowledged, setAcknowledged] = useState(false);

  return createPortal(
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (!blocking && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="terms-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="terms-title"
      >
        <span className="eyebrow">{t("USER NOTICE")}</span>
        <h2 id="terms-title">{t("Terms & data-loss notice")}</h2>
        <div className="terms-copy" lang="en">
          <p>
            This project is intended to be open-source. Any license published
            with the source code governs permissions to use, modify, and
            distribute it.
          </p>
          <p>
            The software is provided "as is", to the extent permitted by law,
            without warranties. It can move selected files to your system Trash
            or permanently delete them. You are responsible for reviewing each
            selected file and path and keeping backups. The maintainers disclaim
            liability for data loss arising from use of the app, except where
            applicable law does not allow that exclusion.
          </p>
        </div>
        {blocking && isChecking && (
          <p className="terms-checking" role="status">
            {t("Checking installer acceptance…")}
          </p>
        )}
        {blocking && !isChecking && (
          <label className="terms-acknowledgment">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
            />
            <span>{t("I have read and understand this notice")}</span>
          </label>
        )}
        {error && <p className="terms-error" role="alert">{error}</p>}
        <div className="terms-actions">
          {blocking ? (
            <button
              className="terms-primary-button"
              onClick={onAccept}
              disabled={isChecking || !acknowledged}
            >
              {t("Accept and continue")}
            </button>
          ) : (
            <button className="terms-primary-button" onClick={onClose}>
              {t("Done")}
            </button>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
