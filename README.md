# Hangception x Hackception

A Reverse Hangman word-guessing game built on a modular C++11 engine. Taking cues from **Akinator** and **Wordle**, it flips classic word-guessing on its head: you silently pick a secret word from a category, and the engine works to deduce it through yes/no spelling questions (word length, vowels, repeated letters, starting letters) and direct word guesses.

You never type your secret word. Every computer turn—whether a question or a guess—costs 1 attempt (`MAX_ATTEMPTS = 9`). If the engine nails your word within 9 attempts, it wins; outlast all 9 attempts, and you win.

## Two Modes, One Engine

Both modes are driven by the exact same compiled C++11 binary:

- **Hangception (Terminal Mode):** Run the binary directly for a lightweight, cross-platform console interface with zero external runtime dependencies.
- **Hackception (Desktop UI Mode):** An offline Electron desktop app (`app/`) that pairs the C++ engine with a reactive particle orb, Wordle-style letter tiles, and an A–Z elimination strip. The UI communicates with the native binary over line-delimited JSON (`--json`) so 100% of game rules, word filtering, undo history, and scoring stay in C++.

## Categories

Ten word-bank categories are included under `data/`:

- Fruits
- Countries
- Animals
- Food & Drinks
- Jobs
- Sports
- Vegetables
- Tech Brands
- Vehicle Brands
- Apps & Websites

## Folder Layout

```
src/        Modular C++11 game engine (.h and .cpp)
app/        Hackception Electron desktop frontend (HTML, CSS, JS, assets, packaging scripts)
data/       Category word lists ("name,tier" per line, ordered by popularity)
test/       Standalone module test programs and UI unit tests
docs/       Project documentation and reference implementations
.vscode/    VS Code build tasks (tasks.json)
```

## Team and Module Boundaries

| Role | Module | Files | Boundary rule |
| --- | --- | --- | --- |
| 1 Algorithm & QC | AI, CLI & JSON Mode | `src/config.h`, `src/ai_config.h`, `src/ai.h/.cpp`, `src/json_mode.h/.cpp`, `src/main.cpp`, `test/test_ai.cpp`, `test/test_hints.cpp` | AI never reads input or prints |
| 2 Word Bank | Categories & Words | `src/wordbank.h/.cpp`, `data/*.txt`, `test/test_wordbank.cpp` | Index contract: never re-sort loaded words |
| 3A Game Controller | Flow & Pool | `src/state.h/.cpp`, `src/controller.h/.cpp`, `test/test_controller.cpp` | Controller never uses `cout` or `cin` |
| 3B Input & History | Input & Undo | `src/input.h/.cpp`, `src/history.h/.cpp`, `test/test_input.cpp` | Input only reads (`getline`); History stores snapshots |
| 4 Interface | Console UI | `src/display.h/.cpp`, `test/test_display.cpp` | Display only prints; ASCII 78x30 layout |

## Build and Run (Terminal Mode — Hangception)

Standard C++11 only, no external runtime libraries required.

- **Linux / macOS (`g++`):**
  ```sh
  g++ -std=c++11 -O2 -Wall -Wextra src/*.cpp -o game
  ./game
  ```
- **Clang (`clang++`):**
  ```sh
  clang++ -std=c++11 -O2 -Wall -Wextra src/*.cpp -o game
  ./game
  ```
- **Windows (MSYS2 UCRT64):**
  ```sh
  g++ -std=c++11 -O2 -Wall -Wextra -static src/*.cpp -o game.exe
  .\game.exe
  ```
- **Windows cross-build from Linux (MinGW-w64):**
  ```sh
  x86_64-w64-mingw32-g++ -std=c++11 -O2 -Wall -Wextra -static src/*.cpp -o game.exe
  ```
- **CMake:**
  ```sh
  cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
  cmake --build build --config Release
  ```

> **VS Code:** press **Ctrl+Shift+B** to run the default build task in `.vscode/tasks.json`.

The word-bank loader searches `--data-dir` (if provided), then `<exe_dir>/data/`, `./data/`, and `../data/`. If a category file is missing, it falls back to a built-in list of 20 fruits with a warning.

### CLI Options

```
--json              run the JSON Lines stdin/stdout protocol (used by Hackception desktop UI)
--data-dir <path>   override the directory containing category word lists
--sim <category>    AI plays every word of <category> 5 times with different seeds and prints stats
--seed N            use a fixed random seed for repeatable games or simulations
--no-color          plain text mode without ANSI color escapes (also enabled when NO_COLOR is set)
--help              print usage help
```

Examples:
```sh
./game --sim fruits
./game --sim countries --seed 42
./game --no-color
```

## Run and Package (Desktop UI — Hackception)

Requires **Node.js v20+** and a C++11 compiler (`g++`, `clang++`, or MSVC).

```sh
cd app
npm ci
npm run stage:engine
npm start
```

For full Linux (`AppImage`) and Windows (`portable` / `nsis` `.exe`) packaging instructions, see [BUILD.md](BUILD.md).

## Module Tests

Compile and run any C++ module test from the repository root (or via VS Code **Terminal > Run Task > build test**):

```sh
g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_wordbank.cpp src/ai.cpp src/controller.cpp src/display.cpp src/history.cpp src/input.cpp src/state.cpp src/wordbank.cpp -o test_wordbank
./test_wordbank
```

Available C++ tests in `test/`: `test_ai`, `test_wordbank`, `test_controller`, `test_display`, `test_input`, `test_hints`.

To run the desktop helper test:
```sh
node test/test_wordinfo.js
```

## Engine Tuning & Variety

Each turn, the engine scores candidate yes/no questions by split quality, tier separation, cooldown, and urgency. Key settings:

- `VARIETY_BAND = 0.20` (`src/ai.cpp`): any question scoring within 20% of the top score can be selected, keeping rounds fresh. Set to `0.0` for strictly deterministic ties, or use `--seed N` to replay a round.
- `ENABLE_WIDE_RANGE_QUESTION` (`src/ai_config.h`, default `0`): compile-time flag controlling whether wide-range first-letter questions (up to `WIDE_GROUP_MAX = 13` initials when 25+ words remain) are enabled. Override with `-DENABLE_WIDE_RANGE_QUESTION=1`.

## Adding a Category

1. Create `data/<new_category>.txt` with up to 256 `word,tier` lines (`word` = single lowercase `a-z` word; `tier` = `1`, `2`, or `3`, ordered by popularity within each tier).
2. Add one `{ "Display Name", "<new_category>.txt" }` entry to `categoryTable` in `src/wordbank.cpp`.
