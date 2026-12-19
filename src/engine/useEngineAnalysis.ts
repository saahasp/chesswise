/**
 * React hook: live Stockfish analysis of a position on the shared engine.
 *
 * - Debounced (default 150 ms) so scrubbing through moves doesn't flood the engine.
 * - Streams partial results as depth increases.
 * - Cancels the in-flight search when the fen/options change or the component unmounts.
 * - Never returns a result for a different position than the one requested.
 */
import { useEffect, useState } from "react";
import { getEngine, isAbortError } from "./stockfish";
import type { AnalysisResult } from "./types";

export interface UseEngineAnalysisOptions {
  /** Set false to pause analysis (e.g. while the eval panel is hidden). Default true. */
  enabled?: boolean;
  /** Target depth. Default 16. */
  depth?: number;
  /** Number of principal variations. Default 1. */
  multiPv?: number;
  /** Debounce before starting a search, in ms. Default 150. */
  debounceMs?: number;
}

interface HookState {
  key: string;
  result: AnalysisResult | null;
  done: boolean;
  error: string | null;
}

export function useEngineAnalysis(
  fen: string | null,
  opts: UseEngineAnalysisOptions = {},
): { result: AnalysisResult | null; loading: boolean; error: string | null } {
  const { enabled = true, depth = 16, multiPv = 1, debounceMs = 150 } = opts;
  const active = enabled && !!fen;
  const key = active ? `${fen}|${depth}|${multiPv}` : "";
  const [state, setState] = useState<HookState>({ key: "", result: null, done: false, error: null });

  useEffect(() => {
    if (!active || !fen) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getEngine()
        .analyze(fen, {
          depth,
          multiPv,
          signal: controller.signal,
          onUpdate: (partial) => {
            if (!controller.signal.aborted) setState({ key, result: partial, done: false, error: null });
          },
        })
        .then((result) => {
          if (!controller.signal.aborted) setState({ key, result, done: true, error: null });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || isAbortError(err)) return;
          const message = err instanceof Error ? err.message : String(err);
          setState((s) => ({ key, result: s.key === key ? s.result : null, done: true, error: message }));
        });
    }, debounceMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, fen, depth, multiPv, debounceMs, key]);

  if (!active) return { result: null, loading: false, error: null };
  const current = state.key === key;
  return {
    result: current ? state.result : null,
    loading: !current || !state.done,
    error: current ? state.error : null,
  };
}
