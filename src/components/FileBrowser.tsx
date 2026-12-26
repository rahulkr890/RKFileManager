import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_LABELS, type FileEntry, type FileSort } from "../types/files";
import { fileGlyph, formatBytes, formatDate } from "../lib/fileFormatters";
import { useLanguage } from "../hooks/useLanguage";

const ROW_HEIGHT = 49;
const HEADER_HEIGHT = 34;
const OVERSCAN_ROWS = 8;

type FileBrowserProps = {
  files: FileEntry[];
  hasInventory: boolean;
  isScanning: boolean;
  scannedRoot: string | null;
  query: string;
  sortBy: FileSort;
  sortDirection: "asc" | "desc";
  isUpdating: boolean;
  previewPath: string | null;
  selectedPaths: Set<string>;
  selectedFiles: FileEntry[];
  onQueryChange: (query: string) => void;
  onSortChange: (sort: FileSort) => void;
  onSortToggle: (sort: FileSort) => void;
  onToggleSelection: (path: string) => void;
  onToggleVisibleSelection: () => void;
  onClearSelection: () => void;
  onOpenItem: (path: string, reveal: boolean) => void;
  onDelete: () => void;
  onPreview: (path: string) => void;
  onToggleProtection: (file: FileEntry) => void;
  onScanFolder: () => void;
  onChooseFolder: () => void;
  isAndroid: boolean;
};

export function FileBrowser({
  files,
  hasInventory,
  isScanning,
  scannedRoot,
  query,
  sortBy,
  sortDirection,
  isUpdating,
  previewPath,
  selectedPaths,
  selectedFiles,
  onQueryChange,
  onSortChange,
  onSortToggle,
  onToggleSelection,
  onToggleVisibleSelection,
  onClearSelection,
  onOpenItem,
  onDelete,
  onPreview,
  onToggleProtection,
  onScanFolder,
  onChooseFolder,
  isAndroid,
}: FileBrowserProps) {
  const { t } = useLanguage();
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(480);
  const protectedSelectionCount = useMemo(
    () => selectedFiles.filter((file) => file.protected).length,
    [selectedFiles],
  );
  const allVisibleSelected = useMemo(
    () =>
      files.length > 0 &&
      selectedPaths.size >= files.length &&
      files.every((file) => selectedPaths.has(file.path)),
    [files, selectedPaths],
  );
  const deletableSelectionCount = selectedFiles.length - protectedSelectionCount;
  const firstRow = Math.max(
    0,
    Math.floor(Math.max(0, scrollTop - HEADER_HEIGHT) / ROW_HEIGHT) -
      OVERSCAN_ROWS,
  );
  const lastRow = Math.min(
    files.length,
    Math.ceil(
      Math.max(0, scrollTop + viewportHeight - HEADER_HEIGHT) / ROW_HEIGHT,
    ) + OVERSCAN_ROWS,
  );
  const visibleRows = useMemo(
    () => files.slice(firstRow, lastRow),
    [files, firstRow, lastRow],
  );

  useEffect(() => {
    const element = tableScrollRef.current;
    if (!element) return;
    const updateViewportHeight = () => setViewportHeight(element.clientHeight);
    updateViewportHeight();
    const observer = new ResizeObserver(updateViewportHeight);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (tableScrollRef.current) tableScrollRef.current.scrollTop = 0;
    setScrollTop(0);
  }, [scannedRoot, query, sortBy, sortDirection]);

  const getAriaSort = (
    column: FileSort,
  ): "ascending" | "descending" | "none" =>
    sortBy === column
      ? sortDirection === "asc"
        ? "ascending"
        : "descending"
      : "none";
  const renderSortHeader = (label: string, column: FileSort) => (
    <button
      className="sort-header"
      aria-label={`${t("Sort by")} ${t(label)}`}
      onClick={() => onSortToggle(column)}
    >
      {t(label)}
      {sortBy === column && (
        <span aria-hidden="true">{sortDirection === "asc" ? "▲" : "▼"}</span>
      )}
    </button>
  );

  return (
    <section className="file-browser" aria-label={t("File inventory")}>
      <div className="browser-heading">
        <div>
          <h2>{t("File explorer")}</h2>
          <span className="result-count">
            {files.length.toLocaleString()} {t(files.length === 1 ? "item" : "items")}
            {isUpdating && <span className="result-updating"> · {t("Updating…")}</span>}
            {scannedRoot ? ` · ${scannedRoot}` : ""}
          </span>
        </div>
        <div className="browser-tools">
          <label className="search-field">
            <span aria-hidden="true">⌕</span>
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={t("Search files or paths")}
              aria-label={t("Search files or paths")}
            />
          </label>
          <label className="sort-select">
            <span className="sr-only">{t("Sort files")}</span>
            <select
              value={sortBy}
              onChange={(event) => onSortChange(event.target.value as FileSort)}
            >
              <option value="name">{t("Name")}</option>
              <option value="type">{t("Type")}</option>
              <option value="modified">{t("Modified")}</option>
              <option value="size">{t("Size")}</option>
              <option value="safety">{t("Safety")}</option>
            </select>
          </label>
        </div>
      </div>

      {selectedFiles.length > 0 && (
        <div className="selection-bar">
          <span className="selection-count">
            <strong>{selectedFiles.length}</strong> {t("selected")}
            {protectedSelectionCount > 0 && ` · ${protectedSelectionCount} ${t("protected")}`}
          </span>
          <div className="selection-actions">
            {!isAndroid && (
              <button
                className="text-action"
                onClick={() => onOpenItem(selectedFiles[0].path, true)}
              >
                {t("Show in folder")}
              </button>
            )}
            <button
              className="text-action"
              onClick={() => onOpenItem(selectedFiles[0].path, false)}
            >
              {t("Open")}
            </button>
            <button
              className="delete-action"
              onClick={onDelete}
              disabled={deletableSelectionCount === 0}
              title={
                deletableSelectionCount === 0
                  ? t("Protected files cannot be deleted")
                  : t("Delete selected unprotected files")
              }
            >
              {t("Delete")}
            </button>
            <button className="clear-selection" onClick={onClearSelection}>
              {t("Clear")}
            </button>
          </div>
        </div>
      )}

      {isScanning && (
        <div className="file-scan-skeleton" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <div className="file-skeleton-row" key={row}>
              <span className="file-skeleton-icon" />
              <span className="file-skeleton-name" />
              <span className="file-skeleton-detail" />
              <span className="file-skeleton-detail" />
              <span className="file-skeleton-action" />
            </div>
          ))}
        </div>
      )}

      <div
        className="table-scroll"
        ref={tableScrollRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <table className="file-table" aria-rowcount={files.length + 1}>
          <thead>
            <tr>
              <th className="check-column">
                <input
                  type="checkbox"
                  aria-label={t("Select all visible files")}
                  checked={allVisibleSelected}
                  onChange={onToggleVisibleSelection}
                />
              </th>
              <th aria-sort={getAriaSort("name")}>{renderSortHeader("NAME", "name")}</th>
              <th aria-sort={getAriaSort("type")}>{renderSortHeader("TYPE", "type")}</th>
              <th aria-sort={getAriaSort("modified")}>{renderSortHeader("MODIFIED", "modified")}</th>
              <th aria-sort={getAriaSort("size")}>{renderSortHeader("SIZE", "size")}</th>
              <th aria-sort={getAriaSort("safety")}>{renderSortHeader("SAFETY", "safety")}</th>
              <th className="row-action-column"><span className="sr-only">{t("Actions")}</span></th>
            </tr>
          </thead>
          <tbody>
            {firstRow > 0 && (
              <tr className="virtual-spacer" aria-hidden="true">
                <td
                  colSpan={7}
                  style={{ height: firstRow * ROW_HEIGHT }}
                />
              </tr>
            )}
            {visibleRows.map((file, index) => (
              <tr
                key={file.path}
                aria-rowindex={firstRow + index + 2}
                className={`${selectedPaths.has(file.path) ? "row-selected" : ""} ${previewPath === file.path ? "row-focused" : ""}`}
                onDoubleClick={() => onPreview(file.path)}
              >
                <td className="check-column">
                  <input
                    type="checkbox"
                    checked={selectedPaths.has(file.path)}
                    onChange={() => onToggleSelection(file.path)}
                    aria-label={`${t("Select")} ${file.name}`}
                  />
                </td>
                <td>
                  <button className="file-name-cell" onClick={() => onPreview(file.path)}>
                    <span className={`file-glyph glyph-${file.category}`}>
                      {fileGlyph(file.category)}
                    </span>
                    <span className="file-name-text">
                      <strong title={file.name}>{file.name}</strong>
                      <small title={file.displayPath ?? file.path}>
                        {file.displayPath ?? file.path}
                      </small>
                    </span>
                  </button>
                </td>
                <td>
                  <span className={`type-pill type-${file.category}`}>
                    {file.extension || t(CATEGORY_LABELS[file.category])}
                  </span>
                </td>
                <td className="muted-cell">{formatDate(file.modifiedAt)}</td>
                <td className="size-cell">{formatBytes(file.sizeBytes)}</td>
                <td>
                  {file.protected ? (
                    <span className="protected-pill"><span>⌑</span> {t("Protected")}</span>
                  ) : (
                    <span className="unprotected-pill">{t("Unprotected")}</span>
                  )}
                </td>
                <td>
                  <button
                    className="row-more"
                    aria-label={`${t(file.protected ? "Unprotect" : "Protect")} ${file.name}`}
                    title={t(file.protected ? "Remove protection" : "Protect from deletion")}
                    onClick={() => onToggleProtection(file)}
                  >
                    {file.protected ? "⌑" : "＋"}
                  </button>
                </td>
              </tr>
            ))}
            {lastRow < files.length && (
              <tr className="virtual-spacer" aria-hidden="true">
                <td
                  colSpan={7}
                  style={{ height: (files.length - lastRow) * ROW_HEIGHT }}
                />
              </tr>
            )}
          </tbody>
        </table>
        {files.length === 0 && (
          <div className="empty-state">
            <div className="empty-orbit"><span>⌕</span></div>
            <strong>
              {t(
                isScanning
                  ? "Scanning…"
                  : hasInventory
                    ? "No matching files"
                    : "Your storage is waiting",
              )}
            </strong>
            <p>
              {isScanning
                ? t("INDEXING YOUR STORAGE")
                : hasInventory
                  ? t("Try a different search or category.")
                  : t("Choose a folder above to build your private, on-device index.")}
            </p>
            {!hasInventory && !isScanning && (
              <button
                className="button button-primary"
                onClick={isAndroid ? onChooseFolder : onScanFolder}
              >
                {t(isAndroid ? "Choose folder" : "Scan home folder")}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
