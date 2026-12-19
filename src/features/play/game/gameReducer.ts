/**
 * Pure game logic for "Play vs Coach-bot". No React, no timers, no storage —
 * everything here is deterministic and unit-tested.
 */
import { Chess, DEFAULT_POSITION } from "chess.js";
import type { Color, PieceSymbol } from "@/components/board/types";
import {
  TIME_CONTROLS,
  type GameAction,
  type GameConfig,
  type GameResult,
  type GameState,
  type PlayedMove,
} from "./types";

export const START_FEN = DEFAULT_POSITION;

const other = (c: Color): Color => (c === "w" ? "b" : "w");

let idCounter = 0;
function makeId(now: Date): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `g-${now.getTime().toString(36)}-${rand}${idCounter}`;
}

export function createGame(config: GameConfig, now: Date = new Date()): GameState {
  const tc = TIME_CONTROLS[config.timeControl];
  return {
    version: 1,
    id: makeId(now),
    startedAt: now.toISOString(),
    config,
    moves: [],
    clocks: tc ? { w: tc.initialMs, b: tc.initialMs } : null,
    result: null,
    viewPly: null,
  };
}

/** Rebuild a chess.js instance (with full history, for repetition detection). */
export function replay(moves: readonly PlayedMove[]): Chess {
  const chess = new Chess(START_FEN);
  for (const m of moves) chess.move({ from: m.from, to: m.to, promotion: m.promotion });
  return chess;
}

export function liveFen(state: GameState): string {
  return state.moves.length ? state.moves[state.moves.length - 1].fenAfter : START_FEN;
}

export function turnOf(state: GameState): Color {
  return state.moves.length % 2 === 0 ? "w" : "b";
}

/** Ply currently on screen (resolves viewPly=null to the live ply). */
export function shownPly(state: GameState): number {
  return state.viewPly ?? state.moves.length;
}

export function fenAtPly(state: GameState, ply: number): string {
  if (ply <= 0) return START_FEN;
  return state.moves[Math.min(ply, state.moves.length) - 1].fenAfter;
}

/** Detect board-state game endings (checkmate, stalemate, draws). */
export function detectBoardResult(chess: Chess): GameResult | null {
  if (chess.isCheckmate()) {
    const winner = other(chess.turn() as Color);
    return { result: winner === "w" ? "1-0" : "0-1", winner, reason: "checkmate" };
  }
  if (chess.isStalemate()) return { result: "1/2-1/2", winner: null, reason: "stalemate" };
  if (chess.isInsufficientMaterial()) return { result: "1/2-1/2", winner: null, reason: "insufficient" };
  if (chess.isThreefoldRepetition()) return { result: "1/2-1/2", winner: null, reason: "threefold" };
  if (chess.isDrawByFiftyMoves()) return { result: "1/2-1/2", winner: null, reason: "fifty-move" };
  return null;
}

/**
 * Can `color` possibly deliver mate with its remaining material? Used for timeouts
 * (FIDE 6.9: flag-fall is a draw if the opponent cannot mate by any legal sequence).
 * Conservative: only a bare king, or king + a single minor piece, counts as "cannot mate".
 */
export function hasMatingMaterial(fen: string, color: Color): boolean {
  const placement = fen.split(" ")[0];
  let minors = 0;
  for (const ch of placement) {
    if (!/[a-z]/i.test(ch)) continue;
    const isWhite = ch === ch.toUpperCase();
    if ((color === "w") !== isWhite) continue;
    const p = ch.toLowerCase();
    if (p === "k") continue;
    if (p === "p" || p === "q" || p === "r") return true;
    minors++;
  }
  return minors >= 2;
}

function parseUci(uci: string): { from: string; to: string; promotion?: string } | null {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

/** Try a move against the live position. Returns the new state, or the same state if illegal. */
function applyMove(state: GameState, input: Extract<GameAction, { type: "move" }>["move"]): GameState {
  if (state.result) return state;
  const parsed = typeof input === "string" ? parseUci(input) : input;
  if (!parsed) return state;

  const chess = replay(state.moves);
  let mv;
  try {
    mv = chess.move({ from: parsed.from, to: parsed.to, promotion: parsed.promotion ?? "q" });
  } catch {
    return state;
  }
  const played: PlayedMove = {
    san: mv.san,
    uci: mv.from + mv.to + (mv.promotion ?? ""),
    from: mv.from,
    to: mv.to,
    color: mv.color,
    piece: mv.piece as PieceSymbol,
    ...(mv.captured ? { captured: mv.captured as PieceSymbol } : {}),
    ...(mv.promotion ? { promotion: mv.promotion as PieceSymbol } : {}),
    fenBefore: mv.before,
    fenAfter: mv.after,
  };

  let clocks = state.clocks;
  const tc = TIME_CONTROLS[state.config.timeControl];
  if (clocks && tc && tc.incrementMs > 0) {
    clocks = { ...clocks, [mv.color]: clocks[mv.color as Color] + tc.incrementMs };
  }

  return {
    ...state,
    moves: [...state.moves, played],
    clocks,
    result: detectBoardResult(chess),
  };
}

/**
 * Take back to the player's previous turn: removes the bot's reply and the player's move
 * (or just the player's move if the bot hasn't replied yet). No-op once the game is over.
 */
function applyUndo(state: GameState): GameState {
  if (state.result || state.moves.length === 0) return state;
  const player = state.config.playerColor;
  let n = state.moves.length;
  // Pop until we've removed one of the player's moves.
  while (n > 0) {
    const removed = state.moves[n - 1];
    n--;
    if (removed.color === player) break;
  }
  // If the player is black, the bot's very first move stays (we can't undo past it).
  const firstPlayerPly = player === "w" ? 0 : 1;
  if (n < firstPlayerPly) return state;
  if (state.moves[n]?.color !== player) return state; // nothing of the player's to take back
  return { ...state, moves: state.moves.slice(0, n), viewPly: null };
}

/** True if the player has a move that `undo` would take back. */
export function canUndo(state: GameState): boolean {
  return applyUndo(state) !== state;
}

function applyTick(state: GameState, elapsedMs: number): GameState {
  if (!state.clocks || state.result || state.moves.length === 0 || elapsedMs <= 0) return state;
  const side = turnOf(state);
  const remaining = state.clocks[side] - elapsedMs;
  if (remaining > 0) return { ...state, clocks: { ...state.clocks, [side]: remaining } };

  const winner = other(side);
  const result: GameResult = hasMatingMaterial(liveFen(state), winner)
    ? { result: winner === "w" ? "1-0" : "0-1", winner, reason: "timeout" }
    : { result: "1/2-1/2", winner: null, reason: "timeout" };
  return { ...state, clocks: { ...state.clocks, [side]: 0 }, result };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "move":
      return applyMove(state, action.move);
    case "undo":
      return applyUndo(state);
    case "tick":
      return applyTick(state, action.elapsedMs);
    case "resign": {
      if (state.result) return state;
      const winner = other(state.config.playerColor);
      return { ...state, result: { result: winner === "w" ? "1-0" : "0-1", winner, reason: "resign" } };
    }
    case "view": {
      if (action.ply === null || action.ply >= state.moves.length) {
        return state.viewPly === null ? state : { ...state, viewPly: null };
      }
      const ply = Math.max(0, Math.floor(action.ply));
      return ply === state.viewPly ? state : { ...state, viewPly: ply };
    }
    case "step":
      return gameReducer(state, { type: "view", ply: Math.max(0, shownPly(state) + action.delta) });
    case "reset":
      return action.state;
  }
}

/* ------------------------------------------------------------------ PGN ---- */

const REASON_TEXT: Record<GameResult["reason"], string> = {
  checkmate: "Normal",
  stalemate: "Normal",
  threefold: "Normal",
  "fifty-move": "Normal",
  insufficient: "Normal",
  timeout: "Time forfeit",
  resign: "Normal",
};

function pgnDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "????.??.??";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

export function toPgn(
  state: GameState,
  opts: { botName: string; botElo?: number; playerName?: string } = { botName: "Coach-bot" },
): string {
  const chess = replay(state.moves);
  const player = opts.playerName ?? "You";
  const bot = opts.botElo ? `${opts.botName} (${opts.botElo})` : opts.botName;
  const white = state.config.playerColor === "w" ? player : bot;
  const black = state.config.playerColor === "w" ? bot : player;
  const tc = TIME_CONTROLS[state.config.timeControl];
  const result = state.result?.result ?? "*";

  chess.setHeader("Event", "ChessWise — Play vs Coach-bot");
  chess.setHeader("Site", "ChessWise");
  chess.setHeader("Date", pgnDate(state.startedAt));
  chess.setHeader("Round", "-");
  chess.setHeader("White", white);
  chess.setHeader("Black", black);
  chess.setHeader("Result", result);
  chess.setHeader("TimeControl", tc ? `${tc.initialMs / 1000}+${tc.incrementMs / 1000}` : "-");
  if (state.result) chess.setHeader("Termination", REASON_TEXT[state.result.reason]);
  return chess.pgn();
}

/** Human-readable explanation of a result, from the player's point of view. */
export function describeResult(r: GameResult, playerColor: Color): { title: string; detail: string } {
  const won = r.winner === playerColor;
  const side = (c: Color | null) => (c === "w" ? "White" : "Black");
  switch (r.reason) {
    case "checkmate":
      return { title: won ? "Checkmate — you won!" : "Checkmated", detail: `${side(r.winner)} delivered checkmate.` };
    case "resign":
      return { title: "You resigned", detail: "No shame in it — every resignation is a lesson." };
    case "timeout":
      if (!r.winner) return { title: "Draw on time", detail: "The flag fell, but the other side can't checkmate." };
      return { title: won ? "Won on time" : "Lost on time", detail: `${side(other(r.winner))} ran out of time.` };
    case "stalemate":
      return { title: "Stalemate", detail: "The side to move has no legal moves but isn't in check." };
    case "threefold":
      return { title: "Draw by repetition", detail: "The same position appeared three times." };
    case "fifty-move":
      return { title: "Draw — fifty-move rule", detail: "Fifty moves each without a capture or pawn move." };
    case "insufficient":
      return { title: "Draw — insufficient material", detail: "Neither side has enough pieces left to checkmate." };
  }
}
