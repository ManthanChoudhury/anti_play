# Tic Tac Trio

A YouTube Playables-ready **Tic-Tac-Toe with a 3-piece twist**: each player gets only **3 marks** (`X` and `O`). Once all 3 are placed, you can no longer drop new marks—on your turn, you pick up one of your existing pieces and shift it (click or drag) to any empty square to line up 3 in a row.

## Features
- **Modes**: **Vs Computer** (`Easy`, `Medium`, `Hard` AI with alpha-beta Minimax & repetition awareness) and **2 Players** (local Pass & Play)
- **Play as `X` (first) or `O` (second)** against the computer
- **3-piece shifting twist**: visual 3-pip reserve indicators, gentle lift cues in move phase, smooth FLIP slide animations, plus **both click-to-move and pointer drag-and-drop**
- **Threefold repetition draw detection** so matches never loop forever
- **Zero external assets**: inline SVG pieces, system rounded typography, and procedural Web Audio sound effects (no external network calls besides the required YouTube Playables SDK)
- **Responsive across aspect ratios**: desktop `16:9`, mobile portrait `9:16`, square `1:1`, and short landscape screens
- **YouTube Playables SDK integrated**:
  - `firstFrameReady()` & `gameReady()`
  - `isAudioEnabled()` & `onAudioEnabledChange()`
  - `onPause()` & `onResume()` (cleanly pauses AI timer, audio, and confetti)
  - `loadData()` & `saveData()` (compact JSON save with `localStorage` fallback locally)
  - `sendScore()` on CPU victories
  - `requestInterstitialAd()` at natural breaks between completed matches

## Local Development
```bash
npm install
npm run dev
```

## Build & Package for YouTube Playables
```bash
npm run package
```
This type-checks, runs the Vite production build (`dist/` with relative `./` asset paths), and creates `tic-tac-trio-playable.zip` with `index.html` at the archive root—ready to upload to the YouTube Playables Developer Portal and validate in the Playables Test Suite.
