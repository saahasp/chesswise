import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnalysisResult, AnalyzeOptions } from "../types";

const calls: { fen: string; opts: AnalyzeOptions }[] = [];
vi.mock("../stockfish", () => ({
  isAbortError: (e: unknown) => (e as Error)?.name === "AbortError",
  getEngine: () => ({
    analyze: (fen: string, opts: AnalyzeOptions) => {
      calls.push({ fen, opts });
      const result = (depth: number): AnalysisResult => ({
        fen,
        depth,
        bestMove: "e2e4",
        lines: [{ rank: 1, depth, score: { type: "cp", value: 20 }, pv: ["e2e4"], pvSan: ["e4"] }],
      });
      return new Promise<AnalysisResult>((resolve, reject) => {
        opts.signal?.addEventListener("abort", () => reject(Object.assign(new Error("x"), { name: "AbortError" })));
        setTimeout(() => opts.onUpdate?.(result(1)), 5);
        setTimeout(() => resolve(result(opts.depth ?? 0)), 10);
      });
    },
  }),
}));

const { useEngineAnalysis } = await import("../useEngineAnalysis");
const A = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const B = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

afterEach(() => {
  calls.length = 0;
});

describe("useEngineAnalysis", () => {
  it("streams then completes", async () => {
    const { result } = renderHook(() => useEngineAnalysis(A, { depth: 12, debounceMs: 0 }));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.result?.depth).toBe(12);
    expect(result.current.result?.fen).toBe(A);
  });

  it("debounces rapid fen changes and never shows a stale position", async () => {
    const { result, rerender } = renderHook(({ fen }) => useEngineAnalysis(fen, { debounceMs: 20 }), {
      initialProps: { fen: A },
    });
    rerender({ fen: B });
    expect(result.current.result).toBeNull();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.result?.fen).toBe(B);
    expect(calls.map((c) => c.fen)).toEqual([B]);
  });

  it("is idle when disabled or fen is null", () => {
    const { result } = renderHook(() => useEngineAnalysis(null));
    expect(result.current).toEqual({ result: null, loading: false, error: null });
    const off = renderHook(() => useEngineAnalysis(A, { enabled: false }));
    expect(off.result.current.loading).toBe(false);
  });

  it("aborts on unmount", async () => {
    const { unmount } = renderHook(() => useEngineAnalysis(A, { debounceMs: 0 }));
    await act(() => new Promise((r) => setTimeout(r, 1)));
    unmount();
    expect(calls[0].opts.signal?.aborted).toBe(true);
  });
});
