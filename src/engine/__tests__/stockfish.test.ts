import { afterEach, describe, expect, it, vi } from "vitest";
import { createEngine, isAbortError } from "../stockfish";
import { BOT_LEVELS } from "../levels";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

/**
 * Minimal scripted UCI engine standing in for the Stockfish worker. Searches answer
 * asynchronously; `go infinite`-style searches (depth 99) only finish on `stop`.
 */
class FakeWorker {
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: ErrorEvent) => void) | null = null;
  sent: string[] = [];
  terminated = false;
  private fen = START;
  private searching = false;
  constructor(private readonly opts: { silent?: boolean } = {}) {}

  postMessage(cmd: string) {
    this.sent.push(cmd);
    if (this.opts.silent) return;
    const reply = (...lines: string[]) =>
      setTimeout(() => lines.forEach((l) => this.onmessage?.({ data: l } as MessageEvent)), 0);
    if (cmd === "uci") reply("id name Fake", { toString: () => "" } as unknown as string, "uciok");
    else if (cmd === "isready") reply("readyok");
    else if (cmd.startsWith("position fen ")) this.fen = cmd.slice(13);
    else if (cmd.startsWith("go")) {
      this.searching = true;
      const black = this.fen.split(" ")[1] === "b";
      const first = black ? "e7e5" : "e2e4";
      const second = black ? "c7c5" : "d2d4";
      const lines = [
        "info string hello",
        `info depth 1 seldepth 1 multipv 1 score cp 20 nodes 10 pv ${first}`,
        `info depth 1 seldepth 1 multipv 2 score cp 10 nodes 10 pv ${second}`,
        `info depth 2 seldepth 2 multipv 1 score cp 30 lowerbound nodes 20 pv ${first}`,
        `info depth 2 seldepth 2 multipv 1 score cp 25 nodes 20 pv ${first}`,
        `info depth 2 seldepth 2 multipv 2 score cp 15 nodes 20 pv ${second}`,
      ];
      if (cmd.includes("depth 99")) {
        reply(...lines);
        return;
      }
      reply(...lines, `bestmove ${first}`);
      this.searching = false;
    } else if (cmd === "stop" && this.searching) {
      this.searching = false;
      reply("bestmove e2e4");
    }
  }
  terminate() {
    this.terminated = true;
  }
  addEventListener() {}
  removeEventListener() {}
}

let workers: FakeWorker[] = [];
function fakeEngine(opts: { silent?: boolean; handshakeTimeoutMs?: number } = {}) {
  return createEngine({
    createWorker: () => {
      const w = new FakeWorker(opts);
      workers.push(w);
      return w as unknown as Worker;
    },
    handshakeTimeoutMs: opts.handshakeTimeoutMs,
  });
}

afterEach(() => {
  workers = [];
  vi.useRealTimers();
});

describe("StockfishEngine (fake worker)", () => {
  it("does the UCI handshake and streams MultiPV analysis", async () => {
    const engine = fakeEngine();
    await engine.ready();
    expect(workers[0].sent.slice(0, 2)).toEqual(["uci", "isready"]);

    const updates: number[] = [];
    const res = await engine.analyze(START, { depth: 2, multiPv: 2, onUpdate: (p) => updates.push(p.depth) });
    expect(res.bestMove).toBe("e2e4");
    expect(res.depth).toBe(2);
    expect(res.lines.map((l) => l.pv[0])).toEqual(["e2e4", "d2d4"]);
    expect(res.lines[0].score).toEqual({ type: "cp", value: 25 }); // non-bound line wins
    expect(res.lines[0].pvSan).toEqual(["e4"]);
    expect(updates).toEqual([1, 2]);
    expect(workers[0].sent).toContain("setoption name MultiPV value 2");
    expect(workers[0].sent).toContain("go depth 2");
  });

  it("normalizes scores to white POV when black is to move", async () => {
    const engine = fakeEngine();
    const res = await engine.analyze(AFTER_E4, { depth: 2 });
    expect(res.lines[0].score).toEqual({ type: "cp", value: -25 });
    expect(res.lines[0].pvSan).toEqual(["e5"]);
  });

  it("serializes concurrent requests without interleaving", async () => {
    const engine = fakeEngine();
    const [a, b] = await Promise.all([engine.analyze(START), engine.analyze(AFTER_E4)]);
    expect(a.bestMove).toBe("e2e4");
    expect(b.bestMove).toBe("e7e5");
    const s = workers[0].sent.filter((c) => c.startsWith("position") || c.startsWith("go"));
    expect(s).toEqual([`position fen ${START}`, "go depth 14", `position fen ${AFTER_E4}`, "go depth 14"]);
  });

  it("aborts queued and running searches", async () => {
    const engine = fakeEngine();
    const running = new AbortController();
    const queued = new AbortController();
    const p1 = engine.analyze(START, { depth: 99, signal: running.signal });
    const p2 = engine.analyze(AFTER_E4, { signal: queued.signal });
    const p3 = engine.analyze(AFTER_E4, { depth: 3 });
    queued.abort();
    await expect(p2).rejects.toSatisfy(isAbortError);
    await new Promise((r) => setTimeout(r, 10));
    running.abort();
    await expect(p1).rejects.toSatisfy(isAbortError);
    expect(workers[0].sent).toContain("stop");
    await expect(p3).resolves.toMatchObject({ bestMove: "e7e5" });
  });

  it("stop() resolves the running search with partial results", async () => {
    const engine = fakeEngine();
    const p = engine.analyze(START, { depth: 99 });
    await new Promise((r) => setTimeout(r, 10));
    engine.stop();
    await expect(p).resolves.toMatchObject({ bestMove: "e2e4", depth: 2 });
  });

  it("answers terminal positions without the engine", async () => {
    const engine = fakeEngine();
    const mate = await engine.analyze("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3");
    expect(mate.bestMove).toBeNull();
    expect(mate.lines[0].score).toEqual({ type: "mate", value: -1 });
    const stalemate = await engine.analyze("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    expect(stalemate.lines[0].score).toEqual({ type: "cp", value: 0 });
    expect(workers).toHaveLength(0);
  });

  it("rejects invalid FENs", async () => {
    await expect(fakeEngine().analyze("garbage")).rejects.toThrow(/Invalid FEN/);
  });

  it("plays a legal bot move with level settings", async () => {
    const engine = fakeEngine();
    const move = await engine.botMove(START, BOT_LEVELS[7]);
    expect(move).toBe("e2e4");
    expect(workers[0].sent).toContain("setoption name Skill Level value 20");
    expect(workers[0].sent).toContain(`go depth ${BOT_LEVELS[7].depth} movetime ${BOT_LEVELS[7].movetimeMs}`);
    const weak = await engine.botMove(START, BOT_LEVELS[0]);
    expect(weak).toMatch(/^[a-h][1-8][a-h][1-8]$/);
    expect(workers[0].sent).toContain("setoption name Skill Level value 0");
  });

  it("rejects ready() with a helpful message when the worker fails to load", async () => {
    const engine = createEngine({
      createWorker: () => {
        const w = new FakeWorker({ silent: true });
        setTimeout(() => w.onerror?.({ message: "404", preventDefault() {} } as unknown as ErrorEvent), 0);
        return w as unknown as Worker;
      },
    });
    await expect(engine.ready()).rejects.toThrow(/failed to load/);
    await expect(engine.analyze(START)).rejects.toThrow(/failed to load/);
  });

  it("times out a silent engine", async () => {
    const engine = fakeEngine({ silent: true, handshakeTimeoutMs: 20 });
    await expect(engine.ready()).rejects.toThrow(/did not respond/);
  });

  it("rejects pending work on terminate()", async () => {
    const engine = fakeEngine();
    const p = engine.analyze(START, { depth: 99 });
    await new Promise((r) => setTimeout(r, 10));
    engine.terminate();
    await expect(p).rejects.toThrow(/terminated/);
    expect(workers[0].terminated).toBe(true);
    await expect(engine.analyze(START)).rejects.toThrow(/terminated/);
  });
});
