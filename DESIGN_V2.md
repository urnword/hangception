# DESIGN_V2.md — "Reader" (working title)

A restyle of the desktop UI. This file **supersedes** the visual and tone sections of DESIGN.md.
Anything not mentioned here is unchanged.

## 0. What changes and what doesn't

**Unchanged (do not touch):** sections 1, 2, 3, 11 and 12 of DESIGN.md. That means the
non-negotiables, the Electron + C++ sidecar stack, the JSON protocol (including `hints`),
packaging, and the engine itself. All game logic stays in C++.

**Superseded by this file:** the visual style, the attempt counter, the ball expressions, the
voice and the sound (sections 4, 6, 7, 9, 10), plus the visual part of sections 5 and 8.

**Removed from the UI:** Madame Orb, the ball's face and all expression art, cracks, shards,
stars, tent and drapes, gold ornaments, badges, sparkles, confetti, parchment panels.

**Kept (restyled):** the screen state machine, Undo handling, typewriter text, tile row and
A-Z strip logic, the F2 dev panel (not in packaged builds), reduced-motion support.

## 1. Concept

An AI that is trying to read your mind. It has no character and no face. The orb *is* its
attention. The core idea is that **the orb's order reflects how much the AI knows**:

- Start of game: a big, loose, restless cloud (every word is still possible).
- As candidates drop: the cloud tightens and calms.
- Few candidates left: a small, dense, bright sphere.

This is display-only. It is derived from `candidatesLeft` and never changes game logic.

## 2. Tone: restrained, not try-hard

Cyber-AI, not sci-fi cosplay. Allowed: one orb, a thin ring, monospace readouts, a lot of empty
space. **Not allowed:** scanlines, glitch text, HUD corner brackets, matrix code rain, neon
borders, glowing everything, fake terminal boot sequences, hexagon patterns, gradient mesh
backgrounds. If an element isn't carrying information or the focal point, remove it.

Rule of thumb: at any moment exactly one thing should be moving noticeably (the orb).

## 3. Palette (CSS variables)

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#070b12` | background (flat, no gradient, at most a very faint vignette) |
| `--surface` | `#0e1622` | tiles, panels |
| `--line` | `#1d2a3a` | hairlines, ring track |
| `--text` | `#d7e3ee` | main text |
| `--dim` | `#6b7f93` | secondary text |
| `--accent` | `#7be0d6` | orb, known letters, focus states |
| `--warn` | `#f2c14e` | low attempts and errors only |

One accent colour. No gold ornaments.

## 4. Typography (bundle locally, SIL OFL)

- Question text and buttons: **Inter** (or Nunito if Inter is a hassle), regular weight, large.
- Readouts, tiles, letter strip, status line: **JetBrains Mono** (or IBM Plex Mono).
- Remove Cinzel Decorative.

## 5. The orb (renderer/orb.js)

Rendered with WebGL (no libraries needed; if one is used, it must be bundled locally, with no
CDN) as a **particle sphere**: roughly 2,000 to 3,500 points on and around a sphere, slowly
rotating, displaced by noise, with additive blending and depth fade. A thin soft glow sits behind
it. Fall back to a Canvas 2D version if WebGL is unavailable. Pause rendering when the window is
hidden. Cap devicePixelRatio at 2. Idle CPU/GPU use must stay low.

Drive it with four values, all in the range 0 to 1, eased smoothly:

| Value | Meaning | Effect |
|---|---|---|
| `focus` | knowledge | 0 = wide diffuse cloud, noisy, dim; 1 = tight dense sphere, calm, bright |
| `energy` | activity | speed of rotation and noise movement |
| `speak` | voice amplitude | radial pulse of the whole orb (real audio level if TTS plays, otherwise a gentle simulated envelope while text types) |
| `strain` | danger | slight instability and the accent shifting toward `--warn` as attempts run out |

`focus` comes from `candidatesLeft`: let `start` = `candidatesLeft` on the first turn of the game,
then `focus = 1 - log(max(candidatesLeft,1)) / log(max(start,2))`, clamped to 0..1. With one
candidate left, focus is 1. `strain` rises when `attemptsLeft <= 3`.

### States

| State | Trigger | Orb behaviour |
|---|---|---|
| `idle` | menu | slow breathing, low energy, mid focus |
| `thinking` | pause before each new question (500-800 ms, display-only) | energy up, particles swirl faster, focus dips slightly |
| `asking` | question typing out | `speak` pulses with the text or voice |
| `waiting` | awaiting the player's answer | calm, small breathing, focus from candidates |
| `guessing` | `kind == "guess"` | the orb contracts to a tight bright core over about 1 s, holds, then relaxes |
| `win` | `result == "won"` | contracts to a bright point, then releases one clean expanding ring ripple, then calm |
| `lose` | `result == "lost"` | coherence drops: particles drift apart and dim, the attempt ring opens, orb ends as a faint loose cloud |
| `inconsistent` | `result == "no_word_fits"` | gentle flicker, orb stays loose; the Undo option is offered |

All transitions ease over 300-800 ms. Never a hard swap.

## 6. Attempts

A thin ring around the orb made of `maxAttempts` short arc segments (a hairline, not a thick
bar). Each used attempt turns its segment from `--accent` to `--line`. When `attemptsLeft <= 3`
the remaining segments shift to `--warn` and shimmer very subtly. Undo restores segments. This is
driven only by `attemptsLeft` and `maxAttempts`.

## 7. Layout

```
+--------------------------------------------------+
|                                                  |
|                  . ' ring ' .                    |
|                 (   O R B   )                    |
|                  ' . . . . '                     |
|                                                  |
|     Does your word start with a vowel?           |  <- question, Inter, large
|                                                  |
|            5-9 letters                           |  <- mono, dim
|             S _ _ _ ... E                        |  <- tiles (section 8)
|       a b c d e f g h i j k l m n o p q r s t    |  <- thin strip, tiny
|                                                  |
|        [Y] yes     [N] no     [U] undo           |  <- text buttons, key hints
|                                                  |
|   candidates 132 · attempts 8/9        [M] mute  |  <- one status line, dim mono
+--------------------------------------------------+
```

- Buttons are plain, with a thin outline or just text plus a key hint. They must still be
  clearly clickable (hover and press states).
- The status line can be toggled with the `I` key and is on by default.
- The orb takes about half of the vertical space. Lots of empty space is intentional.

## 8. Tile row and letter strip (logic unchanged, restyled)

Keep the existing pattern/hints logic and flip animations. Restyle: flat dark `--surface` tiles,
mono letters, known letters in `--accent`, unknown as a faint `?` or `_`. The A-Z strip becomes
small, light and low-contrast: always-letters in `--accent`, never-letters dimmed and struck
through. Still display-only.

## 9. Voice and copy

Short, dry and observant. An AI describing what it's doing, not a mystic. No exclamation marks
unless it wins. The engine's `text` always appears in full and unchanged.

- Before a question (random, no repeat): "", "Next.", "Narrowing down.", "Checking.", "One more thing."
  (empty is allowed, so not every question has a prefix)
- When candidates are few: "I'm close."
- Guess intro: "I think I have it."
- Wrong guess: "Wrong. Adjusting."
- Win: "Got it." followed by the word
- Lose: "I couldn't read it."
- no_word_fits: "Your answers don't match any word I know. Undo?"

Keep every line in renderer/voice.js so the team can edit wording in one place.

## 10. Sound (minimal)

Subtle and optional: a very soft low ambient tone, a quiet tick on answer, a gentle rising tone
when guessing, and a soft resolve on win and lose. Prefer real files in assets/sfx if available
(override system), with Web Audio synthesis as the fallback. Mute toggle on `M`, persisted. Nothing
plays before the first user interaction.

## 11. Optional: TTS (the orb "speaks")

Goal: the orb pulses with a real voice level when asking a question.

- **Pre-render, don't synthesize at runtime.** The engine asks a finite set of question strings.
  A dev script lists every distinct question text (read from the C++ source or run simulated
  games), and a tool under `/tools` generates one audio clip per text with a good TTS
  (offline Piper or an online service), saved as `assets/voice/<hash>.ogg` with a
  `manifest.json` mapping text to file. The app never calls the network.
- **Playback:** `audio.js` plays the clip through Web Audio with an AnalyserNode and feeds the
  level into `speak`. The typewriter timing follows the clip length.
- **Fallback:** if a clip is missing, use `speechSynthesis` if a voice exists, otherwise stay
  silent and use a simulated envelope. Never block the game waiting for voice.
- A voice toggle (`V` key) is separate from the effects mute. Default off for the first launch
  is acceptable.
- Linux note: `speechSynthesis` is unreliable in AppImage builds, which is another reason to
  pre-render clips.

## 12. Build phases (V2)

- **R1:** replace the visuals. New orb with focus mapping, new palette and type, layout,
  restyled tiles and strip, removal of the old character art and effects.
- **R2:** attempt ring, win/lose/inconsistent orb behaviours, status line.
- **R3:** voice copy, sound, optional TTS.
- **R4:** menu, rules and dictionary screens in the new style, transitions, then packaging
  (DESIGN.md Phase 5).
