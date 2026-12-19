# Architecture

ChessWise is a static single-page app. There is no server. The chess engine, the coach, and
your saved progress all live in the browser tab. This document covers how the pieces fit
together so you can find your way around before changing anything.

## Overview

```text
                ┌──────────────────────────── main thread ─────────────────────────────┐
                │                                                                      │
  URL ─────────▶│  app/router ──▶ features/{play, puzzles, openings, review} pages     │
                │                       │            │               │                 │
                │                       ▼            ▼               ▼                 │
                │            components/board   features/coach   lib/progress ──▶ localStorage
                │              (chess.js)         (chess.js)                           │
                │                       │            ▲                                 │
                │                       ▼            │                                 │
                │                     engine/ (EngineApi, classify, levels)            │
                └───────────────────────────────│──────────────────────────────────────┘
                                                │ postMessage (UCI text)
                                    ┌───────────▼───────────┐
                                    │ Web Worker            │
                                    │ Stockfish 19 lite     │
                                    │ (single-thread WASM)  │
                                    └───────────────────────┘
```

Each layer depends only on the layers below it:

- **Feature pages** compose the board, the engine, the coach, and progress.
- **The coach** reads engine results and positions. It never talks to the worker directly.
- **The engine** knows nothing about React, except for an optional hook.
- **The board** knows nothing about the engine. It renders a FEN and reports legal moves.

## Modules

### `src/app`

`router.tsx` defines the routes with `createBrowserRouter`. Every page is loaded with
`React.lazy`, so the first visit downloads only the shell and the landing page. Visiting
`/play` pulls in chess.js, the board, and the engine glue. `AppLayout.tsx` renders the header,
footer, and an `<Outlet />`.

Routes: `/`, `/play`, `/puzzles`, `/openings`, `/review`, `/about`, and a catch-all 404.
Netlify rewrites every path to `index.html` (see `netlify.toml`) so deep links work.

### `src/components/board`

`<Board />` is a fully controlled chessboard. Its public contract is in `types.ts`:

- **Input:** `fen`, `orientation`, `movable` (which colors the user may move), plus
  `highlights` and `arrows` for coach and review overlays.
- **Output:** `onMove({ from, to, promotion })`, which fires only for legal moves. The board
  works out legal moves itself from the FEN using chess.js.
- You can move by dragging or by clicking two squares. Promotion uses the board's own picker.

Since the board holds no game state, every feature owns its own `Chess` instance and passes
the resulting FEN down.

### `src/engine`

This layer wraps Stockfish in a Web Worker. Feature code imports only from `@/engine`
(`index.ts`) and the types in `types.ts`.

| Export                         | Purpose                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `getEngine()`                  | Lazily created shared engine instance                                                                               |
| `createEngine()`               | Independent instance (for example, review running alongside play)                                                   |
| `EngineApi.analyze(fen, opts)` | Search to a depth or movetime with MultiPV, streaming partial results via `onUpdate`, cancellable via `AbortSignal` |
| `EngineApi.botMove(fen, lvl)`  | Pick a move at a bot's strength                                                                                     |
| `BOT_LEVELS`                   | The eight bot personas (name, approximate Elo, skill, depth, movetime)                                              |
| `winProbability(score)`        | Converts an evaluation into White's win probability (logistic curve)                                                |
| `classifyMove(...)`            | Grades a move from brilliant to blunder                                                                             |
| `formatScore`, `scoreToCp`     | Display and math helpers (mate scores map to ±10000)                                                                |
| `useEngineAnalysis(fen, opts)` | React hook that re-analyzes whenever the FEN changes                                                                |

#### How the worker works

1. `scripts/copy-engine.mjs` runs at `postinstall` and copies
   `stockfish-19-lite-single.{js,wasm}` from `node_modules/stockfish/bin` to `public/engine/`.
   Vite serves those files as-is, and Netlify caches them for a year.
2. The first call to `getEngine()` starts `new Worker("/engine/stockfish-19-lite-single.js")`.
   The worker sends `uci` and `isready`, and `ready()` resolves once it gets `uciok` and
   `readyok`.
3. Requests go out as UCI text (`position fen …`, `go depth …`). `info` lines are parsed into
   `EngineLine`s, with scores normalized to **White's point of view** and the PV converted to
   SAN. The promise resolves on `bestmove`.
4. Only one search runs at a time. A new request or an aborted signal sends `stop` and waits
   for the stale `bestmove` before starting the next search, so results never get mixed up.
5. **Bots** set Stockfish's `Skill Level` and limit depth and movetime for each persona. That
   way the weaker bots make human-like mistakes instead of only playing slowly.

The single-threaded lite build avoids `SharedArrayBuffer`, so it doesn't need COOP/COEP
cross-origin isolation and runs on any static host. The CSP only has to allow
`'wasm-unsafe-eval'` and same-origin workers.

#### Move classification

`classifyMove` compares the mover's win probability before the move (using the engine's best
line) with the probability after the move. The size of the drop decides the label: _best_,
_excellent_, _good_, _inaccuracy_, _mistake_, or _blunder_. Moves found in the opening book
are labeled _book_. A _brilliant_ move is a best or near-best move that gives up material
when the engine confirms the sacrifice holds. Using win probability rather than raw
centipawns means dropping 2 pawns in a position that's already winning by a lot counts for
less than dropping 2 pawns in an equal one.

### `src/features/coach`

The coach turns engine output into teaching. It's plain TypeScript with no React, and it
exports `coach: CoachApi` (see `types.ts`):

- **`getHints(fen, analysis)`** returns up to four progressive hints:
  1. **Idea.** A theme-level nudge such as "There's a forcing move here" or "One of the
     opponent's pieces is undefended".
  2. **Piece.** Which piece to move, highlighted on the board.
  3. **Square.** Where it goes, shown with a highlight.
  4. **Move.** The full move, drawn as an arrow, with a short reason.
- **`explainMove({ fenBefore, moveUci, before, after })`** pairs the move's classification
  with one to three sentences and a list of detected themes. If the move wasn't best, it adds
  a suggestion for a better move.
- **`describePosition(fen, analysis?)`** gives a one-line summary: material balance, game
  phase, checks and threats.

The heuristics use chess.js to inspect the positions before and after a move, and the
engine's principal variation to see what happens next. They detect patterns such as:
captures and material swings, hanging (undefended or under-defended) pieces, forks and
double attacks, checks and mate threats, pins, development and castling in the opening,
moving the king or queen early, and pawn structure basics. Each pattern has a priority, so
the coach mentions the most instructive one first.

Because the hints come from the engine's best line, they're always sound. The heuristics only
decide how to explain them.

### `src/features/play`

Play against a chosen bot persona as White or Black. The page owns a chess.js game, asks
`engine.botMove` for replies, and in coach mode runs `analyze` on each position to power the
hint ladder and move explanations. When a game ends, it's saved to `lib/progress` as a
`GameRecord` with its PGN, so you can open it straight in Review.

### `src/features/puzzles`

Puzzles come from the Lichess open puzzle database (CC0). A curated subset is bundled with
the app, so no network requests are needed. The first move in each puzzle is the opponent's
setup move, and after that the player has to find the solution line. A rating update adjusts
`progress.puzzleRating` after each attempt, and puzzles are picked near the player's rating.
Theme filters narrow the pool (forks, pins, mate-in-N, …). **Puzzle Rush** is a timed run
with a streak counter, and the best streak is saved to `bestPuzzleStreak`.

### `src/features/openings`

The opening data is based on lichess-org/chess-openings (CC0). The **explorer** lets you
step through named lines on the board. The **drill** has you play your side of a line from
memory, corrects mistakes, and records how many times you've completed each line in
`progress.openingsDrilled`.

### `src/features/review`

Review takes a pasted PGN or a saved game. It analyzes every position at a fixed depth,
showing progress as it goes, and then:

- classifies every move with `classifyMove`,
- computes **accuracy** for each side from the average win-probability loss per move,
- plots an **eval graph** of White's win probability over the game,
- picks out **key moments**, the biggest swings, so you can jump to them, and
- uses the coach's `explainMove` to describe the critical moves.

Review uses its own `createEngine()` instance, so it never interrupts a game in progress.

### `src/lib`

- **`storage.ts`** is a tiny typed wrapper over `localStorage`. Every key gets the
  `chesswise:` prefix, and all errors (full, disabled, or corrupt storage) are swallowed and
  replaced with a fallback value.
- **`progress.ts`** holds the shared `Progress` model: puzzle rating and streaks, solved
  puzzle IDs, drilled openings, and the 50 most recent games. `updateProgress(fn)` writes
  through storage and dispatches a `chesswise:progress` window event.
- **`useProgress()`** subscribes to that event and to the cross-tab `storage` event, so every
  view stays in sync, even across tabs.
- **`usePersistentState(key, initial)`** is `useState` backed by storage, used for settings
  like the theme or the last bot you picked.

Stored data is merged over defaults when it's loaded, so new fields can be added without a
migration.

## Data flow: one coached move

1. You drag a piece. `<Board />` checks that the move is legal and calls `onMove`.
2. The Play page applies the move to its `Chess` instance and renders the new FEN.
3. The engine analyzes the new position. The analysis from before the move is already cached.
4. `coach.explainMove` gets both analyses and returns a classification, a summary, and themes,
   which show up in the coach panel and the move list.
5. `engine.botMove` picks the bot's reply, and the loop starts again with a fresh analysis,
   so the hint ladder is ready if you ask for help.

## Build and deploy

- `npm run build` runs `tsc -b`, then `vite build`, and outputs to `dist/`. Files in
  `public/` (the engine, manifest, robots.txt, sitemap) are copied over unchanged.
- Netlify builds on every push to `main` (see `netlify.toml`). It serves `index.html` for
  every route and sends strict security headers. Hashed `/assets/*` and the `/engine/*` files
  are cached as immutable.
- GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, lint, tests, and build on
  every push and pull request.

## Testing

Vitest runs in a jsdom environment (`vite.config.ts`, `src/test/setup.ts`). Unit tests sit
next to the code they cover as `*.test.ts(x)`. Pure logic like the coach heuristics, move
classification, the puzzle rating, and the progress model is tested directly. Components use
Testing Library. Tests never start the real engine. Engine-dependent code takes analysis
results as plain data, so tests can use fixtures instead.
