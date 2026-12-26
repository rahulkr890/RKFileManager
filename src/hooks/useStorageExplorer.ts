import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  checkAllFilesAccess,
  chooseDirectory,
  deleteFiles,
  getHomeDirectory,
  getSystemRoots,
  getStorageVolumes,
  isAndroidRuntime,
  openFileLocation,
  requestAllFilesAccess,
  scanDirectory,
  setFileProtected,
} from "../services/storageApi";
import type {
  CategoryFilter,
  DeleteMethod,
  FileCategory,
  FileEntry,
  FileSort,
  ScanNotice,
  ScanSummary,
  StorageVolume,
} from "../types/files";

const FILE_LIST_REFRESH_INTERVAL_MS = 1000;

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

function isPathOnVolume(path: string, mountPoint: string): boolean {
  const normalize = (value: string) => {
    const trimmed = value.replace(/[\\/]+$/, "");
    return trimmed || (value.startsWith("/") ? "/" : value);
  };
  const normalizedPath = normalize(path);
  const normalizedMount = normalize(mountPoint);
  const isWindowsPath = /^[a-z]:[\\/]/i.test(mountPoint);
  const candidate = isWindowsPath
    ? normalizedPath.toLocaleLowerCase()
    : normalizedPath;
  const volume = isWindowsPath
    ? normalizedMount.toLocaleLowerCase()
    : normalizedMount;

  if (volume === "/") return candidate.startsWith("/");
  if (candidate === volume) return true;
  const separator = mountPoint.includes("\\") ? "\\" : "/";
  return candidate.startsWith(`${volume}${separator}`);
}

export function useStorageExplorer() {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [rootPath, setRootPath] = useState("");
  const [hasAllFilesAccess, setHasAllFilesAccess] = useState(
    () => !isAndroidRuntime(),
  );
  const [isCheckingAllFilesAccess, setIsCheckingAllFilesAccess] = useState(
    () => isAndroidRuntime(),
  );
  const [isRequestingAllFilesAccess, setIsRequestingAllFilesAccess] = useState(false);
  const [volumes, setVolumes] = useState<StorageVolume[]>([]);
  const [volumesLoading, setVolumesLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<FileSort>("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<ScanNotice | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [activeScanRoot, setActiveScanRoot] = useState<string | null>(null);
  const scanFileCountRef = useRef(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const deferredSortBy = useDeferredValue(sortBy);
  const deferredSortDirection = useDeferredValue(sortDirection);
  const nameCollator = useMemo(
    () => new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }),
    [],
  );

  useEffect(() => {
    if (isAndroidRuntime()) {
      checkAllFilesAccess()
        .then(async (granted) => {
          setHasAllFilesAccess(granted);
          if (granted) setRootPath(await getHomeDirectory());
        })
        .catch((reason: unknown) =>
          setError(`Could not check storage access: ${errorMessage(reason)}`),
        )
        .finally(() => setIsCheckingAllFilesAccess(false));
      return;
    }

    getHomeDirectory()
      .then(setRootPath)
      .catch((reason: unknown) => setError(errorMessage(reason)));
    getStorageVolumes()
      .then(setVolumes)
      .catch((reason: unknown) =>
        setError(`Could not load storage volumes: ${errorMessage(reason)}`),
      )
      .finally(() => setVolumesLoading(false));
  }, []);

  useEffect(() => {
    if (!isAndroidRuntime()) return;

    const refreshStorageAccess = () => {
      if (document.visibilityState !== "visible") return;
      checkAllFilesAccess()
        .then((granted) => {
          setHasAllFilesAccess(granted);
          if (granted && !rootPath) {
            getHomeDirectory().then(setRootPath).catch((reason: unknown) =>
              setError(errorMessage(reason)),
            );
          }
        })
        .catch((reason: unknown) =>
          setError(`Could not check storage access: ${errorMessage(reason)}`),
        );
    };

    document.addEventListener("visibilitychange", refreshStorageAccess);
    return () => document.removeEventListener("visibilitychange", refreshStorageAccess);
  }, [rootPath]);

  async function grantAllFilesAccess() {
    setIsRequestingAllFilesAccess(true);
    setError("");
    try {
      const granted = await requestAllFilesAccess();
      setHasAllFilesAccess(granted);
      if (!granted) {
        setError("All-files access is still disabled. Enable it in Android Settings to continue.");
        return;
      }
      setRootPath(await getHomeDirectory());
      setNotice("All-files access is enabled for shared storage.");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setIsRequestingAllFilesAccess(false);
    }
  }

  const filesByPath = useMemo(() => {
    const indexedFiles = new Map<string, FileEntry>();
    for (const file of files) indexedFiles.set(file.path, file);
    return indexedFiles;
  }, [files]);
  const previewFile = previewPath ? filesByPath.get(previewPath) ?? null : null;

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: files.length,
      video: 0,
      audio: 0,
      image: 0,
      document: 0,
      other: 0,
    };
    for (const file of files) counts[file.category] += 1;
    return counts;
  }, [files]);

  const searchIndex = useMemo(() => {
    const indexedFiles = new Map<string, { name: string; path: string }>();
    for (const file of files) {
      indexedFiles.set(file.path, {
        name: file.name.toLocaleLowerCase(),
        path: file.path.toLocaleLowerCase(),
      });
    }
    return indexedFiles;
  }, [files]);

  const sortedFilesByCategory = useMemo(() => {
    const sortedFiles = [...files];
    sortedFiles.sort((left, right) => {
      let comparison = 0;
      if (deferredSortBy === "size") {
        comparison = left.sizeBytes - right.sizeBytes;
      } else if (deferredSortBy === "modified") {
        if (left.modifiedAt === null || right.modifiedAt === null) {
          if (left.modifiedAt !== right.modifiedAt) {
            return left.modifiedAt === null ? 1 : -1;
          }
        } else {
          comparison = left.modifiedAt - right.modifiedAt;
        }
      } else if (deferredSortBy === "type") {
        comparison = nameCollator.compare(
          left.extension || left.category,
          right.extension || right.category,
        );
      } else if (deferredSortBy === "safety") {
        comparison = Number(right.protected) - Number(left.protected);
      } else {
        comparison = nameCollator.compare(left.name, right.name);
      }

      if (comparison !== 0) {
        return deferredSortDirection === "asc" ? comparison : -comparison;
      }
      return deferredSortBy === "name"
        ? 0
        : nameCollator.compare(left.name, right.name);
    });

    const categories: Record<FileCategory, FileEntry[]> = {
      video: [],
      audio: [],
      image: [],
      document: [],
      other: [],
    };
    for (const file of sortedFiles) categories[file.category].push(file);
    return { all: sortedFiles, ...categories };
  }, [deferredSortBy, deferredSortDirection, files, nameCollator]);

  const visibleFiles = useMemo(() => {
    const categoryFiles =
      activeCategory === "all"
        ? sortedFilesByCategory.all
        : sortedFilesByCategory[activeCategory];
    const normalizedQuery = deferredQuery.trim().toLocaleLowerCase();
    if (!normalizedQuery) return categoryFiles;
    return categoryFiles.filter(
      (file) => {
        const indexedFile = searchIndex.get(file.path);
        return (
          indexedFile?.name.includes(normalizedQuery) ||
          indexedFile?.path.includes(normalizedQuery) ||
          false
        );
      },
    );
  }, [activeCategory, deferredQuery, searchIndex, sortedFilesByCategory]);

  const selectedFiles = useMemo(() => {
    const selected: FileEntry[] = [];
    for (const path of selectedPaths) {
      const file = filesByPath.get(path);
      if (file) selected.push(file);
    }
    return selected;
  }, [filesByPath, selectedPaths]);
  const selectedVolume = [...volumes]
    .sort((left, right) => right.mountPoint.length - left.mountPoint.length)
    .find((volume) => isPathOnVolume(rootPath, volume.mountPoint));
  const scanningVolume = activeScanRoot
    ? [...volumes]
        .sort((left, right) => right.mountPoint.length - left.mountPoint.length)
        .find((volume) => isPathOnVolume(activeScanRoot, volume.mountPoint))
    : undefined;
  const selectedProtectedCount = selectedFiles.reduce(
    (count, file) => count + Number(file.protected),
    0,
  );
  const { protectedCount, totalSize, mediaCount, mediaSize } = useMemo(() => {
    let protectedFiles = 0;
    let bytes = 0;
    let mediaFiles = 0;
    let mediaBytes = 0;
    for (const file of files) {
      bytes += file.sizeBytes;
      if (file.protected) protectedFiles += 1;
      if (file.category === "video" || file.category === "audio") {
        mediaFiles += 1;
        mediaBytes += file.sizeBytes;
      }
    }
    return {
      protectedCount: protectedFiles,
      totalSize: bytes,
      mediaCount: mediaFiles,
      mediaSize: mediaBytes,
    };
  }, [files]);

  function changeSortBy(nextSortBy: FileSort) {
    setSortBy(nextSortBy);
    setSortDirection(
      nextSortBy === "size" || nextSortBy === "modified" ? "desc" : "asc",
    );
  }

  function toggleSort(nextSortBy: FileSort) {
    if (sortBy === nextSortBy) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    changeSortBy(nextSortBy);
  }

  function applyScanResults(
    summaries: ScanSummary[],
    uniqueFiles: Map<string, FileEntry>,
  ) {
    const warnings: string[] = [];
    let skippedPaths = 0;
    for (const summary of summaries) {
      warnings.push(...summary.warnings);
      skippedPaths += summary.skippedPaths;
    }

    const nextFiles = Array.from(uniqueFiles.values());
    const root = summaries.map((summary) => summary.root).join(", ");
    setFiles(nextFiles);
    setSelectedPaths(new Set());
    setPreviewPath(null);
    setScanNotice({ root, skippedPaths, warnings });
    setNotice(
      `${nextFiles.length.toLocaleString()} files indexed${skippedPaths ? ` · ${skippedPaths.toLocaleString()} paths skipped` : ""}`,
    );
    setError("");
  }

  function collectScan(
    root: string,
    filesByPath: Map<string, FileEntry>,
    displayedFilesByPath = filesByPath,
  ) {
    let hasPendingFiles = false;
    const updateDisplayedFiles = () => {
      if (!hasPendingFiles) return;
      hasPendingFiles = false;
      setFiles(Array.from(displayedFilesByPath.values()));
    };
    const timer = window.setInterval(
      updateDisplayedFiles,
      FILE_LIST_REFRESH_INTERVAL_MS,
    );

    return scanDirectory(root, (batch) => {
      for (const file of batch.files) {
        filesByPath.set(file.path, file);
        displayedFilesByPath.set(file.path, file);
      }
      scanFileCountRef.current = batch.scannedFiles;
      hasPendingFiles = true;
    }).finally(() => {
      window.clearInterval(timer);
      updateDisplayedFiles();
    });
  }

  async function scanSelectedFolder() {
    if (!rootPath.trim()) {
      setError("Choose a folder to scan.");
      return;
    }
    setScanBusy(true);
    const scanRoot = rootPath.trim();
    setActiveScanRoot(scanRoot);
    scanFileCountRef.current = 0;
    setError("");
    setNotice("");
    let completed = false;
    try {
      const scannedFiles = new Map<string, FileEntry>();
      const summary = await collectScan(scanRoot, scannedFiles);
      applyScanResults([summary], scannedFiles);
      completed = true;
    } catch (reason) {
      setFiles(files);
      setError(`Could not scan this location: ${errorMessage(reason)}`);
    } finally {
      setScanBusy(false);
      setActiveScanRoot(null);
      if (!completed) scanFileCountRef.current = 0;
    }
  }

  async function scanAllStorage() {
    setScanBusy(true);
    scanFileCountRef.current = 0;
    setError("");
    setNotice("");
    let completed = false;
    try {
      const roots = await getSystemRoots();
      const summaries: ScanSummary[] = [];
      const scannedFiles = new Map<string, FileEntry>();
      const failures: string[] = [];
      for (const root of roots) {
        setActiveScanRoot(root);
        scanFileCountRef.current = 0;
        const rootFiles = new Map<string, FileEntry>();
        const displayedFiles = new Map(scannedFiles);
        try {
          summaries.push(await collectScan(root, rootFiles, displayedFiles));
          for (const file of rootFiles.values()) scannedFiles.set(file.path, file);
        } catch (reason) {
          setFiles(Array.from(scannedFiles.values()));
          failures.push(`${root}: ${errorMessage(reason)}`);
        }
      }
      if (summaries.length === 0) {
        throw new Error(failures.join(" · ") || "No storage locations were found.");
      }
      applyScanResults(summaries, scannedFiles);
      completed = true;
      if (failures.length) {
        setError(`Some locations could not be scanned: ${failures.join(" · ")}`);
      }
    } catch (reason) {
      setFiles(files);
      setError(`Could not scan storage: ${errorMessage(reason)}`);
    } finally {
      setScanBusy(false);
      setActiveScanRoot(null);
      if (!completed) scanFileCountRef.current = 0;
    }
  }

  function selectVolume(volume: StorageVolume) {
    setRootPath(volume.mountPoint);
    setNotice(
      `Selected ${volume.mountPoint}. Choose Scan folder to inspect its files.`,
    );
    setError("");
  }

  async function pickFolder() {
    try {
      const selectedDirectory = await chooseDirectory();
      if (selectedDirectory) setRootPath(selectedDirectory);
    } catch (reason) {
      setError(`Could not open the folder picker: ${errorMessage(reason)}`);
    }
  }

  function toggleSelected(path: string) {
    setSelectedPaths((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function toggleVisibleSelection() {
    const allVisibleSelected =
      visibleFiles.length > 0 &&
      selectedPaths.size >= visibleFiles.length &&
      visibleFiles.every((file) => selectedPaths.has(file.path));
    setSelectedPaths((current) => {
      const next = new Set(current);
      for (const file of visibleFiles) {
        if (allVisibleSelected) next.delete(file.path);
        else next.add(file.path);
      }
      return next;
    });
  }

  async function toggleProtection(file: FileEntry) {
    try {
      await setFileProtected(file.path, !file.protected);
      setFiles((current) =>
        current.map((item) =>
          item.path === file.path
            ? { ...item, protected: !item.protected }
            : item,
        ),
      );
      setNotice(
        file.protected
          ? `${file.name} can now be deleted.`
          : `${file.name} is protected from deletion.`,
      );
      setError("");
    } catch (reason) {
      setError(`Could not update protection: ${errorMessage(reason)}`);
    }
  }

  async function openItem(path: string, reveal: boolean) {
    try {
      await openFileLocation(path, reveal);
      setError("");
    } catch (reason) {
      setError(`Could not open this location: ${errorMessage(reason)}`);
    }
  }

  async function deleteSelected(method: DeleteMethod) {
    const deletableFiles = selectedFiles.filter((file) => !file.protected);
    if (deletableFiles.length === 0) {
      setError("Protected files cannot be deleted.");
      return;
    }

    setDeleteBusy(true);
    setError("");
    try {
      const result = await deleteFiles(
        deletableFiles.map((file) => file.path),
        method,
      );
      const deletedPaths = new Set(result.deleted);
      setFiles((current) => current.filter((file) => !deletedPaths.has(file.path)));
      setSelectedPaths((current) => {
        const next = new Set(current);
        for (const path of deletedPaths) next.delete(path);
        return next;
      });
      setDeleteDialogOpen(false);
      setNotice(
        `${result.deleted.length} file${result.deleted.length === 1 ? "" : "s"} ${
          method === "trash"
            ? "moved to Trash"
            : isAndroidRuntime()
              ? "sent to the folder provider for deletion"
              : "permanently deleted"
        }.`,
      );
      if (result.failed.length) {
        setError(
          `Some files could not be deleted: ${result.failed
            .map((item) => `${item.path}: ${item.error}`)
            .join(" · ")}`,
        );
      }
      if (deletedPaths.has(previewPath ?? "")) setPreviewPath(null);
    } catch (reason) {
      setError(`Deletion was not completed: ${errorMessage(reason)}`);
    } finally {
      setDeleteBusy(false);
    }
  }

  return {
    files,
    rootPath,
    hasAllFilesAccess,
    isCheckingAllFilesAccess,
    isRequestingAllFilesAccess,
    grantAllFilesAccess,
    setRootPath,
    volumes,
    volumesLoading,
    selectedVolumeMountPoint: selectedVolume?.mountPoint ?? null,
    scanningVolumeMountPoint: scanningVolume?.mountPoint ?? null,
    activeScanRoot,
    activeCategory,
    setActiveCategory,
    query,
    setQuery,
    sortBy,
    sortDirection,
    setSortBy: changeSortBy,
    toggleSort,
    isUpdating:
      deferredQuery !== query ||
      deferredSortBy !== sortBy ||
      deferredSortDirection !== sortDirection,
    selectedPaths,
    selectedFiles,
    selectedProtectedCount,
    categoryCounts,
    visibleFiles,
    previewFile,
    setPreviewPath,
    scanNotice,
    scanBusy,
    scanFileCountRef,
    error,
    setError,
    notice,
    setNotice,
    deleteDialogOpen,
    setDeleteDialogOpen,
    deleteBusy,
    protectedCount,
    totalSize,
    mediaCount,
    mediaSize,
    scanSelectedFolder,
    scanAllStorage,
    selectVolume,
    pickFolder,
    toggleSelected,
    toggleVisibleSelection,
    clearSelection: () => setSelectedPaths(new Set()),
    toggleProtection,
    openItem,
    deleteSelected,
  };
}
