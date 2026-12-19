/**
 * Pure helpers for board geometry, FEN parsing and piece tracking.
 * Kept free of React so they are trivially unit-testable.
 */
import type { Color, PieceSymbol, Square } from "./types";

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
export const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

export interface BoardPiece {
  color: Color;
  type: PieceSymbol;
}

/** Map of occupied squares to pieces. */
export type PieceMap = Map<Square, BoardPiece>;

/** A piece with a stable identity across positions, used for keyed rendering and animation. */
export interface TrackedPiece extends BoardPiece {
  id: number;
  square: Square;
}

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

export const COLOR_NAMES: Record<Color, string> = { w: "white", b: "black" };

/** Human-readable piece name, e.g. "white knight". */
export const pieceLabel = (color: Color, type: PieceSymbol): string =>
  `${COLOR_NAMES[color]} ${PIECE_NAMES[type]}`;

/** 0-based file index (a = 0). */
export const fileOf = (sq: Square): number => sq.charCodeAt(0) - 97;
/** 0-based rank index (rank 1 = 0). */
export const rankOf = (sq: Square): number => sq.charCodeAt(1) - 49;

export const toSquare = (file: number, rank: number): Square => FILES[file] + RANKS[rank];

export const isSquare = (s: unknown): s is Square =>
  typeof s === "string" && /^[a-h][1-8]$/.test(s);

export const isLightSquare = (sq: Square): boolean => (fileOf(sq) + rankOf(sq)) % 2 === 1;

/**
 * Screen position (column, row from the top-left, 0..7) of a square for an orientation.
 */
export function squareToXY(sq: Square, orientation: Color): { x: number; y: number } {
  const f = fileOf(sq);
  const r = rankOf(sq);
  return orientation === "w" ? { x: f, y: 7 - r } : { x: 7 - f, y: r };
}

/** Inverse of {@link squareToXY}. Returns null when outside the board. */
export function xyToSquare(x: number, y: number, orientation: Color): Square | null {
  if (x < 0 || x > 7 || y < 0 || y > 7) return null;
  return orientation === "w" ? toSquare(x, 7 - y) : toSquare(7 - x, y);
}

/** Squares in visual reading order (top-left to bottom-right) for the given orientation. */
export function squaresInDisplayOrder(orientation: Color): Square[] {
  const out: Square[] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) out.push(xyToSquare(x, y, orientation)!);
  }
  return out;
}

/**
 * Parse the placement field of a FEN into a piece map. Tolerant: malformed input yields
 * whatever could be parsed rather than throwing, so the board never crashes on bad data.
 */
export function parseFenPieces(fen: string): PieceMap {
  const map: PieceMap = new Map();
  const placement = (fen ?? "").trim().split(/\s+/)[0] ?? "";
  const rows = placement.split("/");
  for (let i = 0; i < Math.min(rows.length, 8); i++) {
    const rank = 7 - i;
    let file = 0;
    for (const ch of rows[i]) {
      if (file > 7) break;
      if (ch >= "1" && ch <= "8") {
        file += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase();
      if ("pnbrqk".includes(lower)) {
        map.set(toSquare(file, rank), {
          color: ch === lower ? "b" : "w",
          type: lower as PieceSymbol,
        });
      }
      file++;
    }
  }
  return map;
}

/** Side to move from a FEN ("w" when absent or malformed). */
export function fenTurn(fen: string): Color {
  return (fen ?? "").trim().split(/\s+/)[1] === "b" ? "b" : "w";
}

const distance = (a: Square, b: Square) =>
  Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

/**
 * Carry piece identities from the previous position to the next one. Pieces that stayed
 * keep their id; pieces that appear on a new square inherit the id of the nearest vanished
 * piece of the same kind (so they slide); everything else gets a fresh id.
 */
export function trackPieces(
  prev: readonly TrackedPiece[],
  next: PieceMap,
  nextId: () => number,
): TrackedPiece[] {
  const result: TrackedPiece[] = [];
  const unmatchedPrev = new Map<Square, TrackedPiece>();
  for (const p of prev) unmatchedPrev.set(p.square, p);

  const unmatchedNext: [Square, BoardPiece][] = [];
  for (const [sq, piece] of next) {
    const old = unmatchedPrev.get(sq);
    if (old && old.color === piece.color && old.type === piece.type) {
      result.push(old);
      unmatchedPrev.delete(sq);
    } else {
      unmatchedNext.push([sq, piece]);
    }
  }

  for (const [sq, piece] of unmatchedNext) {
    let best: TrackedPiece | null = null;
    let bestDist = Infinity;
    for (const cand of unmatchedPrev.values()) {
      if (cand.color !== piece.color || cand.type !== piece.type) continue;
      const d = distance(cand.square, sq);
      if (d < bestDist) {
        best = cand;
        bestDist = d;
      }
    }
    if (best) {
      unmatchedPrev.delete(best.square);
      result.push({ ...best, square: sq });
    } else {
      result.push({ id: nextId(), square: sq, ...piece });
    }
  }
  return result;
}
