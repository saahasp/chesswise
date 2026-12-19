import type { Color, PieceSymbol, Square } from "@/components/board/types";

export type TimeControlId = "none" | "10+0" | "5+3" | "3+2";

export interface TimeControl {
  id: TimeControlId;
  label: string;
  /** Short description shown under the label. */
  hint: string;
  initialMs: number;
  incrementMs: number;
}

export const TIME_CONTROLS: Record<TimeControlId, TimeControl | null> = {
  none: null,
  "10+0": { id: "10+0", label: "10 + 0", hint: "Rapid", initialMs: 10 * 60_000, incrementMs: 0 },
  "5+3": { id: "5+3", label: "5 + 3", hint: "Blitz", initialMs: 5 * 60_000, incrementMs: 3_000 },
  "3+2": { id: "3+2", label: "3 + 2", hint: "Blitz", initialMs: 3 * 60_000, incrementMs: 2_000 },
};

export type ColorChoice = Color | "random";

/** What the player picks on the setup screen. */
export interface GameSetup {
  botLevel: number;
  color: ColorChoice;
  coachMode: boolean;
  timeControl: TimeControlId;
}

/** A resolved game configuration (colour already decided). */
export interface GameConfig {
  botLevel: number;
  playerColor: Color;
  coachMode: boolean;
  timeControl: TimeControlId;
}

export interface PlayedMove {
  san: string;
  uci: string;
  from: Square;
  to: Square;
  color: Color;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  fenBefore: string;
  fenAfter: string;
}

export type GameOverReason =
  | "checkmate"
  | "stalemate"
  | "threefold"
  | "fifty-move"
  | "insufficient"
  | "timeout"
  | "resign";

export interface GameResult {
  result: "1-0" | "0-1" | "1/2-1/2";
  winner: Color | null;
  reason: GameOverReason;
}

export interface Clocks {
  w: number;
  b: number;
}

export interface GameState {
  version: 1;
  id: string;
  startedAt: string; // ISO
  config: GameConfig;
  moves: PlayedMove[];
  /** Remaining time per side in ms, or null for untimed games. */
  clocks: Clocks | null;
  result: GameResult | null;
  /**
   * Ply currently shown on the board while browsing history (0 = start position,
   * n = after the n-th half-move). null means "follow the live position".
   */
  viewPly: number | null;
}

export type GameAction =
  | { type: "move"; move: string | { from: Square; to: Square; promotion?: string } }
  | { type: "undo" }
  | { type: "tick"; elapsedMs: number }
  | { type: "resign" }
  | { type: "view"; ply: number | null }
  | { type: "step"; delta: number }
  | { type: "reset"; state: GameState };
