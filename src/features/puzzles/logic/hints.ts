import { Chess } from "chess.js";
import type { Hint } from "@/features/coach/types";
import { HINT_PRIORITY, THEME_INFO, type Puzzle } from "../data/types";
import { parseUci } from "./chess";

const PIECE_NAMES: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/** The most specific theme of a puzzle, used to phrase the first hint. */
export function primaryTheme(p: Puzzle) {
  return HINT_PRIORITY.find((t) => p.themes.includes(t)) ?? null;
}

/**
 * Offline, data-driven progressive hints for the current puzzle position. Used when the
 * engine/coach isn't available. Level 1 = idea (from the theme), 2 = which piece,
 * 3 = target square, 4 = the full move.
 */
export function dataHints(puzzle: Puzzle, fen: string, expectedUci: string): Hint[] {
  const { from, to } = parseUci(expectedUci);
  const theme = primaryTheme(puzzle);
  const idea = theme ? THEME_INFO[theme].hint : "Look for forcing moves first: checks, captures and threats.";
  let pieceName = "piece";
  let san = expectedUci;
  try {
    const c = new Chess(fen);
    const piece = c.get(from as Parameters<Chess["get"]>[0]);
    if (piece) pieceName = PIECE_NAMES[piece.type] ?? pieceName;
    san = c.move(parseUci(expectedUci)).san;
  } catch {
    /* keep generic wording */
  }
  return [
    { level: 1, text: idea },
    {
      level: 2,
      text: `The key piece is your ${pieceName} on ${from}.`,
      highlights: [{ square: from, kind: "hint" }],
    },
    {
      level: 3,
      text: `Your ${pieceName} wants to go to ${to}.`,
      highlights: [
        { square: from, kind: "hint" },
        { square: to, kind: "hint" },
      ],
    },
    { level: 4, text: `Play ${san}.`, arrows: [{ from, to, color: "green" }] },
  ];
}
