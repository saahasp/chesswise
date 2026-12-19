/**
 * Engine entry point — feature pages import ONLY from here.
 *
 *   getEngine(): EngineApi                     -- lazily created singleton, worker at /engine/stockfish-19-lite-single.js
 *   createEngine(opts?): EngineApi             -- independent instance (e.g. review runs alongside play)
 *   BOT_LEVELS: BotLevel[]                     -- 8 personas, weakest first; getBotLevel(id)
 *   winProbability(score: Score): number       -- white win prob 0..1 (lichess-style logistic)
 *   classifyMove(args): MoveClassification     -- see classify.ts
 *   formatScore(score: Score, pov?: "w"|"b"): string   -- "+1.23", "-0.40", "M3", "-M2"
 *   scoreToCp(score: Score): number            -- mate mapped to +/-10000 (minus distance)
 *   moveAccuracy(winBefore, winAfter), gameAccuracy(moves) -- lichess accuracy (0..100)
 *   useEngineAnalysis(fen, opts) React hook    -- in ./useEngineAnalysis.ts
 */
export * from "./types";
export { getEngine, createEngine, isAbortError, engineScriptUrl } from "./stockfish";
export { BOT_LEVELS, getBotLevel } from "./levels";
export {
  winProbability,
  classifyMove,
  formatScore,
  scoreToCp,
  moveAccuracy,
  gameAccuracy,
  CLASSIFY_THRESHOLDS,
} from "./classify";
export { pvToSan, sideToMove } from "./uci";
export { useEngineAnalysis } from "./useEngineAnalysis";
export type { UseEngineAnalysisOptions } from "./useEngineAnalysis";
