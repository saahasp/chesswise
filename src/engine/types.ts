/**
 * Public contract for the chess engine layer (Stockfish WASM in a Web Worker).
 * Feature pages depend ONLY on this file and `./index`. Do not break these types.
 */

/** Evaluation from WHITE's point of view. */
export type Score = { type: "cp"; value: number } | { type: "mate"; value: number };

export interface EngineLine {
  /** 1-based multipv index */
  rank: number;
  depth: number;
  score: Score; // white POV
  /** principal variation in UCI notation, e.g. ["e2e4","e7e5"] */
  pv: string[];
  /** principal variation in SAN, computed from the root fen */
  pvSan: string[];
}

export interface AnalysisResult {
  fen: string;
  depth: number;
  bestMove: string | null; // UCI, null if no legal moves
  lines: EngineLine[];
}

export interface AnalyzeOptions {
  depth?: number; // default 14
  movetimeMs?: number; // if set, overrides depth
  multiPv?: number; // default 1
  /** streamed partial results as depth increases */
  onUpdate?: (partial: AnalysisResult) => void;
  signal?: AbortSignal;
}

export interface BotLevel {
  id: number; // 1..8
  name: string; // persona name, e.g. "Pawnly"
  elo: number; // approximate strength shown to users
  skill: number; // Stockfish "Skill Level" 0..20
  depth: number;
  movetimeMs: number;
  blurb: string;
}

export type MoveQuality =
  | "brilliant"
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export interface MoveClassification {
  quality: MoveQuality;
  /** centipawn loss from the mover's POV (>= 0) */
  cpLoss: number;
  /** win probability (0..1) for the mover before and after */
  winBefore: number;
  winAfter: number;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
}

export interface EngineApi {
  /** Resolves when the worker is loaded and `uciok`/`readyok` received. */
  ready(): Promise<void>;
  analyze(fen: string, opts?: AnalyzeOptions): Promise<AnalysisResult>;
  /** Pick a move for a bot at the given level. Returns UCI. */
  botMove(fen: string, level: BotLevel): Promise<string>;
  /** Stop any running search. */
  stop(): void;
  terminate(): void;
}
