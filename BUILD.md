# Building & Packaging Hackception

Each desktop target is built on its own operating system (Linux builds the `AppImage`; Windows
builds the `portable` and `nsis` `.exe` installers).

The Electron shell bundles the native C++ engine (`game` or `game.exe`) and the `data/` word lists
under `resources/engine/`.

---

## Prerequisites

### Common
- **Node.js:** v20 LTS or newer (v22 LTS recommended) with `npm`
- **Git:** to clone the repository

### Linux (`AppImage`, x64)
- **C++11 compiler:** `g++` (GCC 7+) or `clang++`
- **CMake:** 3.14+ (optional — `stage:engine` uses CMake when available and falls back to `g++`)
- **FUSE** (optional, to run AppImages directly without `--appimage-extract-and-run`): `libfuse2`

Example on Ubuntu / Debian:
```sh
sudo apt update
sudo apt install build-essential cmake
```

Example on Fedora:
```sh
sudo dnf install gcc-c++ cmake
```

### Windows (`portable` + `nsis`, x64)
- **Node.js:** v20 LTS or newer (v22 LTS recommended) with `npm` on `PATH`
- **CMake:** 3.14+ on `PATH`, **and** either:
  - **Visual Studio 2022 / Build Tools for Visual Studio** with the **"Desktop development with C++"** workload — linked with static CRT (`/MT`), **or**
  - **MSYS2 MinGW-w64 (UCRT64)** with `g++` on `PATH` (e.g. `C:\msys64\ucrt64\bin`) — linked with `-static` so no extra MinGW DLLs are required.

Verify the required tools are visible on `PATH` before building:
```powershell
node --version
npm --version
cmake --version   # optional if using g++ directly
g++ --version     # required if not using MSVC via CMake
```

---

## 1. Install Electron Dependencies

From the repository root:

```sh
cd app
npm ci
```

(Or `npm install` if you do not have a lockfile match.)

---

## 2. Build for Linux (`AppImage`)

Run on a Linux x64 machine from `app/`:

```sh
npm run dist:linux
```

What this runs:
1. `npm run stage:engine` (`node scripts/stage-engine.js`): builds the C++ engine for Linux
   (using `cmake` if installed, otherwise `g++ -std=c++11 -O2 -Wall -Wextra`), prints the compiler
   used and the full path of the binary produced, copies `game` into
   `app/resources/engine/game` with mode `0755`, and copies `data/` into `app/resources/engine/data/`.
   Fails immediately with a non-zero exit code if no compiler is found or the build fails.
2. `node scripts/verify-engine.js --platform linux`: confirms `app/resources/engine/game` exists
   and is non-empty, and that `data/` contains every category file declared in `src/wordbank.cpp`.
3. `electron-builder --linux AppImage --x64`: packages the app and runs `scripts/after-pack.js`,
   which confirms the same files exist inside the packed `resources/engine/`, prints the file list,
   and ensures `resources/engine/game` keeps its executable bit (`0755`).

**Output artifact:**
- `app/dist/Hackception-0.1.0-linux-x86_64.AppImage`

### Manual C++ engine build on Linux (optional)

If you prefer to build the engine yourself with CMake before packaging:

```sh
# From the repository root:
cmake -S . -B build-release -DCMAKE_BUILD_TYPE=Release
cmake --build build-release --config Release
cd app
node scripts/stage-engine.js --skip-build
npx electron-builder --linux AppImage --x64
```

### Running the AppImage on Linux

```sh
chmod +x app/dist/Hackception-0.1.0-linux-x86_64.AppImage
./app/dist/Hackception-0.1.0-linux-x86_64.AppImage
```

> **Note (Ubuntu 24.04 & restricted user namespaces):** Some Linux distributions restrict
> unprivileged user namespaces via AppArmor, which prevents Chromium's SUID/namespace sandbox from
> starting inside an AppImage. On those systems, launch with `--no-sandbox`:
>
> ```sh
> ./Hackception-0.1.0-linux-x86_64.AppImage --no-sandbox
> ```
>
> The game and bundled C++ engine work normally with `--no-sandbox`.

---

## 3. Build for Windows (`portable` + `nsis`)

Run on a Windows x64 machine (PowerShell or Command Prompt) in order:

```powershell
# 1. Install Electron dependencies
cd app
npm ci

# 2. Build, verify, and package both portable and NSIS executables
npm run dist:win
```

What `npm run dist:win` runs (stopping immediately on any failure):
1. `npm run stage:engine` (`node scripts/stage-engine.js`): builds `game.exe` statically
   (via CMake with `-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded` for MSVC, or falling back to
   `g++ -std=c++11 -O2 -Wall -Wextra -static` for MinGW so no runtime DLLs are needed), prints
   the compiler used and the full path of `game.exe`, copies it into
   `app\resources\engine\game.exe`, and copies `data\` into `app\resources\engine\data\`.
   If no compiler is found or the build fails, the script exits non-zero and packaging does not run.
2. `node scripts/verify-engine.js --platform win`: confirms `app\resources\engine\game.exe` exists
   and is non-empty, and that `data\` contains every category file declared in `src\wordbank.cpp`.
3. `electron-builder --win portable nsis --x64`: packages both targets and runs
   `scripts/after-pack.js`, which verifies the same files exist inside the packed
   `resources\engine\` directory and prints the list of files found.

To re-verify the staged engine directory on its own:
```powershell
npm run verify:engine -- --platform win
```

**Output artifacts:**
- `app\dist\Hackception-0.1.0-win-x64-setup.exe` (NSIS installer — **recommended for demos**)
- `app\dist\Hackception-0.1.0-win-x64-portable.exe` (standalone portable build)

> **Note (Windows Defender & unsigned executables):**
> The packaged Windows builds are not code-signed, and Windows Defender may flag or quarantine
> an unsigned native binary (`game.exe`). The **portable** build re-extracts the app and
> `resources\engine\game.exe` into a new `%TEMP%` folder on every launch, which increases the
> chance of a false-positive quarantine or slow startup. For demos, **use the NSIS installer**
> (`Hackception-0.1.0-win-x64-setup.exe`), which installs once to
> `%LOCALAPPDATA%\Programs\Hackception`.
>
> If the app shows **"Engine Binary Not Found"** after launch or `game.exe` disappears:
> 1. Open **Windows Security** → **Virus & threat protection** → **Protection history**.
> 2. Look for a recent blocked or quarantined entry referencing `game.exe` or `Hackception`.
> 3. If it is your build, select the entry and review/restore it (or add an exclusion for the
>    installed folder `%LOCALAPPDATA%\Programs\Hackception` during the demo).

### Manual C++ engine build on Windows (optional)

With CMake + MSVC (static CRT):
```powershell
# From the repository root:
cmake -S . -B build-release -DCMAKE_POLICY_DEFAULT_CMP0091=NEW -DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded
cmake --build build-release --config Release
cd app
node scripts/stage-engine.js --skip-build
node scripts/verify-engine.js --platform win
npx electron-builder --win portable nsis --x64
```

With MSYS2 MinGW-w64 (static):
```powershell
# From the repository root:
g++ -std=c++11 -O2 -Wall -Wextra -static src/*.cpp -o game.exe
cd app
node scripts/stage-engine.js --skip-build
node scripts/verify-engine.js --platform win
npx electron-builder --win portable nsis --x64
```

---

## 4. App Icons

Pre-generated icons live in `app/assets/icons/`:
- `app/assets/icons/icon.png` (512×512 PNG, Linux & window icon)
- `app/assets/icons/icon.ico` (multi-size ICO: 16–256 px, Windows icon)

To regenerate both icons from scratch (zero dependencies):

```sh
cd app
npm run icons
```

---

## 5. Packaged Build Security & Runtime Checks

- DevTools (`webPreferences.devTools`) and the `F2` dev preview panel are disabled when
  `app.isPackaged` is `true`.
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and strict local-only CSP
  remain enforced.
- Single-instance lock prevents multiple windows from opening simultaneously; launching a second
  instance focuses the existing window.
- If the bundled engine binary is missing or fails to launch, the error screen displays the exact
  expected engine path (`<resourcesPath>/engine/game` or `game.exe`).

---

## 6. Compile-time AI options

`src/ai_config.h` defines `ENABLE_WIDE_RANGE_QUESTION` (default `0`), which controls whether the
AI may ask wide-range first-letter questions (e.g. `"Does your word start with E-P (E,F,G,H,I,J,K,L,M,N,O,P)?"`).
This setting exists only at compile time.

You can change the default in `src/ai_config.h` or override it with `-D` when compiling:

**With `g++` (Linux / macOS):**
```sh
g++ -std=c++11 -O2 -Wall -Wextra -DENABLE_WIDE_RANGE_QUESTION=0 src/*.cpp -o game
g++ -std=c++11 -O2 -Wall -Wextra -DENABLE_WIDE_RANGE_QUESTION=1 src/*.cpp -o game
```

**With `g++` (Windows MSYS2 MinGW-w64, static):**
```powershell
g++ -std=c++11 -O2 -Wall -Wextra -static -DENABLE_WIDE_RANGE_QUESTION=0 src/*.cpp -o game.exe
```

**With CMake:**
```sh
cmake -S . -B build-release -DCMAKE_BUILD_TYPE=Release -DENABLE_WIDE_RANGE_QUESTION=0
cmake --build build-release --config Release
```

After changing the flag or editing `src/ai_config.h`, rebuild and re-stage the engine so the
Electron app picks up the new binary:

```sh
cd app
node scripts/stage-engine.js --skip-build   # stages the manual build above
# or, after editing src/ai_config.h directly:
npm run stage:engine
```
