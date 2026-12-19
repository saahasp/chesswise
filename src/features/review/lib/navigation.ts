/**
 * Review-board state machine: the loaded game, the cursor on its main line, and an optional
 * side variation the user is exploring. Pure reducer — moves are validated with chess.js.
 */
import type { BoardMove, Color } from "@/components/board/types";
import type { GameResult } from "./pgn";
import { playMove, playUciLine, type Timeline, type TimelineMove } from "./timeline";

export type GameSource = "pgn" | "fen" | "board" | "recent" | "play";

export interface LoadedGame {
  id: string;
  source: GameSource;
  headers: Record<string, string>;
  result: GameResult;
  timeline: Timeline;
  /** Moves played at the end of the main line extend it (analysis board / FEN setups). */
  editable: boolean;
  orientation: Color;
  /** progress.games record this came from, if any */
  recordId?: string;
}

export interface Variation {
  /** main-line ply the variation branches from */
  basePly: number;
  moves: TimelineMove[];
  /** 1..moves.length — how many variation moves are applied */
  cursor: number;
}

export interface NavState {
  game: LoadedGame | null;
  ply: number;
  variation: Variation | null;
}

export type NavAction =
  | { type: "load"; game: LoadedGame; ply?: number }
  | { type: "close" }
  | { type: "goto"; ply: number }
  | { type: "step"; delta: 1 | -1 }
  | { type: "first" }
  | { type: "last" }
  | { type: "play"; move: BoardMove }
  | { type: "preview"; uci: readonly string[]; cursor?: number }
  | { type: "varGoto"; cursor: number }
  | { type: "exitVariation" };

export const initialNavState: NavState = { game: null, ply: 0, variation: null };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function currentFen(state: NavState): string | null {
  if (!state.game) return null;
  const v = state.variation;
  if (v && v.cursor > 0) return v.moves[v.cursor - 1].fenAfter;
  return state.game.timeline.fens[state.ply];
}

/** The move that led to the displayed position (main line or variation). */
export function currentMove(state: NavState): TimelineMove | null {
  if (!state.game) return null;
  const v = state.variation;
  if (v && v.cursor > 0) return v.moves[v.cursor - 1];
  return state.ply > 0 ? state.game.timeline.moves[state.ply - 1] : null;
}

const sameMove = (a: TimelineMove, b: TimelineMove) => a.uci === b.uci;

function plies(state: NavState): number {
  return state.game ? state.game.timeline.moves.length : 0;
}

export function navReducer(state: NavState, action: NavAction): NavState {
  if (action.type === "load") {
    const n = action.game.timeline.moves.length;
    return { game: action.game, ply: clamp(action.ply ?? 0, 0, n), variation: null };
  }
  if (action.type === "close") return initialNavState;
  const game = state.game;
  if (!game) return state;
  const n = plies(state);

  switch (action.type) {
    case "goto":
      return { ...state, ply: clamp(action.ply, 0, n), variation: null };
    case "first":
      return { ...state, ply: 0, variation: null };
    case "last":
      return { ...state, ply: n, variation: null };
    case "exitVariation":
      return state.variation ? { ...state, ply: state.variation.basePly, variation: null } : state;
    case "step": {
      const v = state.variation;
      if (v) {
        const cursor = v.cursor + action.delta;
        if (cursor <= 0) return { ...state, ply: v.basePly, variation: null };
        if (cursor > v.moves.length) return state;
        return { ...state, variation: { ...v, cursor } };
      }
      const ply = clamp(state.ply + action.delta, 0, n);
      return ply === state.ply ? state : { ...state, ply };
    }
    case "varGoto": {
      const v = state.variation;
      if (!v) return state;
      const cursor = clamp(action.cursor, 0, v.moves.length);
      if (cursor === 0) return { ...state, ply: v.basePly, variation: null };
      return { ...state, variation: { ...v, cursor } };
    }
    case "play": {
      const fen = currentFen(state)!;
      const v = state.variation;
      const played = playMove(fen, action.move);
      if (!played) return state;

      if (v) {
        const next = v.moves[v.cursor];
        if (next && sameMove(next, played)) return { ...state, variation: { ...v, cursor: v.cursor + 1 } };
        const moves = [...v.moves.slice(0, v.cursor), { ...played, index: v.basePly + v.cursor }];
        return { ...state, variation: { ...v, moves, cursor: moves.length } };
      }

      const mainNext = game.timeline.moves[state.ply];
      if (mainNext && sameMove(mainNext, played)) return { ...state, ply: state.ply + 1 };

      if (!mainNext && game.editable) {
        const move = { ...played, index: n };
        const timeline: Timeline = {
          ...game.timeline,
          fens: [...game.timeline.fens, move.fenAfter],
          moves: [...game.timeline.moves, move],
        };
        return { ...state, game: { ...game, timeline }, ply: n + 1 };
      }

      return {
        ...state,
        variation: { basePly: state.ply, moves: [{ ...played, index: state.ply }], cursor: 1 },
      };
    }
    case "preview": {
      const fen = currentFen(state)!;
      const line = playUciLine(fen, action.uci);
      if (line.length === 0) return state;
      const v = state.variation;
      const prefix = v ? v.moves.slice(0, v.cursor) : [];
      const basePly = v ? v.basePly : state.ply;
      const moves = [...prefix, ...line].map((m, i) => ({ ...m, index: basePly + i }));
      const cursor = clamp(prefix.length + (action.cursor ?? 1), 1, moves.length);
      return { ...state, variation: { basePly, moves, cursor } };
    }
    default:
      return state;
  }
}
