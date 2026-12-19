// @vitest-environment node
/**
 * Integration test against the real Stockfish 19 lite WASM build (via its Node entry),
 * wrapped in a Worker-shaped adapter. Verifies our UCI handling against genuine output.
 */
import { describe, expect, it } from "vitest";
import { createEngine } from "../stockfish";
import { BOT_LEVELS } from "../levels";

type NodeEngine = { processCommand(cmd: string): void; terminate(): void };
type Loader = (flavor: string, onLine: (line: string) => void) => NodeEngine;
// Variable specifier keeps TypeScript from needing type declarations for the CJS package.
const pkg = "stockfish";
const loadStockfish: Loader | null = await import(/* @vite-ignore */ pkg).then(
  (m: { default?: Loader }) => m.default ?? null,
  () => null,
);

function nodeWorker(): Worker {
  const w = {
    onmessage: null as ((ev: MessageEvent) => void) | null,
    onerror: null,
    engine: null as NodeEngine | null,
    postMessage(cmd: string) {
      this.engine!.processCommand(cmd);
    },
    terminate() {
      this.engine?.terminate();
    },
  };
  w.engine = loadStockfish!("lite-single", (line) => w.onmessage?.({ data: line } as MessageEvent));
  return w as unknown as Worker;
}

describe.skipIf(!loadStockfish)("real Stockfish", () => {
  it("analyzes, normalizes, finds mates and plays bot moves", { timeout: 60_000 }, async () => {
    const engine = createEngine({ createWorker: nodeWorker });
    try {
      await engine.ready();

      const res = await engine.analyze("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", {
        depth: 8,
        multiPv: 3,
      });
      expect(res.depth).toBeGreaterThanOrEqual(8);
      expect(res.lines).toHaveLength(3);
      expect(res.bestMove).toBe(res.lines[0].pv[0]);
      expect(res.lines[0].pvSan.length).toBeGreaterThan(0);
      // White is slightly better after 1.e4 — white POV score should be roughly balanced/positive.
      expect(res.lines[0].score.type).toBe("cp");
      expect(res.lines[0].score.value).toBeGreaterThan(-100);

      // Black to move, white threatens Rd8#; any black move still loses big → white POV positive.
      const black = await engine.analyze("6k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1", { depth: 6 });
      expect(black.lines[0].score.value).toBeGreaterThan(300);

      const mate = await engine.analyze("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", { depth: 6, multiPv: 2 });
      expect(mate.bestMove).toBe("d1d8");
      expect(mate.lines[0].score).toEqual({ type: "mate", value: 1 });
      expect(mate.lines[0].pvSan).toEqual(["Rd8#"]);

      const weak = await engine.botMove("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", BOT_LEVELS[0]);
      expect(weak).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
      const strong = await engine.botMove("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", BOT_LEVELS[7]);
      expect(strong).toBe("d1d8");

      // Abort mid-search, then the engine must still be usable.
      const ctl = new AbortController();
      const p = engine.analyze("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", {
        depth: 40,
        signal: ctl.signal,
      });
      setTimeout(() => ctl.abort(), 100);
      await expect(p).rejects.toMatchObject({ name: "AbortError" });
      const after = await engine.analyze("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", { depth: 4 });
      expect(after.depth).toBeGreaterThanOrEqual(4);
    } finally {
      engine.terminate();
    }
  });
});
