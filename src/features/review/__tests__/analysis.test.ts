import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnalysisResult, AnalyzeOptions, EngineApi } from "@/engine/types";
import { BatchAnalyzer } from "../analysis/BatchAnalyzer";
import { LiveAnalyzer } from "../analysis/LiveAnalyzer";
import { createAnalysisCache } from "../analysis/cache";
import { buildTimeline, START_FEN } from "../lib/timeline";

const res = (fen: string, depth = 14, lines = 1): AnalysisResult => ({
  fen,
  depth,
  bestMove: "e2e4",
  lines: Array.from({ length: lines }, (_, i) => ({
    rank: i + 1,
    depth,
    score: { type: "cp", value: 20 - i * 10 },
    pv: ["e2e4"],
    pvSan: ["e4"],
  })),
});

function fakeEngine(opts: { manual?: boolean } = {}) {
  const calls: { fen: string; opts?: AnalyzeOptions; resolve: (r: AnalysisResult) => void }[] = [];
  const engine: EngineApi = {
    ready: vi.fn(async () => {}),
    analyze: vi.fn(
      (fen: string, o?: AnalyzeOptions) =>
        new Promise<AnalysisResult>((resolve, reject) => {
          o?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          calls.push({ fen, opts: o, resolve });
          if (!opts.manual) queueMicrotask(() => resolve(res(fen, o?.depth, o?.multiPv)));
        }),
    ),
    botMove: vi.fn(),
    stop: vi.fn(),
    terminate: vi.fn(),
  };
  return { engine, calls };
}

const flush = async (n = 20) => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};

afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
});

describe("analysis cache", () => {
  it("serves deeper / wider results and persists to sessionStorage", () => {
    const cache = createAnalysisCache();
    cache.set(START_FEN, res(START_FEN, 16, 3), 3);
    expect(cache.get(START_FEN, 14, 1)!.lines).toHaveLength(1);
    expect(cache.get(START_FEN, 14, 2)!.lines).toHaveLength(2);
    expect(cache.get(START_FEN, 18, 1)).toBeUndefined();
    // a fresh cache instance re-hydrates from sessionStorage
    const again = createAnalysisCache();
    expect(again.get(START_FEN, 14, 3)!.depth).toBe(16);
    // move counters don't matter
    expect(again.get(START_FEN.replace(/0 1$/, "5 9"), 14, 3)).toBeDefined();
    again.clear();
    expect(createAnalysisCache().get(START_FEN, 1, 1)).toBeUndefined();
  });

  it("does not downgrade an entry", () => {
    const cache = createAnalysisCache(false);
    cache.set(START_FEN, res(START_FEN, 20), 1);
    cache.set(START_FEN, res(START_FEN, 10), 1);
    expect(cache.get(START_FEN, 1, 1)!.depth).toBe(20);
  });
});

describe("BatchAnalyzer", () => {
  const t = buildTimeline(START_FEN, ["f3", "e5", "g4", "Qh4#"]);

  it("analyses every non-terminal position once and reports progress", async () => {
    const { engine } = fakeEngine();
    const cache = createAnalysisCache(false);
    const a = new BatchAnalyzer(() => engine, cache, { depth: 14, multiPv: 2 });
    const seen: number[] = [];
    a.subscribe(() => seen.push(a.getSnapshot().done));
    a.setPositions(t.fens);
    await flush();
    expect(a.getSnapshot()).toMatchObject({ status: "done", done: 5, total: 5 });
    expect(engine.analyze).toHaveBeenCalledTimes(4); // the mate position is evaluated locally
    expect(vi.mocked(engine.analyze).mock.calls[0][1]).toMatchObject({ depth: 14, multiPv: 2 });
    expect(seen.at(-1)).toBe(5);
    expect(a.getSnapshot().lookup(t.fens[0])).toBeDefined();
    // re-setting the same positions is free
    a.setPositions(t.fens);
    await flush();
    expect(engine.analyze).toHaveBeenCalledTimes(4);
  });

  it("can be cancelled and resumed", async () => {
    const { engine, calls } = fakeEngine({ manual: true });
    const a = new BatchAnalyzer(() => engine, createAnalysisCache(false), { depth: 14 });
    a.setPositions(t.fens);
    await flush();
    calls[0].resolve(res(calls[0].fen));
    await flush();
    expect(a.getSnapshot().done).toBe(2); // first position + terminal mate
    a.cancel();
    await flush();
    expect(a.getSnapshot().status).toBe("cancelled");
    expect(calls[1].opts!.signal!.aborted).toBe(true);
    a.start();
    await flush();
    expect(a.getSnapshot().status).toBe("running");
    // keep answering whatever the analyzer asks for next
    while (a.getSnapshot().status === "running" && calls.length < 20) {
      calls.at(-1)!.resolve(res(calls.at(-1)!.fen));
      await flush();
    }
    expect(a.getSnapshot().status).toBe("done");
  });

  it("reports engine failures and recovers on retry", async () => {
    let fail = true;
    const { engine } = fakeEngine();
    const factory = () => {
      if (fail) throw new Error("Worker failed to load");
      return engine;
    };
    const a = new BatchAnalyzer(factory, createAnalysisCache(false), { depth: 14 });
    a.setPositions(t.fens);
    await flush();
    expect(a.getSnapshot().status).toBe("error");
    expect(a.getSnapshot().error).toMatch(/couldn't start/);
    fail = false;
    a.start();
    await flush();
    expect(a.getSnapshot().status).toBe("done");
  });

  it("shutdown frees the worker but stays reusable", async () => {
    const { engine } = fakeEngine({ manual: true });
    const a = new BatchAnalyzer(() => engine, createAnalysisCache(false), { depth: 14 });
    a.setPositions(t.fens);
    await flush();
    a.shutdown();
    expect(engine.terminate).toHaveBeenCalled();
    expect(a.getSnapshot().status).toBe("idle");
    a.setPositions(t.fens);
    await flush();
    expect(a.getSnapshot().status).toBe("running");
  });
});

describe("LiveAnalyzer", () => {
  it("debounces, streams and supersedes requests", async () => {
    vi.useFakeTimers();
    const { engine, calls } = fakeEngine({ manual: true });
    const cache = createAnalysisCache(false);
    const live = new LiveAnalyzer(() => engine, cache, { depth: 18, multiPv: 3, debounceMs: 50 });
    const t = buildTimeline(START_FEN, ["e4"]);
    live.setPosition(t.fens[0]);
    live.setPosition(t.fens[1]);
    expect(live.getSnapshot()).toMatchObject({ fen: t.fens[1], searching: true });
    await vi.advanceTimersByTimeAsync(60);
    expect(calls.map((c) => c.fen)).toEqual([t.fens[1]]);
    calls[0].opts!.onUpdate!(res(t.fens[1], 8, 3));
    expect(live.getSnapshot().result!.depth).toBe(8);
    calls[0].resolve(res(t.fens[1], 18, 3));
    await vi.advanceTimersByTimeAsync(0);
    expect(live.getSnapshot()).toMatchObject({ searching: false });
    expect(live.getSnapshot().result!.lines).toHaveLength(3);
    // back to a cached position is instant
    live.setPosition(null);
    live.setPosition(t.fens[1]);
    expect(live.getSnapshot().searching).toBe(false);
  });

  it("does not search terminal positions", () => {
    const { engine } = fakeEngine();
    const live = new LiveAnalyzer(() => engine, createAnalysisCache(false), { depth: 18, multiPv: 3 });
    live.setPosition("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    expect(live.getSnapshot()).toMatchObject({ searching: false, result: null });
  });
});
