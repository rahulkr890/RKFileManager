import type { ScanNotice } from "../types/files";
import { useLanguage } from "../hooks/useLanguage";

type FeedbackMessagesProps = {
  error: string;
  notice: string;
  scanNotice: ScanNotice | null;
  onDismissError: () => void;
  onDismissNotice: () => void;
};

export function FeedbackMessages({
  error,
  notice,
  scanNotice,
  onDismissError,
  onDismissNotice,
}: FeedbackMessagesProps) {
  const { t } = useLanguage();
  return (
    <>
      {error && (
        <div className="message message-error" role="alert">
          <span>!</span><p>{error}</p>
          <button aria-label={t("Dismiss error")} onClick={onDismissError}>×</button>
        </div>
      )}
      {notice && !error && (
        <div className="message message-success" role="status">
          <span>✓</span><p>{notice}</p>
          <button aria-label={t("Dismiss notice")} onClick={onDismissNotice}>×</button>
        </div>
      )}
      {scanNotice && scanNotice.skippedPaths > 0 && (
        <div className="scan-warning">
          <span>ⓘ</span>
          <div>
            <strong>{t("Partial scan")}</strong>
            <span>
              {scanNotice.skippedPaths.toLocaleString()} {t("paths could not be read. You may need to grant access to some folders.")}
            </span>
          </div>
          {scanNotice.warnings.length > 0 && (
            <details>
              <summary>{t("Details")}</summary>
              <ul>
                {scanNotice.warnings.slice(0, 8).map((warning, index) => (
                  <li key={`${warning}-${index}`}>{warning}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}
