# Contributing to ChessWise

Thanks for helping out. ChessWise is built by students for students, and it doesn't matter
whether this is your first pull request or your hundredth. You're welcome here.

## Ways to help

- **Report bugs.** Use the [bug report template](https://github.com/saahasp/chesswise/issues/new/choose).
  A FEN or PGN that reproduces the problem is very helpful.
- **Improve the coach.** Better heuristics and clearer explanations help every player.
- **Accessibility.** Keyboard play, screen reader labels, color contrast.
- **Docs and copy.** Typos, confusing wording, missing explanations.
- **Features.** Check the [roadmap](README.md#roadmap) or open a feature request first, so we
  can agree on the approach before you put time into it.

## Development setup

You need Node.js 22 (run `nvm use` if you have nvm).

```bash
git clone https://github.com/<you>/chesswise.git
cd chesswise
npm install
npm run dev
```

`npm install` runs `scripts/copy-engine.mjs`, which copies the Stockfish WebAssembly build
into `public/engine/`. That folder is generated, so don't commit it.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before making large changes.

## Before you open a pull request

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

CI runs the same checks on every pull request. Please also:

- **Keep changes focused.** One topic per pull request is easier to review.
- **Add tests** for logic you add or change. Coach heuristics, move classification, puzzle
  rating, and the progress model all have unit tests next to the source (`*.test.ts`).
- **Format with Prettier** (`npm run format`). The repo includes `.editorconfig` and
  recommended VS Code extensions.
- **Test on a phone-sized screen** and in both light and dark themes if you changed the UI.
- **Write clear commit messages** in the imperative mood, e.g. `Add fork detection to coach`.

## Project principles

These are not negotiable, because they are what ChessWise is:

1. **Free and private.** No accounts, ads, analytics, trackers, or third-party scripts. Data
   stays in the player's browser.
2. **Runs in the browser.** No backend required. The site must keep working as a static
   deploy.
3. **Teach, don't tell.** The coach nudges before it reveals the answer.
4. **Accessible and fast.** Usable with a keyboard, readable at every size, light on bundle
   size.

## Data and licensing

ChessWise is licensed under [GPL-3.0-or-later](LICENSE). By contributing, you agree that your
contributions are licensed the same way. If you add puzzle or opening data, it has to be
public domain (CC0) or compatible with GPL-3.0, and you need to credit the source in the
README.

## Code of Conduct

Everyone taking part in this project is expected to follow our
[Code of Conduct](CODE_OF_CONDUCT.md).
