/**
 * Engine entry point. CONTRACT (implemented by the engine module owner):
 *
 *   getEngine(): EngineApi                     -- lazily created singleton, worker at /engine/stockfish-19-lite-single.js
 *   createEngine(): EngineApi                  -- independent instance (e.g. review runs alongside play)
 *   BOT_LEVELS: BotLevel[]                     -- 8 personas, weakest first
 *   winProbability(score: Score): number       -- white win prob 0..1 (lichess-style logistic)
 *   classifyMove(args): MoveClassification     -- see classify.ts
 *   formatScore(score: Score, pov?: "w"|"b"): string   -- "+1.23", "-0.40", "M3", "-M2"
 *   scoreToCp(score: Score): number            -- mate mapped to +/-10000 (minus distance)
 *   useEngineAnalysis(fen, opts) React hook    -- in ./useEngineAnalysis.ts
 */
export * from "./types";
export { getEngine, createEngine } from "./stockfish";
export { BOT_LEVELS } from "./levels";
export { winProbability, classifyMove, formatScore, scoreToCp } from "./classify";
export { useEngineAnalysis } from "./useEngineAnalysis";
