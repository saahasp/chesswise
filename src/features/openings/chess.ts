/** Small chess.js helpers shared by the explorer and the drill. */
import { Chess } from "chess.js";
import type { BoardMove, Square } from "@/components/board";
import { normalizeSan } from "./book";

export const START_FEN = new Chess().fen();

export interface PlayedMove {
  san: string;
  from: Square;
  to: Square;
}

export interface Replay {
  /** fens[i] is the position after i plies; fens[0] is the start position. */
  fens: string[];
  moves: PlayedMove[];
}

/** Replay SAN moves from the start; stops quietly at the first illegal move. */
export function replay(sanMoves: readonly string[]): Replay {
  const chess = new Chess();
  const fens = [chess.fen()];
  const moves: PlayedMove[] = [];
  for (const san of sanMoves) {
    try {
      const m = chess.move(san);
      moves.push({ san: normalizeSan(m.san), from: m.from, to: m.to });
      fens.push(chess.fen());
    } catch {
      break;
    }
  }
  return { fens, moves };
}

/** Convert a board move to normalized SAN in the given position, or null if illegal. */
export function boardMoveToSan(fen: string, move: BoardMove): string | null {
  try {
    const m = new Chess(fen).move({ from: move.from, to: move.to, promotion: move.promotion });
    return normalizeSan(m.san);
  } catch {
    return null;
  }
}

/** Resolve SAN to from/to squares in the given position, or null if illegal. */
export function sanToSquares(fen: string, san: string): { from: Square; to: Square } | null {
  try {
    const m = new Chess(fen).move(san);
    return { from: m.from, to: m.to };
  } catch {
    return null;
  }
}

/** "1.e4 e5 2.Nf3" style move label for ply index i (0-based). */
export function moveNumberLabel(i: number): string {
  const n = Math.floor(i / 2) + 1;
  return i % 2 === 0 ? `${n}.` : `${n}…`;
}
