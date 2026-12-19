import type { AnalysisResult, EngineApi } from "@/engine/types";

export interface AnalysisQueue {
  /** Analyse a position (cached per FEN, run strictly one at a time). */
  analyze(fen: string): Promise<AnalysisResult>;
  /** Cached result, if already finished. */
  peek(fen: string): AnalysisResult | undefined;
  /**
   * Terminate the underlying engine and drop queued work. The queue stays usable:
   * the next request lazily spins up a fresh engine (safe under StrictMode remounts).
   */
  dispose(): void;
}

/**
 * Serialises analysis requests to a dedicated engine instance so coach feedback,
 * hints and the eval bar never compete with each other (or with the bot, which
 * uses the shared singleton engine).
 */
export function createAnalysisQueue(
  factory: () => EngineApi,
  opts: { depth?: number; maxEntries?: number } = {},
): AnalysisQueue {
  const depth = opts.depth ?? 12;
  const maxEntries = opts.maxEntries ?? 300;
  let engine: EngineApi | null = null;
  let generation = 0;
  let chain: Promise<unknown> = Promise.resolve();
  const pending = new Map<string, Promise<AnalysisResult>>();
  const done = new Map<string, AnalysisResult>();

  const getEngine = () => (engine ??= factory());

  return {
    analyze(fen) {
      const hit = done.get(fen);
      if (hit) return Promise.resolve(hit);
      const inflight = pending.get(fen);
      if (inflight) return inflight;

      const gen = generation;
      const job = chain.then(async () => {
        if (gen !== generation) throw new Error("analysis cancelled");
        const e = getEngine();
        await e.ready();
        return e.analyze(fen, { depth });
      });
      chain = job.catch(() => undefined);
      pending.set(fen, job);
      job.then(
        (res) => {
          if (gen !== generation) return;
          pending.delete(fen);
          done.set(fen, res);
          if (done.size > maxEntries) done.delete(done.keys().next().value as string);
        },
        () => {
          if (gen === generation) pending.delete(fen);
        },
      );
      return job;
    },
    peek: (fen) => done.get(fen),
    dispose() {
      generation++;
      engine?.terminate();
      engine = null;
      chain = Promise.resolve();
      pending.clear();
    },
  };
}
