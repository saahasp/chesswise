/**
 * Dataset integrity check (runs with the normal test suite).
 *
 * For every puzzle: the FEN loads, every move in the line is legal in sequence, mate puzzles
 * end in checkmate, ids are unique, ratings and themes are sane, and the player-move
 * convention (moves[0] = opponent setup move) holds.
 */
import { Chess, validateFen } from "chess.js";
import { describe, expect, it } from "vitest";
import { PUZZLES, PUZZLES_BY_ID } from "./puzzles";
import { PUZZLE_THEMES } from "./types";

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const THEMES = new Set<string>(PUZZLE_THEMES);

function play(fen: string, moves: string[]) {
  const c = new Chess(fen);
  for (const [i, uci] of moves.entries()) {
    const legal = c.moves({ verbose: true }).some((m) => m.from + m.to + (m.promotion ?? "") === uci);
    if (!legal) throw new Error(`illegal move #${i} ${uci} in ${c.fen()}`);
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  }
  return c;
}

describe("puzzle dataset", () => {
  it("has at least 120 puzzles with unique ids", () => {
    expect(PUZZLES.length).toBeGreaterThanOrEqual(120);
    expect(PUZZLES_BY_ID.size).toBe(PUZZLES.length);
  });

  it("spans a broad rating range", () => {
    const ratings = PUZZLES.map((p) => p.rating);
    expect(Math.min(...ratings)).toBeLessThanOrEqual(700);
    expect(Math.max(...ratings)).toBeGreaterThanOrEqual(2200);
    // Every 200-point band from 600 to 2200 has puzzles.
    for (let lo = 600; lo < 2200; lo += 200) {
      expect(ratings.some((r) => r >= lo && r < lo + 200), `band ${lo}`).toBe(true);
    }
  });

  it.each(PUZZLES.map((p) => [p.id, p] as const))("%s is valid and solvable", (_id, p) => {
    expect(validateFen(p.fen).ok, p.fen).toBe(true);
    expect(p.moves.length % 2, "even move count: setup + player/opponent pairs").toBe(0);
    expect(p.moves.length).toBeGreaterThanOrEqual(2);
    for (const m of p.moves) expect(m).toMatch(UCI);
    expect(p.rating).toBeGreaterThanOrEqual(400);
    expect(p.rating).toBeLessThanOrEqual(3200);
    expect(p.themes.length).toBeGreaterThan(0);
    for (const t of p.themes) expect(THEMES.has(t), t).toBe(true);

    const start = new Chess(p.fen);
    expect(start.isGameOver()).toBe(false);

    const end = play(p.fen, p.moves);
    // The last move is always the player's (odd index).
    const isMate = p.themes.some((t) => t === "mate" || t.startsWith("mateIn"));
    if (isMate) {
      expect(end.isCheckmate(), "mate puzzle must end in checkmate").toBe(true);
      const n = Number(p.themes.find((t) => /^mateIn[1-3]$/.test(t))?.slice(6));
      if (n) expect(p.moves.length / 2).toBe(n);
    }
    // Never mid-solution checkmates: only the final move may end the game.
    const partial = new Chess(p.fen);
    for (const uci of p.moves.slice(0, -1)) {
      partial.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      expect(partial.isGameOver()).toBe(false);
    }
  });
});
