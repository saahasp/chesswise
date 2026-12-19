# Changelog

All notable changes to ChessWise are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.0] - 2026-12-19

A ground-up rewrite. ChessWise is now a fast, private, open-source single-page app with its
own chess engine and coach built in.

### Added

- **Play vs bots.** Eight bot personas, from beginner to club level, powered by Stockfish 19
  running in a Web Worker.
- **Coach mode.** A four-step hint ladder (idea, piece, square, move) and a plain-English
  explanation for every move, generated on your device from engine analysis plus chess
  heuristics.
- **Puzzles.** Rated tactics with an adaptive puzzle rating, theme filters, streaks, and a
  timed Puzzle Rush mode, using the Lichess open puzzle database.
- **Openings.** An explorer for popular openings and a drill mode for practicing lines.
- **Game review.** Accuracy, move classification (brilliant through blunder), an evaluation
  graph, and the key moments of any PGN or any game played on ChessWise.
- **Local progress.** Puzzle rating, streaks, drilled openings, and recent games are saved in
  `localStorage`.
- Light and dark themes, a responsive layout, keyboard support, and an installable web app
  manifest.
- Open-source project setup: GPL-3.0-or-later license, contributing guide, code of conduct,
  security policy, architecture docs, CI (typecheck, lint, test, build), and Dependabot.
- Security headers, including a strict Content Security Policy.

### Changed

- Rebuilt from static HTML pages into a Vite + React 19 + TypeScript app with client-side
  routing and lazily loaded pages.
- Replaced the embedded third-party chess iframe with a native, accessible board and a
  bundled Stockfish engine.
- Replaced the third-party chatbot with the built-in offline coach. No external AI service
  or API keys are involved.
- New visual design, keeping the v1 name, logo, and "By students. For students." spirit.

### Removed

- Netlify Identity login. There are no accounts anymore, and progress stays on your device.
- Advertising (`ads.txt` and ad scripts) and all third-party scripts.
- Legacy static pages and assets that the new app replaces.

## [1.0.0] - 2025-01-18

The original ChessWise: a static HTML site built by a high-school-led team in Virginia
Beach, VA.

### Added

- Landing page and mission ("By students. For students.").
- Play against a computer through an embedded third-party chess board.
- A chess help chatbot through a third-party chat widget.
- Netlify Identity sign-in.
- SEO metadata.

[Unreleased]: https://github.com/saahasp/chesswise/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/saahasp/chesswise/releases/tag/v2.0.0
[1.0.0]: https://github.com/saahasp/chesswise/commits/65fb7d7
