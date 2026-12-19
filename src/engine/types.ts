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
  /**
   * Humanlike-weakness knobs (optional; used by the weakest levels).
   * When `candidates > 1` the bot searches that many lines (MultiPV) and samples
   * among them with a softmax over centipawns, so it plays plausible-but-imperfect moves.
   */
  candidates?: number;
  /** Softmax temperature in centipawns for candidate sampling (higher = sloppier). */
  temperatureCp?: number;
  /** Probability (0..1) of ignoring the engine and playing a uniformly random legal move. */
  randomMoveChance?: number;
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

/** Options for `createEngine()`; mostly useful for tests. */
export interface CreateEngineOptions {
  /** Custom worker factory (defaults to the bundled Stockfish lite single-threaded build). */
  createWorker?: () => Worker;
  /** Max time to wait for the UCI handshake before `ready()` rejects. Default 30s. */
  handshakeTimeoutMs?: number;
}

export interface EngineApi {
  /** Resolves when the worker is loaded and `uciok`/`readyok` received. */
  ready(): Promise<void>;
  analyze(fen: string, opts?: AnalyzeOptions): Promise<AnalysisResult>;
  /** Pick a move for a bot at the given level. Returns UCI. */
  botMove(fen: string, level: BotLevel, signal?: AbortSignal): Promise<string>;
  /** Stop any running search. */
  stop(): void;
  terminate(): void;
}
