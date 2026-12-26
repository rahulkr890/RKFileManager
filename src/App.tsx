import { DeleteDialog } from "./components/DeleteDialog";
import { DriveSelector } from "./components/DriveSelector";
import { FeedbackMessages } from "./components/FeedbackMessages";
import { FileBrowser } from "./components/FileBrowser";
import { PreviewPanel } from "./components/PreviewPanel";
import { ScanPanel } from "./components/ScanPanel";
import { ScanningVisualization } from "./components/ScanningVisualization";
import { Sidebar } from "./components/Sidebar";
import { StorageStats } from "./components/StorageStats";
import { TermsDialog } from "./components/TermsDialog";
import { TopBar } from "./components/TopBar";
import { useStorageExplorer } from "./hooks/useStorageExplorer";
import { useLanguage } from "./hooks/useLanguage";
import { useTermsAcceptance } from "./hooks/useTermsAcceptance";
import { useTheme } from "./hooks/useTheme";
import { isAndroidRuntime } from "./services/storageApi";
import { useState } from "react";
import "./App.css";

function App() {
  const explorer = useStorageExplorer();
  const { theme, setTheme } = useTheme();
  const { t } = useLanguage();
  const isAndroid = isAndroidRuntime();
  const {
    hasAcceptedTerms,
    isCheckingInstallerAcceptance,
    acceptanceError,
    acceptTerms,
  } = useTermsAcceptance();
  const termsBlocking = !hasAcceptedTerms;
  const [termsOpen, setTermsOpen] = useState(false);

  function handleAcceptTerms() {
    if (acceptTerms()) setTermsOpen(false);
  }

  if (
    isAndroid &&
    (explorer.isCheckingAllFilesAccess || !explorer.hasAllFilesAccess)
  ) {
    return (
      <main className="app-shell storage-access-shell">
        <section
          className="storage-access-gate"
          role="dialog"
          aria-modal="true"
          aria-labelledby="storage-access-title"
        >
          <span className="eyebrow">{t("DEVICE STORAGE PERMISSION")}</span>
          <h1 id="storage-access-title">{t("Allow access to shared storage")}</h1>
          <p>
            {t(
              "To use this app, enable All files access in Android Settings. This permits scanning user-accessible shared storage; Android still protects app-private and some system folders.",
            )}
          </p>
          {explorer.error && (
            <p className="storage-access-error" role="alert">{explorer.error}</p>
          )}
          {explorer.isCheckingAllFilesAccess ? (
            <span>{t("Checking storage permission…")}</span>
          ) : (
            <button
              className="button button-primary"
              onClick={explorer.grantAllFilesAccess}
              disabled={explorer.isRequestingAllFilesAccess}
            >
              {explorer.isRequestingAllFilesAccess
                ? t("Waiting for Android Settings…")
                : t("Grant access in Settings")}
            </button>
          )}
          <small>
            {t("After enabling access, return to the app. You cannot use the app until access is granted.")}
          </small>
        </section>
      </main>
    );
  }

  return (
    <main
      className="app-shell"
      inert={termsOpen || termsBlocking || isCheckingInstallerAcceptance}
    >
      <Sidebar
        activeCategory={explorer.activeCategory}
        categoryCounts={explorer.categoryCounts}
        protectedCount={explorer.protectedCount}
        onCategoryChange={explorer.setActiveCategory}
      />

      <section className="workspace">
        <TopBar
          isScanning={explorer.scanBusy}
          onRefresh={explorer.scanSelectedFolder}
          theme={theme}
          onThemeChange={setTheme}
        />
        <div className="content">
          <div className="page-heading dashboard-hero">
            <div className="hero-copy">
              <div className="eyebrow"><span /> {t("YOUR WORKSPACE")}</div>
              <h1>{t("Storage overview")}</h1>
              <p className="subtitle">
                {t(
                  isAndroid
                    ? "Scan user-accessible shared storage on this device."
                    : "Your drives, files, and storage activity in one place.",
                )}
              </p>
              <div className="scan-state">
                <span className={`pulse-dot ${explorer.scanBusy ? "scanning" : ""}`} />
                <span>
                  {explorer.scanBusy
                    ? t("Scanning")
                    : explorer.files.length
                      ? t("Index up to date")
                      : t("Ready to scan")}
                </span>
              </div>
            </div>
          </div>

          <StorageStats
            fileCount={explorer.files.length}
            totalSize={explorer.totalSize}
            mediaCount={explorer.mediaCount}
            mediaSize={explorer.mediaSize}
            protectedCount={explorer.protectedCount}
            hasScan={explorer.scanNotice !== null}
          />

          {!isAndroid && (
            <DriveSelector
              volumes={explorer.volumes}
              isLoading={explorer.volumesLoading}
              selectedMountPoint={explorer.selectedVolumeMountPoint}
              scanningMountPoint={explorer.scanningVolumeMountPoint}
              onSelect={explorer.selectVolume}
            />
          )}

          <ScanPanel
            rootPath={explorer.rootPath}
            isScanning={explorer.scanBusy}
            onRootPathChange={explorer.setRootPath}
            onChooseFolder={explorer.pickFolder}
            onScanFolder={explorer.scanSelectedFolder}
            onScanAll={explorer.scanAllStorage}
            isAndroid={isAndroid}
            hasAllFilesAccess={explorer.hasAllFilesAccess}
          />

          {explorer.scanBusy && (
            <ScanningVisualization
              scanRoot={explorer.activeScanRoot}
              scannedFileCountRef={explorer.scanFileCountRef}
            />
          )}

          <FeedbackMessages
            error={explorer.error}
            notice={explorer.notice}
            scanNotice={explorer.scanNotice}
            onDismissError={() => explorer.setError("")}
            onDismissNotice={() => explorer.setNotice("")}
          />

          <FileBrowser
            files={explorer.visibleFiles}
            hasInventory={explorer.files.length > 0}
            isScanning={explorer.scanBusy}
            scannedRoot={explorer.activeScanRoot ?? explorer.scanNotice?.root ?? null}
            query={explorer.query}
            sortBy={explorer.sortBy}
            sortDirection={explorer.sortDirection}
            isUpdating={explorer.isUpdating}
            previewPath={explorer.previewFile?.path ?? null}
            selectedPaths={explorer.selectedPaths}
            selectedFiles={explorer.selectedFiles}
            onQueryChange={explorer.setQuery}
            onSortChange={explorer.setSortBy}
            onSortToggle={explorer.toggleSort}
            onToggleSelection={explorer.toggleSelected}
            onToggleVisibleSelection={explorer.toggleVisibleSelection}
            onClearSelection={explorer.clearSelection}
            onOpenItem={explorer.openItem}
            onDelete={() => explorer.setDeleteDialogOpen(true)}
            onPreview={explorer.setPreviewPath}
            onToggleProtection={explorer.toggleProtection}
            onScanFolder={explorer.scanSelectedFolder}
            onChooseFolder={explorer.pickFolder}
            isAndroid={isAndroid}
          />

          <footer className="workspace-footer">
            <span><span className="status-dot" /> {t("ENCRYPTION NOT REQUIRED · LOCAL ONLY")}</span>
            <span>{t("Filesystem access is controlled by your operating system")}</span>
            <button
              className="terms-link-button"
              onClick={() => {
                setTermsOpen(true);
              }}
            >
              {t("Terms & data-loss notice")}
            </button>
          </footer>
        </div>
      </section>

      {explorer.previewFile && (
        <PreviewPanel
          file={explorer.previewFile}
          onClose={() => explorer.setPreviewPath(null)}
          onOpen={explorer.openItem}
          onToggleProtection={explorer.toggleProtection}
          isAndroid={isAndroid}
        />
      )}

      {explorer.deleteDialogOpen && (
        <DeleteDialog
          selectedCount={explorer.selectedFiles.length}
          protectedCount={explorer.selectedProtectedCount}
          isBusy={explorer.deleteBusy}
          onDelete={explorer.deleteSelected}
          onClose={() => explorer.setDeleteDialogOpen(false)}
          isAndroid={isAndroid}
        />
      )}

      {(termsOpen || termsBlocking || isCheckingInstallerAcceptance) && (
        <TermsDialog
          blocking={termsBlocking}
          isChecking={isCheckingInstallerAcceptance}
          error={acceptanceError}
          onAccept={handleAcceptTerms}
          onClose={() => setTermsOpen(false)}
        />
      )}
    </main>
  );
}

export default App;
