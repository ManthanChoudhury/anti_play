# Tic Tac Trio

A YouTube Playables-ready **3D Tic-Tac-Toe with a 3-piece twist**: each player gets only **3 marks** (`X` and `O`). Once all 3 are placed, you can no longer drop new marks—on your turn, you pick up one of your existing pieces and shift it (click or drag) to any empty square to line up 3 in a row.

## Features
- **Tactile 3D Tabletop**: Angled perspective ceramic board slab with extruded plinth edges, subtle mouse-tracking 3D tilt, sculpted recessed tile wells, glossy 3D `X`/`O` pieces, and tactile 3D buttons
- **Custom Player Names**: Name your players in **both** modes (**Your name** & **Computer name** in Vs Computer, or **Player 1** & **Player 2** in 2 Players)—saved automatically
- **Dancing Winner & Crying Loser Effects**: Animated crown-wearing winner mascot **dancing** with sparkles, shivering loser mascot **crying** streaming tears under a tiny rain cloud, plus dancing winning tiles and tearful losing tiles on the board (and shrugging tie mascots on draw!)
- **Modes & Smart AI**: **Vs Computer** (`Easy`, `Medium`, `Hard` alpha-beta Minimax with repetition awareness, play as `X` or `O`) and **2 Players** (local Pass & Play)
- **Rich Sound Effects**: Master-compressed procedural Web Audio synthesizer with ceramic tile clacks, pick-up pop, slide whoosh, UI ticks, upbeat **dancing win fanfare**, and playful **sad crying wah-wah** lose sound (zero external audio files)
- **3-Piece Shifting Twist**: Visual 3-pip reserve indicators, gentle lift cues in move phase, smooth FLIP glide animations, **both click-to-move and pointer drag-and-drop**, and threefold repetition draw detection
- **YouTube Playables SDK Ready**: `firstFrameReady()`, `gameReady()`, `isAudioEnabled()` / `onAudioEnabledChange()`, `onPause()` / `onResume()`, `loadData()` / `saveData()`, `sendScore()`, and `requestInterstitialAd()` at natural breaks—zero external network calls beyond the required Playables SDK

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
