# Reverse Hangman

A cross-platform C++11 console game. You secretly think of **one word** from a category (**Fruits** or **Countries**). The computer finds it by asking yes/no questions about the word's spelling (length, vowels, letters, first letter) and by guessing words. You never type your word. Every computer turn (a question or a guess) costs 1 attempt (`MAX_ATTEMPTS = 9`). If the computer guesses right within 9 attempts, it wins; otherwise, you win.

## Folder layout

```
src/        game source (.h and .cpp)
test/       small module test programs (each has its own main)
data/       fruits.txt, countries.txt ("name,tier" per line, popularity order)
docs/       design notes and reference implementations
.vscode/    tasks.json (VS Code build tasks)
```

## Team and module boundaries

| Role | Module | Files | Boundary rule |
| --- | --- | --- | --- |
| 1 Algorithm & QC | AI & CLI | `src/config.h`, `src/ai.h/.cpp`, `src/main.cpp`, `test/test_ai.cpp` | AI never reads input or prints |
| 2 Word Bank | Categories & Words | `src/wordbank.h/.cpp`, `data/*.txt`, `test/test_wordbank.cpp` | Index contract: never re-sort loaded words |
| 3A Game Controller | Flow & Pool | `src/state.h/.cpp`, `src/controller.h/.cpp`, `test/test_controller.cpp` | Controller never uses `cout` or `cin` |
| 3B Input & History | Input & Undo | `src/input.h/.cpp`, `src/history.h/.cpp`, `test/test_input.cpp` | Input only reads (`getline`); History stores snapshots |
| 4 Interface | Console UI | `src/display.h/.cpp`, `test/test_display.cpp` | Display only prints; ASCII 78x30 layout |

## Build

Standard C++11 only, no external libraries.

- **Linux / macOS (`g++`):**
  ```sh
  g++ -std=c++11 -O2 -Wall -Wextra src/*.cpp -o game
  ```
- **Windows (MSYS2 UCRT64):**
  ```sh
  g++ -std=c++11 -O2 -Wall -Wextra -static src/*.cpp -o game.exe
  ```
- **Windows cross-build from Linux (MinGW-w64):**
  ```sh
  x86_64-w64-mingw32-g++ -std=c++11 -O2 -Wall -Wextra -static src/*.cpp -o game.exe
  ```
- **Clang (`clang++`):** replace `g++` with `clang++`:
  ```sh
  clang++ -std=c++11 -O2 -Wall -Wextra src/*.cpp -o game
  ```

> **VS Code:** press **Ctrl+Shift+B** to run the default build task in `.vscode/tasks.json`.

## Run and CLI options

```sh
./game                      # Linux / macOS
.\game.exe                  # Windows
```

The loader searches for `data/<category>.txt` next to the executable first (`<exe_dir>/data/`), then `./data/`, then `../data/`. If a file is missing, it falls back to a built-in list of 20 fruits with a warning.

Command-line flags:

```
--sim <category>   AI plays every word of <category> 5 times with different seeds and prints stats
--seed N           use a fixed random seed for repeatable games or simulations
--no-color         plain text mode without ANSI color escapes (also enabled when NO_COLOR is set)
--help             print usage help
```

Examples:
```sh
./game --sim fruits
./game --sim countries --seed 42
./game --no-color
```

## Build and run a module test

From the terminal (or VS Code **Terminal > Run Task > build test**):

```sh
g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_wordbank.cpp src/ai.cpp src/controller.cpp src/display.cpp src/history.cpp src/input.cpp src/state.cpp src/wordbank.cpp -o test_wordbank
./test_wordbank
```

Available tests in `test/`: `test_ai`, `test_wordbank`, `test_controller`, `test_display`, `test_input`.

## Game variety

The AI scores every question exactly like `docs/reference/main.py`. Two settings at the top of `src/ai.cpp` make each round different:

- `VARIETY_BAND = 0.20`: any question scoring within 20% of the best one may be asked. The AI first picks a random kind of question (length, vowels, letters, first letter), then a random question of that kind.
- `WIDE_GROUP_MAX = 13`: while 25+ words are left, first-letter questions may cover a range of up to 13 live initials ("Does your word start with E-P (E,F,G,H,I,J,K,L,M,N,O,P)?"). This gives many equally good opening questions while listing every letter clearly.

Set them to `0.0` and `5` to get the exact behaviour of the Python reference. Use `--seed N` to replay the same game.

## Adding a category

1. Create `data/<new_category>.txt` with up to 256 `word,tier` lines (`word` = single word, lowercase `a-z`; `tier` = `1`, `2`, or `3`, ordered by popularity within each tier).
2. Add one entry `{ "Display Name", "<new_category>.txt" }` to `categoryTable` in `src/wordbank.cpp`.
