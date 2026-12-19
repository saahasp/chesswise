import { describe, expect, it, vi } from "vitest";
import type { AnalysisResult, EngineApi } from "@/engine/types";
import { createAnalysisQueue } from "./analysisQueue";

function fakeEngine(log: string[]): EngineApi {
  return {
    ready: async () => {},
    analyze: async (fen) => {
      log.push(`start ${fen}`);
      await new Promise((r) => setTimeout(r, 5));
      log.push(`end ${fen}`);
      return { fen, depth: 12, bestMove: "e2e4", lines: [] } satisfies AnalysisResult;
    },
    botMove: async () => "e2e4",
    stop() {},
    terminate: vi.fn(),
  };
}

describe("createAnalysisQueue", () => {
  it("runs requests one at a time and caches by fen", async () => {
    const log: string[] = [];
    const factory = vi.fn(() => fakeEngine(log));
    const q = createAnalysisQueue(factory);
    const [a, b, a2] = await Promise.all([q.analyze("A"), q.analyze("B"), q.analyze("A")]);
    expect(a.fen).toBe("A");
    expect(b.fen).toBe("B");
    expect(a2).toBe(a);
    expect(log).toEqual(["start A", "end A", "start B", "end B"]);
    expect(q.peek("A")).toBe(a);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("recovers from failures and after dispose", async () => {
    let fail = true;
    const q = createAnalysisQueue(() => ({
      ...fakeEngine([]),
      analyze: async (fen) => {
        if (fail) throw new Error("boom");
        return { fen, depth: 1, bestMove: null, lines: [] };
      },
    }));
    await expect(q.analyze("X")).rejects.toThrow("boom");
    fail = false;
    await expect(q.analyze("X")).resolves.toMatchObject({ fen: "X" });
    q.dispose();
    await expect(q.analyze("Y")).resolves.toMatchObject({ fen: "Y" });
  });
});
