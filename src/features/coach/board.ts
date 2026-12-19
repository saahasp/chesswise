/**
 * Low-level board model used by the coach's detectors.
 *
 * chess.js is the source of truth for legality and SAN, but it doesn't expose the
 * primitives tactical detection needs (attack sets on hypothetical boards, x-rays,
 * exchange evaluation). This module keeps a tiny 64-square array model alongside a
 * chess.js instance so detectors can be pure and fast.
 */
import { Chess, type Move, type Square as ChessSquare } from "chess.js";
import type { Color, PieceSymbol, Square } from "@/components/board/types";

export type { Color, PieceSymbol, Square };

export interface Piece {
  type: PieceSymbol;
  color: Color;
}

/** 64 entries, index = rank * 8 + file (a1 = 0, h1 = 7, a8 = 56, h8 = 63). */
export type Board = ReadonlyArray<Piece | null>;

export interface Position {
  readonly fen: string;
  readonly turn: Color;
  readonly fullmove: number;
  readonly board: Board;
  /** A chess.js instance loaded with `fen`. Treat as read-only. */
  readonly chess: Chess;
}

/** Conventional piece values in pawns. The king's value is only used inside SEE. */
export const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export const FILES = "abcdefgh";

export function opposite(color: Color): Color {
  return color === "w" ? "b" : "w";
}

export function fileOf(idx: number): number {
  return idx & 7;
}

export function rankOf(idx: number): number {
  return idx >> 3;
}

export function toIndex(square: Square): number {
  const file = FILES.indexOf(square[0] ?? "");
  const rank = Number(square[1]) - 1;
  if (file < 0 || !(rank >= 0 && rank < 8) || square.length !== 2) {
    throw new Error(`Invalid square: ${square}`);
  }
  return rank * 8 + file;
}

export function toSquare(idx: number): Square {
  return `${FILES[fileOf(idx)]}${rankOf(idx) + 1}`;
}

function onBoard(file: number, rank: number): boolean {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

/** Parse a FEN into a Position. Throws on an invalid FEN (chess.js validation). */
export function fromFen(fen: string): Position {
  const chess = new Chess(fen);
  return fromChess(chess);
}

/** Parse a FEN, returning null instead of throwing. */
export function tryFromFen(fen: string): Position | null {
  try {
    return fromFen(fen);
  } catch {
    return null;
  }
}

export function fromChess(chess: Chess): Position {
  const board: (Piece | null)[] = new Array<Piece | null>(64).fill(null);
  const rows = chess.board();
  rows.forEach((row, r) => {
    row.forEach((cell, f) => {
      if (cell) board[(7 - r) * 8 + f] = { type: cell.type, color: cell.color };
    });
  });
  const fen = chess.fen();
  const fullmove = Number(fen.split(" ")[5] ?? "1") || 1;
  return { fen, turn: chess.turn(), fullmove, board, chess };
}

/** Fresh chess.js copy (so callers can make moves without mutating `pos.chess`). */
export function cloneChess(pos: Position): Chess {
  return new Chess(pos.fen);
}

export interface UciMove {
  from: Square;
  to: Square;
  promotion?: Exclude<PieceSymbol, "p" | "k">;
}

export function parseUci(uci: string): UciMove | null {
  const m = /^([a-h][1-8])([a-h][1-8])([nbrq])?$/.exec(uci.trim().toLowerCase());
  if (!m) return null;
  const [, from, to, promo] = m;
  return {
    from: from as Square,
    to: to as Square,
    ...(promo ? { promotion: promo as UciMove["promotion"] } : {}),
  };
}

/** Play a UCI move on a copy of the position. Returns null if illegal. */
export function playUci(pos: Position, uci: string): { move: Move; after: Position } | null {
  const parsed = parseUci(uci);
  if (!parsed) return null;
  const chess = cloneChess(pos);
  try {
    const move = chess.move({
      from: parsed.from as ChessSquare,
      to: parsed.to as ChessSquare,
      promotion: parsed.promotion,
    });
    return { move, after: fromChess(chess) };
  } catch {
    return null;
  }
}

/** SAN for a UCI move in `pos`, or null if illegal. */
export function uciToSan(pos: Position, uci: string): string | null {
  return playUci(pos, uci)?.move.san ?? null;
}

const KNIGHT_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const KING_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
export const ROOK_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
export const BISHOP_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export function slidingDirs(type: PieceSymbol): ReadonlyArray<readonly [number, number]> {
  if (type === "r") return ROOK_DIRS;
  if (type === "b") return BISHOP_DIRS;
  if (type === "q") return [...ROOK_DIRS, ...BISHOP_DIRS];
  return [];
}

export function isSlider(type: PieceSymbol): boolean {
  return type === "b" || type === "r" || type === "q";
}

/** Squares attacked (controlled) by the piece standing on `from`. Ignores pins. */
export function attacksFrom(board: Board, from: number): number[] {
  const piece = board[from];
  if (!piece) return [];
  const f = fileOf(from);
  const r = rankOf(from);
  const out: number[] = [];
  const step = (df: number, dr: number) => {
    if (onBoard(f + df, r + dr)) out.push((r + dr) * 8 + f + df);
  };
  switch (piece.type) {
    case "p": {
      const dir = piece.color === "w" ? 1 : -1;
      step(-1, dir);
      step(1, dir);
      break;
    }
    case "n":
      for (const [df, dr] of KNIGHT_STEPS) step(df, dr);
      break;
    case "k":
      for (const [df, dr] of KING_STEPS) step(df, dr);
      break;
    default:
      for (const [df, dr] of slidingDirs(piece.type)) {
        let cf = f + df;
        let cr = r + dr;
        while (onBoard(cf, cr)) {
          const idx = cr * 8 + cf;
          out.push(idx);
          if (board[idx]) break;
          cf += df;
          cr += dr;
        }
      }
  }
  return out;
}

/** Indices of `color` pieces that attack `target`. */
export function attackersOf(board: Board, target: number, color: Color): number[] {
  const out: number[] = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && attacksFrom(board, i).includes(target)) out.push(i);
  }
  return out;
}

export function isAttacked(board: Board, target: number, by: Color): boolean {
  return attackersOf(board, target, by).length > 0;
}

export function findKing(board: Board, color: Color): number {
  return board.findIndex((p) => p?.type === "k" && p.color === color);
}

/** Return a new board with a piece moved (captures whatever is on `to`). */
export function movePiece(board: Board, from: number, to: number): (Piece | null)[] {
  const next = board.slice();
  const piece = next[from] ?? null;
  next[to] =
    piece && piece.type === "p" && (rankOf(to) === 7 || rankOf(to) === 0)
      ? { type: "q", color: piece.color }
      : piece;
  next[from] = null;
  return next;
}

/**
 * Static exchange evaluation: the material `side` can win (in pawns, >= 0) by starting a
 * capture sequence on `target`, with both sides always recapturing with their least
 * valuable attacker and free to stop at any point. X-rays are handled naturally because
 * attacks are recomputed after every capture. Pins are ignored ("SEE-lite").
 */
export function see(board: Board, target: number, side: Color): number {
  const victim = board[target];
  if (!victim || victim.color === side) return 0;
  const attackers = attackersOf(board, target, side).sort(
    (a, b) => PIECE_VALUE[board[a]!.type] - PIECE_VALUE[board[b]!.type],
  );
  for (const from of attackers) {
    const next = movePiece(board, from, target);
    if (board[from]!.type === "k" && isAttacked(next, target, opposite(side))) continue;
    const promoGain = next[target]!.type !== board[from]!.type ? PIECE_VALUE.q - 1 : 0;
    return Math.max(0, PIECE_VALUE[victim.type] + promoGain - see(next, target, opposite(side)));
  }
  return 0;
}

/**
 * Net material (pawns) the mover gains by playing from→to, assuming the opponent then
 * recaptures optimally on `to`. Negative means the move loses material on the spot.
 */
export function seeMove(board: Board, from: number, to: number): number {
  const mover = board[from];
  if (!mover) return 0;
  const victim = board[to];
  const next = movePiece(board, from, to);
  const promoGain = next[to]!.type !== mover.type ? PIECE_VALUE.q - 1 : 0;
  const captured = victim ? PIECE_VALUE[victim.type] : 0;
  return captured + promoGain - see(next, to, opposite(mover.color));
}

/** Sum of piece values (pawns) for `color`, excluding the king. */
export function materialOf(board: Board, color: Color): number {
  let sum = 0;
  for (const p of board) if (p && p.color === color && p.type !== "k") sum += PIECE_VALUE[p.type];
  return sum;
}

/** Non-pawn, non-king material for `color`. */
export function pieceMaterialOf(board: Board, color: Color): number {
  let sum = 0;
  for (const p of board)
    if (p && p.color === color && p.type !== "k" && p.type !== "p") sum += PIECE_VALUE[p.type];
  return sum;
}

export function countPieces(board: Board, color: Color): Record<PieceSymbol, number> {
  const counts: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  for (const p of board) if (p && p.color === color) counts[p.type]++;
  return counts;
}

/** FEN with the side to move flipped (en passant cleared). Null if that would be illegal. */
export function nullMoveFen(pos: Position): string | null {
  if (pos.chess.inCheck()) return null;
  const parts = pos.fen.split(" ");
  parts[1] = opposite(pos.turn);
  parts[3] = "-";
  const fen = parts.join(" ");
  try {
    new Chess(fen);
    return fen;
  } catch {
    return null;
  }
}
