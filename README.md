# Reverse Hangman

A C++ console game. The player secretly thinks of one word from a word list. The computer finds it by
asking yes/no questions about the word (length, vowels, letters, first letter) and by guessing.
Every computer turn (a question or a guess) costs 1 attempt. `MAX_ATTEMPTS = 9`.

## Team and files

| Role | Owner | Files |
| --- | --- | --- |
| 1 Algorithm & QC | _name_ | `src/config.h`, `src/ai.h`, `src/ai.cpp`, `src/main.cpp`, `tests/test_ai.cpp` |
| 2 Word Bank | _name_ | `src/wordbank.h/.cpp`, `data/words.txt`, `tests/test_wordbank.cpp` |
| 3A Game Controller | _name_ | `src/state.h/.cpp`, `src/controller.h/.cpp`, `tests/test_controller.cpp` |
| 3B Input & History | _name_ | `src/input.h/.cpp`, `src/history.h/.cpp`, `tests/test_input.cpp` |
| 4 Interface | _name_ | `src/display.h/.cpp`, `tests/test_display.cpp` |

**Only edit your own files.** Need a different function name or parameters? Ask Member 1 first.

## Folder layout

```
src/        the game (every .h and .cpp)
tests/      small test programs, one per module (each has its own main)
data/       words.txt  (one "name,tier" per line, the order is final)
docs/       module guides + your pseudocode and flowcharts (docs/pseudocode/)
.vscode/    tasks.json  (the Build button)
```

## Build and run

VS Code: press **Ctrl+Shift+B**, then run the game in the terminal.

| | Windows (PowerShell) | Linux / Mac |
| --- | --- | --- |
| Run | `.\game` | `./game` |

Without VS Code:
```
g++ -std=c++11 -Wall src/main.cpp src/ai.cpp src/controller.cpp src/display.cpp src/history.cpp src/input.cpp src/state.cpp src/wordbank.cpp -o game
```

Run the game from the **repo folder** (so `data/words.txt` is found). If the file is missing, the built-in word list is used.

## Build a test

VS Code: **Terminal > Run Task > build test**, type the test name (for example `test_wordbank`), then run it:
```
.\test_wordbank        (Windows)
./test_wordbank        (Linux / Mac)
```

## Rules

1. **Index contract:** a word is its position in the word bank. Never re-sort.
2. Arrays are shared between functions. Single variables are copied.
3. Input only reads. Display only prints. The controller runs the flow but never uses `cout`/`cin`. The AI never reads or prints.
4. Plain C++ only: `int`, `bool`, `char`, `string`, plain arrays, global variables. No classes or vectors.
5. Only push code that **compiles**.
6. Stuck for 30 minutes? Message the leader.

## Daily Git routine

```
git pull                    # before you start
# ...work in your own files...
git add .
git commit -m "Add countVowels"
git push
```

## Phases

| Phase | Weeks | Goal |
| --- | --- | --- |
| 0 | 1 | Scaffold builds. Pseudocode and flowcharts written. |
| 1 | 2-3 | Basic game playable with the dummy AI. Functions tagged **P1**. |
| 2 | 3-5 | Real AI replaces the dummy. |
| 3 | 5-6 | Full features. Functions tagged **P3**. |
| 4 | 7-8 | Testing, polish, report. Week 8 is the buffer. |

Every `TODO (P1)` / `TODO (P3)` comment in the code says which phase a function belongs to.
