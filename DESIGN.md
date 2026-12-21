# DESIGN.md — Madame Orb's Parlor

A desktop UI for our Reverse Hangman engine. The player thinks of a secret word; a crystal ball
fortune teller ("Madame Orb") asks yes/no questions about its spelling and tries to guess it.

This file is the source of truth for the UI work. Read it fully before changing anything.

---

## 1. Non-negotiables

1. **The core logic stays in C++.** Question selection, word filtering, guessing and attempt
   counting all live in the existing C++ engine. The UI must NEVER re-implement or duplicate
   game logic. The UI only displays what the engine reports and sends the player's answers back.
2. **Do not change the guesser's behaviour.** Refactoring for I/O separation is fine. Changing
   which questions are asked or how guesses are chosen is not.
3. **The original terminal game must keep working** (default mode, no flags). It is our fallback.
4. **Offline only.** No CDN links, no web fonts from the internet, no network calls. Bundle all
   fonts, images and sounds locally.
5. **It must ship as a desktop app:** Windows `.exe` and Linux `AppImage`.
6. **No hangman art anywhere.** The hangman is removed from the UI. The attempt counter is
   shown with stars and cracks in the crystal ball (see section 6).

---

## 2. Tech stack

- **Engine:** existing C++ (CMake build), run as a child process ("sidecar").
- **Shell:** Electron (main process spawns the engine, renderer shows the UI).
- **UI:** plain HTML + CSS + JavaScript. No UI framework and no bundler. SVG for the ball and
  props, CSS animations for most motion, a `<canvas>` layer for particles and sparkles.
- **Packaging:** `electron-builder` with targets `AppImage` (Linux) and `portable` + `nsis` (Windows).
  The engine binary is bundled via `extraResources`.

### Repo layout

```
/engine            existing C++ code + CMakeLists.txt (+ new --json mode)
/engine/data       categories and word lists (unchanged)
/app
  package.json
  main.js          Electron main: spawns engine, relays messages
  preload.js       contextBridge API: window.orb.send(cmd), window.orb.onMessage(cb)
  /renderer
    index.html
    style.css
    app.js         screen state machine and rendering
    ball.js        crystal ball expressions and animation
    particles.js   canvas sparkles / confetti
    audio.js       sound manager
  /assets
    /fonts  /sfx  /music  /img
DESIGN.md
```

Security: `contextIsolation: true`, `nodeIntegration: false`. The renderer talks to the engine
only through the preload bridge.

---

## 3. Engine protocol (JSON Lines over stdin/stdout)

The engine gets a new flag: `--json`. In this mode it prints **one JSON object per line** to
stdout and reads **one JSON object per line** from stdin. It must flush stdout after every line
(Windows buffers aggressively). It also accepts `--data-dir <path>` so the app can point it at
the bundled data folder.

### UI to engine

```json
{"cmd":"list_categories"}
{"cmd":"list_words","category":"fruits"}
{"cmd":"start","category":"fruits"}
{"cmd":"answer","value":true}
{"cmd":"undo"}
{"cmd":"quit"}
```

### Engine to UI

```json
{"type":"categories","items":[{"name":"fruits","wordCount":20}]}
{"type":"words","category":"Fruits","items":["apple","apricot","banana"]}
{"type":"turn","kind":"question","text":"Does your word start with a vowel?",
 "attemptsLeft":8,"maxAttempts":9,"candidatesLeft":132,"pattern":"_ _ _ _ _ _",
 "hints":{"minLength":6,"maxLength":6,"fromStart":[null,null,null,null,null,null],
  "fromEnd":[null,null,null,null,null,null],"alwaysLetters":[],"neverLetters":["Q","X","Z"],
  "lean":[{"letter":"C","share":0.62},null,null,null,null,null]}}
{"type":"turn","kind":"guess","text":"Is your word BANANA?","guess":"banana",
 "attemptsLeft":3,"maxAttempts":9,"candidatesLeft":2,"pattern":"B _ N _ N _",
 "hints":{"minLength":6,"maxLength":6,"fromStart":["B",null,"N",null,"N",null],
  "fromEnd":["B",null,"N",null,"N",null],"alwaysLetters":["B","N"],"neverLetters":["C","D","F","G","H","J","K","L","M","P","Q","R","S","T","V","W","X","Y","Z"],
  "lean":[null,null,null,null,null,null]}}
{"type":"end","result":"won","attemptsUsed":6,"maxAttempts":9,"word":"banana"}
{"type":"end","result":"lost","attemptsUsed":9,"maxAttempts":9}
{"type":"end","result":"no_word_fits"}
{"type":"error","message":"Unknown category"}
```

Notes:
- `pattern` is whatever the engine has already deduced about the word's letters/length, with `_`
  for unknown. If the engine does not track this today, expose what it already knows (e.g. only
  the length) rather than inventing logic. It may be `null`.
- `candidatesLeft` is the number of words still consistent with the answers so far.
- `undo` replies with a fresh `turn` message reflecting the restored state.
- Clients must ignore unknown fields and treat `hints` as optional (it is display-only and may be `null` when the pool is empty).
- `hints.lean` is an optional, display-only array of `maxLength` entries (`{"letter":"C","share":0.62}` or `null`), showing the most frequent letter at each position from the start when its share of all surviving words is at least `0.34`, strictly ahead of second place, and below `1.0` (certain positions are already in `fromStart`). Clients must treat `lean` as optional.

---

## 4. Visual style

**Mood:** Akinator-like. Theatrical, mystical, playful, a little cocky. Never dark or grim.

**Look:** flat 2D cartoon with soft glow. Tent interior with drapes, a starfield and drifting
sparkles. The ball is the star of every screen.

**Palette (CSS variables):**

| Token | Hex | Use |
|---|---|---|
| `--midnight` | `#1b1035` | background |
| `--violet` | `#5b3a9e` | drapes, panels |
| `--gold` | `#f2c14e` | trim, stand, buttons, highlights |
| `--teal` | `#7be0d6` | ball glow, magic |
| `--cream` | `#fff3d6` | text |

**Fonts (bundle locally, SIL OFL):** Cinzel Decorative for titles, Nunito for body text.

**Motion principles:** everything breathes (ball bobs gently, glow pulses slowly, sparkles drift).
State changes ease over 200–400 ms. Respect `prefers-reduced-motion` by calming the particles.

---

## 5. Screens

1. **Menu:** title, ball in the center, buttons: Play, Dictionary, Rules, Exit.
2. **Category pick:** cards or gold plaques for each category (`wordCount` shown).
3. **Game:** the main screen (layout below).
4. **Result:** win or lose animation, then "Play again (same category)" and "Main menu".
5. **Dictionary and Rules:** simple parchment-style panels reusing the existing text.

### Game screen layout

```
+--------------------------------------------------+
|   ✦ ✦ ✦ ✦ ✦ ✦ ✦ ✧ ✧     attempt stars (top)       |
|                                                  |
|                ( CRYSTAL BALL )                  |
|               (  eyes + mouth  )                 |
|                ( in the fog    )                 |
|             [ ornate gold stand ]                |
|                                                  |
|    "Tell me... does your word start with a       |
|     vowel?"            (typewriter text)         |
|                                                  |
|         S  _  _  A  _  _    tile row (Wordle-ish)|
|                                                  |
|         [ YES ]   [ NO ]   [ UNDO ]   [ MENU ]   |
+--------------------------------------------------+
```

Keyboard: `Y` yes, `N` no, `U` undo, `Esc` back to menu. Buttons are large and clearly clickable.

---

## 6. Attempt counter (replaces hangman)

- **Stars:** a row of `maxAttempts` glowing stars at the top. One star dims and falls away for
  each attempt used.
- **Cracks:** when `attemptsLeft <= 3`, hairline cracks appear in the ball (one more per attempt).
  At 0 attempts the ball shatters (lose animation).
- Stars are the precise information; cracks are the drama. Both are driven only by
  `attemptsLeft` and `maxAttempts` from the engine.

---

## 7. Ball expression states

The ball has eyes and a mouth that appear in swirling fog. Mapping from engine data:

| State | Trigger | Look |
|---|---|---|
| `thinking` | waiting for engine / between turns (0.5–1 s artificial pause) | fog swirls, eyes glance sideways |
| `curious` | early game, `candidatesLeft` high | wide eyes, teal glow |
| `confident` | `candidatesLeft` small (≤ 10, tune it) | smirk, raised brow, gold-tinted glow |
| `nervous` | `attemptsLeft <= 3` | sweat drop, flickering glow, cracks |
| `guessing` | `kind == "guess"` | ball pulses, drumroll sound, eyes narrow |
| `triumph` | `result == "won"` | gold burst, confetti, happy eyes |
| `shocked` | `result == "lost"` | cracks spread, ball shatters into sparks |
| `confused` | `result == "no_word_fits"` | spiral eyes, "Did you answer something by mistake?" |

Expression changes are smooth (cross-fade or morph), never a hard swap.

---

## 8. Tile row and A-Z letter strip

- **Tile row:** Wordle-style row of 3D-flipping tiles (~400 ms `rotateX`), driven strictly by
  `pattern` and the optional `hints` object from each `turn` message:
  - When `pattern` is non-null, each slot renders as a gold tile for known letters or a dark tile
    with a faint `?` for `_`.
  - When `pattern` is `null` and `hints` is present, a length badge (`"5-9 letters"` or
    `"6 letters"`) appears above trimmed start tiles (`fromStart`), a `"..."` separator when
    `minLength != maxLength`, and trimmed end tiles (`fromEnd`). If no positional letters are
    known yet, the length badge is shown with faint `?` placeholder tiles.
  - When neither `pattern` nor `hints` is usable, the tile area hides cleanly without leaving a
    layout gap.
  - Only tiles whose state changed animate (flipping to gold when known, and flipping back on
    Undo). Under `prefers-reduced-motion`, flips degrade to simple opacity fades.
- **A-Z letter strip:** 26 display-only keys (2 rows of 13, non-interactive and non-focusable)
  below the tile row, hidden when `hints` is `null` or absent. `alwaysLetters` highlight in gold,
  `neverLetters` dim with strikethrough, and other letters stay neutral, transitioning smoothly
  and reversing on Undo. The visual grid is `aria-hidden="true"` with a screen-reader-only summary
  (e.g. `"Known letters: A, E. Ruled out: Q, Z."`).

---

## 9. Voice (text for Madame Orb)

Wrap the engine's question text in a short in-character prefix. Pick randomly, never the same
one twice in a row.

- Question prefixes: "Tell me...", "Hmm, the fog whispers...", "Now then...", "Let me peer closer...", "Answer me this..."
- Confident: "Ah... the fog is clearing. I am getting close."
- Guess intro: "I see it... I SEE IT!"
- Wrong guess: "Hmph! The spirits misled me this time."
- Win: "As the stars foretold!"
- Lose: "Impossible! Your word is cleverer than I thought."
- No word fits: "Hmm... did you answer something by mistake?"

The engine's actual question text is always shown in full. Never alter its meaning.

---

## 10. Sound

All local files in `/assets`, with a mute toggle and a volume slider.
Needed: ambient mystical loop, chime (YES), low thud (NO), drumroll (guess), sparkle burst (win),
glass crack + poof (lose), soft UI click. Audio starts only after the first user click.

---

## 11. Packaging

- Build the C++ engine per OS (Windows build on Windows, Linux build on Linux) and place the
  result under `app/resources/engine/` (`engine.exe` or `engine`), with `data/` beside it.
- `electron-builder` config: `extraResources` for the engine and data; targets AppImage (Linux)
  and portable + nsis (Windows).
- In production the main process resolves the engine path from `process.resourcesPath`.
- If the engine process exits unexpectedly, show a friendly error screen with a "Restart" button.

---

## 12. Build phases

0. Engine `--json` mode (C++ only, tested in the terminal, no UI)
1. Electron shell, background, static ball, full game loop working end to end with plain styling
2. Ball expression states and attempt stars and cracks
3. Tile row, result screens with win/lose animations
4. Sound, menu, category, rules and dictionary screens, polish
5. Packaging for AppImage and `.exe`

Finish and verify each phase before starting the next.

Note: in this repo the engine source lives in /src and /data at the repo root (not /engine).
The app finds the built engine via ENGINE_CONFIG in app/main.js. In section 3, `pattern` is
null whenever remaining candidates have mixed lengths; the UI must handle null gracefully.
