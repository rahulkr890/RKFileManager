# Copilot instructions

## Build and verification commands

- `npm run dev` starts the Tauri desktop app. It requires the Rust toolchain and platform prerequisites; on Windows, use a Visual Studio Developer shell with MSVC and the Windows SDK initialized.
- `npm run dev:web` starts Vite in a browser. Native filesystem commands and the dialog plugin require the Tauri shell and are unavailable in this mode.
- `npm run build` runs TypeScript (`tsc`) and creates the Vite production bundle.
- `npm run tauri build` packages the installer for the current host OS.
- No JavaScript test or lint script is configured, and no tests are currently checked in. Rust tests can be run with `cargo test --manifest-path src-tauri/Cargo.toml`; filter to one test with `cargo test --manifest-path src-tauri/Cargo.toml <test_filter>`.

## Architecture

- `src/main.tsx` mounts the React app; `src/App.tsx` composes the page from `src/components/`.
- `src/hooks/useStorageExplorer.ts` owns inventory, scan, selection, protection, and deletion state. `src/services/storageApi.ts` is the frontend boundary for Tauri commands and the native folder picker. Keep components focused on presentation and route native calls through this service.
- `src/hooks/useTheme.ts` owns the persisted light/dark theme preference; theme presentation is defined in `src/App.css`.
- `ScanningVisualization` receives an elapsed-time-based progress estimate; the native scan command currently returns only its final inventory summary.
- Shared inventory models and category labels live in `src/types/files.ts`; file formatting helpers live in `src/lib/fileFormatters.ts`.
- `src-tauri/src/lib.rs` implements the native commands registered by the Tauri builder. It scans local paths, persists protected paths in the app data directory, and performs open/reveal and deletion operations. `src-tauri/src/main.rs` is the desktop entry point.
- `get_storage_volumes` enumerates mounted local volumes and capacity metadata with `sysinfo`; keep the serialized Rust fields aligned with the `StorageVolume` frontend type.
- Tauri plugin availability is cross-layer: a plugin used by the frontend must also be initialized in `src-tauri/src/lib.rs` and granted in `src-tauri/capabilities/default.json`.
- `src-tauri/tauri.conf.json` starts the frontend using `npm run dev:web`; its `devUrl` must match the port in `vite.config.ts`.

## Codebase conventions and invariants

- Keep all filesystem access in Rust commands; browser code should only call those commands through `storageApi.ts`. `isTauri()` guards native APIs and provides an actionable message for browser-only runs.
- Tauri command names use Rust `snake_case`. Serialized response structs use `serde(rename_all = "camelCase")`, so their TypeScript models use `camelCase`.
- File categories are defined on both sides of the bridge: keep Rust's `categorize` mapping in `src-tauri/src/lib.rs` consistent with the `FileCategory` type and labels in `src/types/files.ts`.
- Scan results are session-local; protected-file paths are persisted locally. Preserve this local-only behavior when extending storage or indexing.
- Protection is enforced in Rust before deletion; UI disabled states are not a security boundary. Protected items must never be deleted, whether the user selects Trash or permanent deletion.
- Keep media preview asset access aligned with the Tauri asset protocol configuration in `src-tauri/tauri.conf.json`.
