// STUB — owned by the engine agent.
import type { AnalysisResult } from "./types";
export function useEngineAnalysis(
  _fen: string | null,
  _opts: { enabled?: boolean; depth?: number; multiPv?: number } = {},
): { result: AnalysisResult | null; loading: boolean; error: string | null } {
  return { result: null, loading: false, error: null };
}
