import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  DeleteMethod,
  DeleteResult,
  ScanBatch,
  ScanSummary,
  StorageVolume,
} from "../types/files";

function requireDesktopRuntime(): void {
  if (isIOSRuntime()) {
    throw new Error(
      "Filesystem access is not implemented for iOS yet. Use the desktop build for filesystem features.",
    );
  }
  if (!isTauri()) {
    throw new Error(
      "Native filesystem access is unavailable in the browser. Run `npm run dev` to open the desktop app.",
    );
  }
}

export function isAndroidRuntime(): boolean {
  return /Android/i.test(navigator.userAgent);
}

function isIOSRuntime(): boolean {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export async function getHomeDirectory(): Promise<string> {
  requireDesktopRuntime();
  return invoke<string>("get_home_directory");
}

export async function checkAllFilesAccess(): Promise<boolean> {
  requireDesktopRuntime();
  return invoke<boolean>("check_all_files_access");
}

export async function requestAllFilesAccess(): Promise<boolean> {
  requireDesktopRuntime();
  return invoke<boolean>("request_all_files_access");
}

export async function hasInstallerTermsAcceptance(): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("has_installer_terms_acceptance");
}

export async function getStorageVolumes(): Promise<StorageVolume[]> {
  requireDesktopRuntime();
  return invoke<StorageVolume[]>("get_storage_volumes");
}

export async function getSystemRoots(): Promise<string[]> {
  requireDesktopRuntime();
  return invoke<string[]>("get_system_roots");
}

export async function scanDirectory(
  root: string,
  onBatch: (batch: ScanBatch) => void,
): Promise<ScanSummary> {
  requireDesktopRuntime();
  const channel = new Channel<ScanBatch>(onBatch);
  return invoke<ScanSummary>("scan_directory", { root, onBatch: channel });
}

export async function chooseDirectory(): Promise<string | null> {
  requireDesktopRuntime();
  if (isAndroidRuntime()) {
    return invoke<string | null>("pick_directory");
  }
  const result = await open({ directory: true, multiple: false });
  return typeof result === "string" ? result : null;
}

export async function setFileProtected(
  path: string,
  isProtected: boolean,
): Promise<void> {
  requireDesktopRuntime();
  return invoke<void>("set_protected", { path, protected: isProtected });
}

export async function openFileLocation(
  path: string,
  reveal: boolean,
): Promise<void> {
  requireDesktopRuntime();
  return invoke<void>("open_item", { path, reveal });
}

export async function deleteFiles(
  paths: string[],
  method: DeleteMethod,
): Promise<DeleteResult> {
  requireDesktopRuntime();
  return invoke<DeleteResult>("delete_files", { paths, method });
}
