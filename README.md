# RK FileStorage Explorer

RK FileStorage Explorer is a cross-platform desktop application for scanning and managing local files. It uses Tauri 2, React, and TypeScript. File scans remain local and do not upload file metadata.

## Features

- Scan a folder, home directory, or connected storage volume.
- Browse files with search, sorting, category filters, and media previews.
- Open files or reveal their containing folders.
- Protect files from accidental deletion.
- Move unprotected files to Trash or permanently delete them.
- Switch between light/dark themes and multiple languages.

## Requirements

Install the following before running the application:

- Node.js 20 LTS or newer
- npm
- Rust stable
- Visual Studio 2022 Build Tools with **Desktop development with C++** and a Windows 10/11 SDK on Windows
- macOS and Xcode for macOS/iOS builds
- Android Studio and Android SDK/NDK for Android builds

Verify Node and Rust:

```powershell
node --version
npm --version
rustc --version
cargo --version
```

## Run Locally on Windows

Open **Developer PowerShell for VS 2022**.

```powershell
# cd the folder where the repo is stored
cd E:\fileManager
npm install
npm run dev
```

If `cargo` is not found, add the Rust executable directory:

```powershell
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"
cargo --version
```

## Run Locally on macOS or Linux

```sh
cd /path/to/fileManager
npm install
npm run dev
```

On Ubuntu/Debian, install the common Tauri Linux dependencies first:

```sh
sudo apt update
sudo apt install -y build-essential curl wget file libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev
```

## Browser Preview

Start only the frontend:

```sh
npm run dev:web
```

Open `http://localhost:3000`.

Browser mode does not support native features such as filesystem scanning, the folder picker, media access, opening files, or deletion. Use `npm run dev` for the complete desktop application.

## Verify a Build

Run the frontend type-check and production bundle:

```sh
npm run build
```

Build and launch the desktop application:

```sh
npm run dev
```

Create an installable desktop package for the current operating system:

```sh
npm run build:desktop
```

Build artifacts are created by Tauri in `src-tauri/target/release/bundle`.

## Platform-Specific Builds

```sh
npm run build:mac
npm run build:android
npm run build:ios
```

Platform builds require the corresponding host and toolchain:

- Windows: Windows 10/11 with MSVC and a Windows SDK
- macOS: macOS with Xcode
- iOS: macOS with Xcode and Apple signing configuration
- Android: Android Studio, SDK, NDK, and Java development tools

Run builds for platforms sequentially with:

```sh
npm run build:all
```

Cross-platform builds cannot run from every operating system. Use a CI build matrix or the supported host for each target.

## Project Structure

```text
src/
  components/       React UI components
  hooks/            Application and storage state
  lib/              File formatting helpers
  services/         Tauri command wrappers
src-tauri/
  src/lib.rs        Native filesystem operations
  capabilities/     Tauri permissions
```

## Troubleshooting

### Port 3000 is unavailable

Stop the process currently using the port or update the port consistently in:

- `vite.config.ts`
- `src-tauri/tauri.conf.json`

### Cargo or Rust build fails on Windows

Launch a Developer PowerShell for VS 2022, install the Rust stable toolchain, and verify MSVC:

```powershell
rustup default stable
rustc --version
cargo --version
cl
```

### Native commands are unavailable

If an API reports that the browser is unsupported, stop the Vite server and run:

```sh
npm run dev
```

## Data and Deletion

Inventory results remain in memory for the current session. Protected file paths are stored locally for use across app restarts.

The app requires confirmation before deleting files. However, always review selected paths and retain backups. Protected items are blocked in the native Rust deletion commands, not only by the interface.

## License

Copyright (c) 2026 Rahul Kumar.

RK FileStorage Explorer is source-available software. Personal use, non-commercial use, educational use, and internal evaluation may use, copy, modify, and contribute to the software under the terms in [LICENSE.md](LICENSE.md).

Commercial use requires a paid annual commercial license. The standard annual commercial fee is USD 10,000 per year. Contact Rahul Kumar for commercial licensing.
