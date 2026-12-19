/**
 * The "timeline" of a game: every position from the start to the final move, plus the
 * move that connects each pair of positions. Index conventions used across the review:
 *
 *   fens[0]          starting position
 *   moves[k]         the k-th half-move (0-based), played from fens[k] and reaching fens[k + 1]
 *   ply p (0..n)     "the cursor is on fens[p]"; p > 0 means moves[p - 1] was just played
 */
import { Chess, DEFAULT_POSITION } from "chess.js";
import type { BoardMove, Color, PieceSymbol } from "@/components/board/types";
import type { Score } from "@/engine/types";

export const START_FEN = DEFAULT_POSITION;

export interface TimelineMove {
  /** 0-based half-move index */
  index: number;
  san: string;
  uci: string;
  from: string;
  to: string;
  promotion?: Exclude<PieceSymbol, "p" | "k">;
  color: Color;
  /** Full-move number this half-move belongs to (as printed in PGN). */
  moveNumber: number;
  fenBefore: string;
  fenAfter: string;
}

export interface Timeline {
  startFen: string;
  /** length = moves.length + 1 */
  fens: string[];
  moves: TimelineMove[];
}

type VerboseMove = ReturnType<Chess["move"]>;

function toTimelineMove(m: VerboseMove, index: number, moveNumber: number): TimelineMove {
  return {
    index,
    san: m.san,
    uci: m.lan,
    from: m.from,
    to: m.to,
    promotion: m.promotion as TimelineMove["promotion"],
    color: m.color,
    moveNumber,
    fenBefore: m.before,
    fenAfter: m.after,
  };
}

function fullMoveNumber(fen: string): number {
  const n = Number.parseInt(fen.split(/\s+/)[5] ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function emptyTimeline(startFen: string = START_FEN): Timeline {
  return { startFen, fens: [startFen], moves: [] };
}

/**
 * Replays SAN moves from `startFen`. Throws `IllegalMoveError` on the first move that
 * cannot be played, so callers can produce a precise message.
 */
export function buildTimeline(startFen: string, sanMoves: readonly string[]): Timeline {
  const chess = new Chess(startFen);
  const timeline = emptyTimeline(chess.fen());
  for (const san of sanMoves) {
    const moveNumber = fullMoveNumber(chess.fen());
    const color = chess.turn();
    let played: VerboseMove;
    try {
      played = chess.move(san);
    } catch {
      throw new IllegalMoveError(san, moveNumber, color, timeline.moves.length);
    }
    timeline.moves.push(toTimelineMove(played, timeline.moves.length, moveNumber));
    timeline.fens.push(played.after);
  }
  return timeline;
}

export class IllegalMoveError extends Error {
  readonly san: string;
  readonly moveNumber: number;
  readonly color: Color;
  readonly ply: number;
  constructor(san: string, moveNumber: number, color: Color, ply: number) {
    super(`${moveLabel(moveNumber, color)}${san} isn't legal in that position.`);
    this.name = "IllegalMoveError";
    this.san = san;
    this.moveNumber = moveNumber;
    this.color = color;
    this.ply = ply;
  }
}

/** "12." for white, "12…" for black. */
export function moveLabel(moveNumber: number, color: Color): string {
  return color === "w" ? `${moveNumber}.` : `${moveNumber}…`;
}

/**
 * Plays a single move from `fen` and returns the resulting timeline entry, or null if
 * the move is illegal. Accepts a board move, a UCI string, or SAN.
 */
export function playMove(fen: string, move: BoardMove | string, index = 0): TimelineMove | null {
  const chess = new Chess(fen);
  const moveNumber = fullMoveNumber(fen);
  try {
    let played: VerboseMove;
    if (typeof move === "string") {
      const uci = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(move);
      played = uci ? chess.move({ from: uci[1], to: uci[2], promotion: uci[3] }) : chess.move(move);
    } else {
      played = chess.move({ from: move.from, to: move.to, promotion: move.promotion });
    }
    return toTimelineMove(played, index, moveNumber);
  } catch {
    return null;
  }
}

/** Plays a sequence of UCI moves (e.g. an engine PV), stopping at the first illegal one. */
export function playUciLine(fen: string, uciMoves: readonly string[]): TimelineMove[] {
  const out: TimelineMove[] = [];
  let cur = fen;
  for (const uci of uciMoves) {
    const m = playMove(cur, uci, out.length);
    if (!m) break;
    out.push(m);
    cur = m.fenAfter;
  }
  return out;
}

export function sideToMove(fen: string): Color {
  return fen.split(/\s+/)[1] === "b" ? "b" : "w";
}

export type TerminalState =
  | { kind: "checkmate"; winner: Color }
  | { kind: "stalemate" }
  | { kind: "insufficient" }
  | null;

/** Positions the engine has nothing to say about (no legal moves / dead draw). */
export function terminalState(fen: string): TerminalState {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  if (chess.isCheckmate()) return { kind: "checkmate", winner: chess.turn() === "w" ? "b" : "w" };
  if (chess.isStalemate()) return { kind: "stalemate" };
  if (chess.isInsufficientMaterial()) return { kind: "insufficient" };
  return null;
}

/** White-POV score for a terminal position. Mates use a large cp value so math stays monotone. */
export function terminalScore(state: Exclude<TerminalState, null>): Score {
  if (state.kind === "checkmate") return { type: "cp", value: state.winner === "w" ? 10000 : -10000 };
  return { type: "cp", value: 0 };
}

/** Key used to identify a position independent of move counters. */
export function positionKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(" ");
}

/** Formats a SAN line with move numbers, e.g. "12. Nf3 Nc6 13. Bb5" or "12… Nc6 13. Bb5". */
export function formatLine(moves: readonly Pick<TimelineMove, "san" | "color" | "moveNumber">[]): string {
  return moves
    .map((m, i) => (m.color === "w" ? `${m.moveNumber}. ${m.san}` : i === 0 ? `${m.moveNumber}… ${m.san}` : m.san))
    .join(" ");
}

/** Annotates SAN moves (no colors yet) starting from a FEN, for engine PV display. */
export function numberSanLine(fen: string, san: readonly string[]): { san: string; label: string | null }[] {
  let color = sideToMove(fen);
  let num = fullMoveNumber(fen);
  return san.map((s, i) => {
    const label = color === "w" ? `${num}.` : i === 0 ? `${num}…` : null;
    if (color === "b") num += 1;
    color = color === "w" ? "b" : "w";
    return { san: s, label };
  });
}
