# Assets & Sound Overrides

All UI assets are bundled locally (offline only, no network calls).

## Fonts (`assets/fonts/`)

- `Inter-Variable.ttf` (`OFL-Inter.txt`) — question text, headings, and buttons
- `JetBrainsMono-Variable.ttf` (`OFL-JetBrainsMono.txt`) — readouts, tiles, letter strip, status line
- `Orbitron-Variable.woff2` — main start-screen title (`HACKCEPTION`, weights 700–800)

## Audio Overrides (`assets/sfx/` and `assets/music/`)

By default, `renderer/audio.js` synthesizes minimal offline Web Audio tones (soft sine and
triangle oscillators). To override any sound with a recorded audio file, drop a file with the
matching name into the folders below. Missing files automatically fall back to synthesis.

### Sound effects (`assets/sfx/`)

Supported extensions (checked in priority order): `.ogg`, `.mp3`, `.wav`.

| File name | When it plays |
|---|---|
| `tick.(ogg\|mp3\|wav)` | Quiet tick when a button or keyboard shortcut is pressed (`yes`, `no`, `undo`, nav, etc.) |
| `hover.(ogg\|mp3\|wav)` | Cyber/PS-style "wooo" glide when changing highlight/hover on Main Menu or Category Select |
| `question.(ogg\|mp3\|wav)` | Subtle cyber prompt tone when a new question appears |
| `flip.(ogg\|mp3\|wav)` | Glassy card-flip chime played for each staggered win word tile reveal |
| `guess.(ogg\|mp3\|wav)` | Gentle rising tone during the orb's guessing contraction |
| `win.(ogg\|mp3\|wav)` | Soft resolve when the secret word is guessed |
| `lose.(ogg\|mp3\|wav)` | Soft falling tone when attempts run out |

### Ambient (`assets/music/`)

Supported extensions (checked in priority order): `.ogg`, `.mp3`.

| File name | When it plays |
|---|---|
| `ambient.(ogg\|mp3)` | Soft looping background tone (starts after first interaction; pauses when muted, hidden, or unfocused) |
