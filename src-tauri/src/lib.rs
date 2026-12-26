#[cfg(not(target_os = "android"))]
use atomicwrites::{AtomicFile, OverwriteBehavior};
use serde::{Deserialize, Serialize};
use std::fs;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use std::path::Path;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use std::process::Command;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use std::time::UNIX_EPOCH;
#[cfg(not(target_os = "android"))]
use std::{collections::BTreeSet, env, io::Write, path::PathBuf};
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use sysinfo::Disks;
#[cfg(target_os = "android")]
use tauri::plugin::{Builder as PluginBuilder, PluginHandle};
use tauri::{AppHandle, Manager, ipc::Channel};
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use walkdir::WalkDir;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
const MAX_SCAN_WARNINGS: usize = 12;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
const SCAN_BATCH_SIZE: usize = 512;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct FileEntry {
    path: String,
    name: String,
    extension: String,
    size_bytes: u64,
    modified_at: Option<u128>,
    category: String,
    protected: bool,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanSummary {
    root: String,
    skipped_paths: usize,
    warnings: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanBatch {
    files: Vec<FileEntry>,
    scanned_files: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageVolume {
    mount_point: String,
    name: String,
    file_system: String,
    total_bytes: u64,
    available_bytes: u64,
    removable: bool,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum DeleteMethod {
    Trash,
    Permanent,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct DeleteFailure {
    path: String,
    error: String,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct DeleteResult {
    deleted: Vec<String>,
    failed: Vec<DeleteFailure>,
}

#[cfg(not(target_os = "android"))]
fn protected_store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Could not find the application data directory: {error}"))?;
    fs::create_dir_all(&app_data_dir)
        .map_err(|error| format!("Could not create the application data directory: {error}"))?;
    Ok(app_data_dir.join("protected-files.json"))
}

#[tauri::command]
fn has_installer_terms_acceptance(app: AppHandle) -> Result<bool, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Could not find the application data directory: {error}"))?;
    let acceptance_path = app_data_dir.join("terms-accepted-version");
    match fs::read_to_string(&acceptance_path) {
        Ok(version) => Ok(version.trim() == "1"),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(false),
        Err(error) => Err(format!(
            "Could not read installer terms acceptance: {error}"
        )),
    }
}

#[cfg(not(target_os = "android"))]
fn read_protected_paths(app: &AppHandle) -> Result<BTreeSet<String>, String> {
    let path = protected_store_path(app)?;
    if !path.exists() {
        return Ok(BTreeSet::new());
    }

    let contents = fs::read_to_string(&path)
        .map_err(|error| format!("Could not read protected-file settings: {error}"))?;
    serde_json::from_str(&contents)
        .map_err(|error| format!("Protected-file settings are invalid: {error}"))
}

#[cfg(not(target_os = "android"))]
fn write_protected_paths(app: &AppHandle, paths: &BTreeSet<String>) -> Result<(), String> {
    let path = protected_store_path(app)?;
    let contents = serde_json::to_string(paths)
        .map_err(|error| format!("Could not encode protected-file settings: {error}"))?;
    AtomicFile::new(&path, OverwriteBehavior::AllowOverwrite)
        .write(|file| file.write_all(contents.as_bytes()))
        .map_err(|error| format!("Could not save protected-file settings: {error}"))
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn categorize(extension: &str) -> &'static str {
    match extension {
        "mp4" | "m4v" | "mov" | "mkv" | "avi" | "webm" | "mpg" | "mpeg" | "wmv" | "flv" | "3gp"
        | "ts" => "video",
        "mp3" | "m4a" | "aac" | "wav" | "flac" | "ogg" | "opus" | "wma" | "aiff" | "mid"
        | "midi" => "audio",
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" | "tif" | "tiff" | "heic" | "heif"
        | "svg" | "avif" | "ico" => "image",
        "pdf" | "doc" | "docx" | "odt" | "rtf" | "txt" | "md" | "csv" | "xls" | "xlsx" | "ods"
        | "ppt" | "pptx" | "odp" | "epub" => "document",
        _ => "other",
    }
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn record_warning(warnings: &mut Vec<String>, path: Option<&Path>, error: &dyn std::fmt::Display) {
    if warnings.len() < MAX_SCAN_WARNINGS {
        let detail = match path {
            Some(path) => format!("{}: {error}", path.display()),
            None => error.to_string(),
        };
        warnings.push(detail);
    }
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn get_home_directory() -> Result<String, String> {
    let home = env::var_os("HOME")
        .or_else(|| env::var_os("USERPROFILE"))
        .map(PathBuf::from)
        .ok_or_else(|| "The operating system did not provide a home folder.".to_string())?;
    Ok(home.to_string_lossy().into_owned())
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn get_home_directory(app: AppHandle) -> Result<String, String> {
    let root: Option<String> =
        android_storage_call(&app, "getSelectedRoot", serde_json::json!({})).await?;
    Ok(root.unwrap_or_default())
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn check_all_files_access(app: AppHandle) -> Result<bool, String> {
    android_storage_call(&app, "checkAllFilesAccess", serde_json::json!({})).await
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn request_all_files_access(app: AppHandle) -> Result<bool, String> {
    android_storage_call(&app, "requestAllFilesAccess", serde_json::json!({})).await
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn check_all_files_access() -> Result<bool, String> {
    Ok(false)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn request_all_files_access() -> Result<bool, String> {
    Err("All-files access is only available in the Android app.".to_string())
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
#[tauri::command]
fn get_system_roots() -> Result<Vec<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let roots: Vec<String> = ('A'..='Z')
            .map(|letter| format!("{letter}:\\"))
            .filter(|root| Path::new(root).is_dir())
            .collect();
        if roots.is_empty() {
            return Err("No accessible storage volumes were found.".to_string());
        }
        Ok(roots)
    }

    #[cfg(not(target_os = "windows"))]
    {
        Ok(vec!["/".to_string()])
    }
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn get_system_roots(app: AppHandle) -> Result<Vec<String>, String> {
    android_storage_call(&app, "getSystemRoots", serde_json::json!({})).await
}

#[cfg(target_os = "ios")]
#[tauri::command]
fn get_system_roots() -> Result<Vec<String>, String> {
    Err(
        "System-wide directory scanning is unavailable on iOS. Use a platform document picker."
            .to_string(),
    )
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn list_storage_volumes() -> Result<Vec<StorageVolume>, String> {
    let disks = Disks::new_with_refreshed_list()
        .map_err(|error| format!("Could not retrieve storage volumes: {error}"))?;
    let mut volumes = Vec::new();
    for disk in &disks {
        if disk.total_space() > 0 {
            volumes.push(StorageVolume {
                mount_point: disk.mount_point().to_string_lossy().into_owned(),
                name: disk.name().to_string_lossy().trim().to_string(),
                file_system: disk.file_system().to_string_lossy().into_owned(),
                total_bytes: disk.total_space(),
                available_bytes: disk.available_space(),
                removable: disk.is_removable(),
            });
        }
    }
    volumes.sort_by(|left, right| {
        left.mount_point
            .to_lowercase()
            .cmp(&right.mount_point.to_lowercase())
    });
    if volumes.is_empty() {
        return Err("No mounted storage volumes were found.".to_string());
    }
    Ok(volumes)
}

#[tauri::command]
fn get_storage_volumes() -> Result<Vec<StorageVolume>, String> {
    #[cfg(target_os = "android")]
    {
        Ok(Vec::new())
    }
    #[cfg(target_os = "ios")]
    {
        return Err(
            "System-wide storage volumes are not available in this mobile build. Select an app-accessible folder instead."
                .to_string(),
        );
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    list_storage_volumes()
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn pick_directory(app: AppHandle) -> Result<Option<String>, String> {
    #[derive(Deserialize)]
    struct PickedDirectory {
        uri: Option<String>,
    }

    let result: PickedDirectory =
        android_storage_call(&app, "pickDirectory", serde_json::json!({})).await?;
    Ok(result.uri)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn pick_directory() -> Result<Option<String>, String> {
    Err("The mobile folder picker is only available on Android.".to_string())
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn scan_directory(
    app: AppHandle,
    root: String,
    on_batch: Channel<ScanBatch>,
) -> Result<ScanSummary, String> {
    android_storage_call(
        &app,
        "scanDirectory",
        serde_json::json!({ "root": root, "onBatch": on_batch }),
    )
    .await
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn scan_directory(
    app: AppHandle,
    root: String,
    on_batch: Channel<ScanBatch>,
) -> Result<ScanSummary, String> {
    tauri::async_runtime::spawn_blocking(move || scan_directory_blocking(app, root, on_batch))
        .await
        .map_err(|error| format!("The scan task failed: {error}"))?
}

#[cfg(not(target_os = "android"))]
fn scan_directory_blocking(
    app: AppHandle,
    root: String,
    on_batch: Channel<ScanBatch>,
) -> Result<ScanSummary, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (&app, &root, &on_batch);
        return Err(
            "System-wide directory scanning is unavailable in this mobile build. Use a platform document picker."
                .to_string(),
        );
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let input = PathBuf::from(&root);
        let root_path = input
            .canonicalize()
            .map_err(|error| format!("Could not access {}: {error}", input.display()))?;
        if !root_path.is_dir() {
            return Err(format!("{} is not a folder.", root_path.display()));
        }

        let protected_paths = read_protected_paths(&app)?;
        let mut files = Vec::with_capacity(SCAN_BATCH_SIZE);
        let mut file_count = 0;
        let mut skipped_paths = 0;
        let mut warnings = Vec::new();

        for result in WalkDir::new(&root_path).follow_links(false) {
            let entry = match result {
                Ok(entry) => entry,
                Err(error) => {
                    skipped_paths += 1;
                    record_warning(&mut warnings, error.path(), &error);
                    continue;
                }
            };
            if entry.depth() == 0 || !entry.file_type().is_file() {
                continue;
            }

            let metadata = match entry.metadata() {
                Ok(metadata) => metadata,
                Err(error) => {
                    skipped_paths += 1;
                    record_warning(&mut warnings, Some(entry.path()), &error);
                    continue;
                }
            };
            let path = entry.path().to_string_lossy().into_owned();
            let file_name = entry.file_name().to_string_lossy().into_owned();
            let extension = entry
                .path()
                .extension()
                .and_then(|value| value.to_str())
                .unwrap_or_default()
                .to_ascii_lowercase();
            let modified_at = metadata
                .modified()
                .ok()
                .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
                .map(|duration| duration.as_millis());

            files.push(FileEntry {
                protected: protected_paths.contains(&path),
                path,
                name: file_name,
                extension: extension.clone(),
                size_bytes: metadata.len(),
                modified_at,
                category: categorize(&extension).to_string(),
            });

            if files.len() >= SCAN_BATCH_SIZE {
                file_count += files.len();
                on_batch
                    .send(ScanBatch {
                        files: std::mem::replace(&mut files, Vec::with_capacity(SCAN_BATCH_SIZE)),
                        scanned_files: file_count,
                    })
                    .map_err(|error| format!("Could not send scan results: {error}"))?;
            }
        }

        if !files.is_empty() {
            file_count += files.len();
            on_batch
                .send(ScanBatch {
                    files,
                    scanned_files: file_count,
                })
                .map_err(|error| format!("Could not send scan results: {error}"))?;
        }

        Ok(ScanSummary {
            root: root_path.to_string_lossy().into_owned(),
            skipped_paths,
            warnings,
        })
    }
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn set_protected(app: AppHandle, path: String, protected: bool) -> Result<(), String> {
    android_storage_call(
        &app,
        "setProtected",
        serde_json::json!({ "path": path, "protected": protected }),
    )
    .await
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn set_protected(app: AppHandle, path: String, protected: bool) -> Result<(), String> {
    let input = PathBuf::from(&path);
    let metadata = fs::symlink_metadata(&input)
        .map_err(|error| format!("Could not inspect {}: {error}", input.display()))?;
    if !metadata.is_file() {
        return Err("Only regular files can be protected.".to_string());
    }
    let canonical = input
        .canonicalize()
        .map_err(|error| format!("Could not resolve {}: {error}", input.display()))?
        .to_string_lossy()
        .into_owned();
    let mut paths = read_protected_paths(&app)?;
    if protected {
        paths.insert(canonical);
    } else {
        paths.remove(&canonical);
    }
    write_protected_paths(&app, &paths)
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn delete_files(
    app: AppHandle,
    paths: Vec<String>,
    method: DeleteMethod,
) -> Result<DeleteResult, String> {
    android_storage_call(
        &app,
        "deleteFiles",
        serde_json::json!({ "paths": paths, "method": method }),
    )
    .await
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn delete_files(
    app: AppHandle,
    paths: Vec<String>,
    method: DeleteMethod,
) -> Result<DeleteResult, String> {
    if paths.is_empty() {
        return Err("Select at least one file to delete.".to_string());
    }

    let protected_paths = read_protected_paths(&app)?;
    let mut resolved = Vec::new();
    let mut unique_paths = BTreeSet::new();
    for path in paths {
        let input = PathBuf::from(&path);
        let metadata = fs::symlink_metadata(&input)
            .map_err(|error| format!("Could not inspect {}: {error}", input.display()))?;
        if !metadata.is_file() {
            return Err(format!("{} is not a regular file.", input.display()));
        }
        let canonical = input
            .canonicalize()
            .map_err(|error| format!("Could not resolve {}: {error}", input.display()))?;
        let canonical_text = canonical.to_string_lossy().into_owned();
        if protected_paths.contains(&canonical_text) {
            return Err(format!(
                "Protected files cannot be deleted: {}",
                canonical.display()
            ));
        }
        if unique_paths.insert(canonical_text) {
            resolved.push(canonical);
        }
    }

    let mut deleted = Vec::new();
    let mut failed = Vec::new();
    for path in resolved {
        let result = match method {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            DeleteMethod::Trash => trash::delete(&path).map_err(|error| error.to_string()),
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            DeleteMethod::Permanent => {
                fs::remove_file(&path).map_err(|error| error.to_string())
            }
            #[cfg(any(target_os = "android", target_os = "ios"))]
            _ => Err(
                "File deletion is not implemented for this mobile build. Use the platform document provider."
                    .to_string(),
            ),
        };
        match result {
            Ok(()) => deleted.push(path.to_string_lossy().into_owned()),
            Err(error) => failed.push(DeleteFailure {
                path: path.to_string_lossy().into_owned(),
                error,
            }),
        }
    }

    Ok(DeleteResult { deleted, failed })
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn open_item(app: AppHandle, path: String, reveal: bool) -> Result<(), String> {
    android_storage_call(
        &app,
        "openItem",
        serde_json::json!({ "path": path, "reveal": reveal }),
    )
    .await
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn open_item(path: String, reveal: bool) -> Result<(), String> {
    let item = PathBuf::from(&path);
    if !item.exists() {
        return Err(format!("{} no longer exists.", item.display()));
    }

    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = reveal;
        return Err(
            "Opening files is not implemented for this mobile build. Use the platform document provider."
                .to_string(),
        );
    }

    #[cfg(target_os = "windows")]
    let mut command = {
        let mut command = Command::new("explorer");
        if reveal {
            command.arg(format!("/select,{}", item.display()));
        } else {
            command.arg(&item);
        }
        command
    };

    #[cfg(target_os = "macos")]
    let mut command = {
        let mut command = Command::new("open");
        if reveal {
            command.arg("-R").arg(&item);
        } else {
            command.arg(&item);
        }
        command
    };

    #[cfg(all(
        unix,
        not(target_os = "macos"),
        not(target_os = "android"),
        not(target_os = "ios")
    ))]
    let mut command = {
        let target = if reveal {
            item.parent()
                .ok_or_else(|| "This file has no parent folder to reveal.".to_string())?
        } else {
            item.as_path()
        };
        let mut command = Command::new("xdg-open");
        command.arg(target);
        command
    };

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        command
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("Could not open {}: {error}", item.display()))
    }
}

#[cfg(target_os = "android")]
struct AndroidStorage(PluginHandle<tauri::Wry>);

#[cfg(target_os = "android")]
fn android_storage_plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    PluginBuilder::new("android-storage")
        .setup(|app, api| {
            let handle = api
                .register_android_plugin("io.filemanager.storageexplorer", "MobileStoragePlugin")?;
            app.manage(AndroidStorage(handle));
            Ok(())
        })
        .build()
}

#[cfg(target_os = "android")]
async fn android_storage_call<T: serde::de::DeserializeOwned>(
    app: &AppHandle,
    command: &str,
    payload: serde_json::Value,
) -> Result<T, String> {
    app.state::<AndroidStorage>()
        .0
        .run_mobile_plugin_async(command, payload)
        .await
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(android_storage_plugin());
    builder
        .invoke_handler(tauri::generate_handler![
            has_installer_terms_acceptance,
            get_home_directory,
            check_all_files_access,
            request_all_files_access,
            get_system_roots,
            get_storage_volumes,
            pick_directory,
            scan_directory,
            set_protected,
            delete_files,
            open_item
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
