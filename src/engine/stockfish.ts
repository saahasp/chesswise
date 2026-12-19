/**
 * Stockfish 19 (lite, single-threaded WASM) running in a Web Worker, wrapped in a
 * small promise-based UCI client.
 *
 * Loading: the engine's JS file is used directly as a classic worker script
 * (`new Worker(BASE_URL + "engine/stockfish-19-lite-single.js")`). It locates its
 * `.wasm` next to itself (same path, `.js` → `.wasm`), so no COOP/COEP headers or
 * URL hash tricks are needed. Files are copied into `public/engine` by
 * `scripts/copy-engine.mjs`.
 *
 * Concurrency: every search is a job in a FIFO queue; only one job talks to the engine
 * at a time and each job waits for its `bestmove` before the next starts, so output
 * never interleaves. Jobs can be cancelled with an AbortSignal (queued jobs are dropped,
 * a running job is `stop`ped and rejects with an AbortError).
 */
import { Chess } from "chess.js";
import { pickBotMove } from "./levels";
import { goCommand, parseBestMove, parseInfoLine, pvToSan, sideToMove, toWhitePov } from "./uci";
import type {
  AnalysisResult,
  AnalyzeOptions,
  BotLevel,
  CreateEngineOptions,
  EngineApi,
  EngineLine,
} from "./types";

const ENGINE_FILE = "engine/stockfish-19-lite-single.js";
const DEFAULT_DEPTH = 14;
const STOP_GRACE_MS = 5000;

/** Absolute-ish URL of the engine worker script, honouring Vite's `base`. */
export function engineScriptUrl(): string {
  const base = import.meta.env?.BASE_URL ?? "/";
  return (base.endsWith("/") ? base : `${base}/`) + ENGINE_FILE;
}

/** Create a DOMException-compatible AbortError (falls back to Error in old runtimes). */
function abortError(): Error {
  try {
    return new DOMException("The engine request was aborted.", "AbortError");
  } catch {
    const e = new Error("The engine request was aborted.");
    e.name = "AbortError";
    return e;
  }
}

/** True if `err` is the AbortError produced when a request is cancelled. */
export function isAbortError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { name?: unknown }).name === "AbortError";
}

interface SearchJob {
  fen: string;
  options: Record<string, number>;
  go: string;
  multiPv: number;
  onUpdate?: (partial: AnalysisResult) => void;
  signal?: AbortSignal;
  resolve: (r: AnalysisResult) => void;
  reject: (e: unknown) => void;
}

type LineWaiter = (line: string) => boolean;

class StockfishEngine implements EngineApi {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private waiters: LineWaiter[] = [];
  private queue: SearchJob[] = [];
  private pumping = false;
  /** Called with every line while a search is running. */
  private searchListener: ((line: string) => void) | null = null;
  /** Sends `stop` to the running search, if any. */
  private stopCurrent: (() => void) | null = null;
  /** Failure callbacks of everything currently waiting on the worker (handshake or search). */
  private inflight = new Set<(e: Error) => void>();
  private optionCache = new Map<string, number>();
  terminated = false;

  constructor(private readonly opts: CreateEngineOptions = {}) {}

  ready(): Promise<void> {
    if (this.terminated) return Promise.reject(new Error("The chess engine has been terminated."));
    if (!this.readyPromise) {
      this.readyPromise = this.start();
      // A failed start shouldn't poison the instance forever: allow a retry on next call.
      this.readyPromise.catch(() => {
        this.readyPromise = null;
      });
    }
    return this.readyPromise;
  }

  analyze(fen: string, opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
    const multiPv = Math.max(1, Math.min(10, Math.round(opts.multiPv ?? 1)));
    const go =
      opts.movetimeMs !== undefined
        ? goCommand({ movetimeMs: opts.movetimeMs })
        : goCommand({ depth: opts.depth ?? DEFAULT_DEPTH });
    return this.enqueue({
      fen,
      options: { "Skill Level": 20, MultiPV: multiPv },
      go,
      multiPv,
      onUpdate: opts.onUpdate,
      signal: opts.signal,
    });
  }

  async botMove(fen: string, level: BotLevel, signal?: AbortSignal): Promise<string> {
    const chess = parseFen(fen);
    const legal = chess.moves({ verbose: true }).map((m) => m.lan);
    if (legal.length === 0) throw new Error("No legal moves in this position.");
    const multiPv = Math.max(1, Math.min(10, level.candidates ?? 1));
    const result = await this.enqueue({
      fen,
      options: { "Skill Level": Math.max(0, Math.min(20, level.skill)), MultiPV: multiPv },
      go: goCommand({ depth: level.depth, movetimeMs: level.movetimeMs }),
      multiPv,
      signal,
    });
    const move = pickBotMove({
      level,
      lines: result.lines,
      legalMoves: legal,
      mover: sideToMove(fen),
      engineBest: result.bestMove,
    });
    return move ?? legal[0];
  }

  stop(): void {
    this.stopCurrent?.();
  }

  terminate(): void {
    if (this.terminated) return;
    this.terminated = true;
    this.fatal(new Error("The chess engine has been terminated."));
  }

  // ---------------------------------------------------------------------------

  private enqueue(job: Omit<SearchJob, "resolve" | "reject">): Promise<AnalysisResult> {
    if (this.terminated) return Promise.reject(new Error("The chess engine has been terminated."));
    let chess: Chess;
    try {
      chess = parseFen(job.fen);
    } catch (e) {
      return Promise.reject(e);
    }
    if (job.signal?.aborted) return Promise.reject(abortError());

    // Positions with no legal moves are answered without the engine.
    const legalCount = chess.moves().length;
    if (legalCount === 0) {
      const terminal = terminalResult(job.fen, chess.isCheckmate());
      job.onUpdate?.(terminal);
      return Promise.resolve(terminal);
    }

    return new Promise<AnalysisResult>((resolve, reject) => {
      const full: SearchJob = { ...job, multiPv: Math.min(job.multiPv, legalCount), resolve, reject };
      if (job.signal) {
        const onAbort = () => {
          const i = this.queue.indexOf(full);
          if (i >= 0) {
            this.queue.splice(i, 1);
            reject(abortError());
          }
          // If running, runSearch's own abort listener handles it.
        };
        job.signal.addEventListener("abort", onAbort, { once: true });
      }
      this.queue.push(full);
      void this.pump();
    });
  }

  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    try {
      while (this.queue.length > 0 && !this.terminated) {
        const job = this.queue.shift()!;
        if (job.signal?.aborted) {
          job.reject(abortError());
          continue;
        }
        try {
          await this.ready();
        } catch (e) {
          // The engine could not start: fail this job and everything queued behind it.
          job.reject(e);
          for (const queued of this.queue.splice(0)) queued.reject(e);
          break;
        }
        try {
          job.resolve(await this.runSearch(job));
        } catch (e) {
          job.reject(e);
        }
      }
    } finally {
      this.pumping = false;
    }
  }

  private async runSearch(job: SearchJob): Promise<AnalysisResult> {
    await this.applyOptions(job.options);
    if (job.signal?.aborted) throw abortError();

    const stm = sideToMove(job.fen);
    const lines = new Map<number, EngineLine>();
    const snapshot = (): AnalysisResult => {
      const sorted = [...lines.values()].sort((a, b) => a.rank - b.rank);
      return { fen: job.fen, depth: sorted[0]?.depth ?? 0, bestMove: sorted[0]?.pv[0] ?? null, lines: sorted };
    };

    return new Promise<AnalysisResult>((resolve, reject) => {
      let aborted = false;
      let stopped = false;
      let stopTimer: ReturnType<typeof setTimeout> | undefined;

      const sendStop = () => {
        if (stopped) return;
        stopped = true;
        this.post("stop");
        stopTimer = setTimeout(
          () => this.fatal(new Error("The chess engine stopped responding. It will restart on the next request.")),
          STOP_GRACE_MS,
        );
      };
      const onAbort = () => {
        aborted = true;
        sendStop();
      };
      const fail = (e: Error) => {
        cleanup();
        reject(e);
      };
      const cleanup = () => {
        clearTimeout(stopTimer);
        job.signal?.removeEventListener("abort", onAbort);
        this.searchListener = null;
        this.stopCurrent = null;
        this.inflight.delete(fail);
      };

      this.inflight.add(fail);
      this.stopCurrent = sendStop;
      job.signal?.addEventListener("abort", onAbort, { once: true });

      this.searchListener = (line) => {
        const best = parseBestMove(line);
        if (best) {
          cleanup();
          if (aborted) return reject(abortError());
          const result = snapshot();
          result.bestMove = best.move ?? result.bestMove;
          return resolve(result);
        }
        const info = parseInfoLine(line);
        if (!info || info.multipv > job.multiPv) return;
        // Bound-only scores are unreliable; keep them only if we have nothing better.
        if (info.bound && lines.has(info.multipv)) return;
        if (info.pv.length === 0 && lines.has(info.multipv)) return;
        lines.set(info.multipv, {
          rank: info.multipv,
          depth: info.depth,
          score: toWhitePov(info.score, stm),
          pv: info.pv,
          pvSan: pvToSan(job.fen, info.pv),
        });
        if (job.onUpdate && !aborted && info.multipv === job.multiPv) {
          try {
            job.onUpdate(snapshot());
          } catch (err) {
            console.error("[engine] onUpdate callback threw", err);
          }
        }
      };

      this.post(`position fen ${job.fen}`);
      this.post(job.go);
    });
  }

  /** Send `setoption` only for values that changed, then sync with `isready`. */
  private async applyOptions(options: Record<string, number>): Promise<void> {
    let changed = false;
    for (const [name, value] of Object.entries(options)) {
      if (this.optionCache.get(name) === value) continue;
      this.post(`setoption name ${name} value ${value}`);
      this.optionCache.set(name, value);
      changed = true;
    }
    if (changed) await this.request("isready", "readyok", 10_000);
  }

  private async start(): Promise<void> {
    if (!this.opts.createWorker) {
      if (typeof Worker === "undefined") {
        throw new Error("This browser does not support Web Workers, which the chess engine needs.");
      }
      if (typeof WebAssembly === "undefined") {
        throw new Error("This browser does not support WebAssembly, which the chess engine needs.");
      }
    }
    const url = engineScriptUrl();
    let worker: Worker;
    try {
      worker = this.opts.createWorker ? this.opts.createWorker() : new Worker(url);
    } catch (e) {
      throw new Error(`Could not start the chess engine worker (${url}): ${(e as Error)?.message ?? e}`, { cause: e });
    }
    this.worker = worker;
    this.optionCache.clear();

    worker.onmessage = (ev: MessageEvent) => {
      // The engine also posts non-string progress objects while downloading; ignore those.
      if (typeof ev.data !== "string") return;
      for (const line of ev.data.split("\n")) if (line) this.handleLine(line);
    };
    worker.onerror = (ev: ErrorEvent) => {
      ev.preventDefault?.();
      const detail = ev.message ? `: ${ev.message}` : "";
      this.fatal(
        new Error(
          `The chess engine failed to load or crashed${detail}. Make sure ${url} and its .wasm file are being ` +
            `served (they are copied to public/engine on npm install) and that your browser supports WebAssembly.`,
        ),
      );
    };

    const timeout = this.opts.handshakeTimeoutMs ?? 30_000;
    await this.request("uci", "uciok", timeout);
    await this.request("isready", "readyok", timeout);
  }

  /** Post a command and resolve when a line equal to `expect` arrives. */
  private request(cmd: string, expect: string, timeoutMs: number): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        this.inflight.delete(fail);
        this.waiters = this.waiters.filter((w) => w !== waiter);
      };
      const fail = (e: Error) => {
        done();
        reject(e);
      };
      const waiter: LineWaiter = (line) => {
        if (line.trim() !== expect) return false;
        done();
        resolve();
        return true;
      };
      const timer = setTimeout(
        () => this.fatal(new Error(`The chess engine did not respond in time (waiting for "${expect}").`)),
        timeoutMs,
      );
      this.inflight.add(fail);
      this.waiters.push(waiter);
      this.post(cmd);
    });
  }

  private handleLine(line: string): void {
    // A matching waiter removes itself (see `request`) and consumes the line.
    for (const waiter of [...this.waiters]) if (waiter(line)) return;
    this.searchListener?.(line);
  }

  private post(cmd: string): void {
    this.worker?.postMessage(cmd);
  }

  /** Tear down the worker and fail everything in flight. The next request restarts it. */
  private fatal(err: Error): void {
    const fails = [...this.inflight];
    this.inflight.clear();
    this.searchListener = null;
    this.stopCurrent = null;
    this.waiters = [];
    this.worker?.terminate();
    this.worker = null;
    this.readyPromise = null;
    this.optionCache.clear();
    for (const fail of fails) fail(err);
    if (this.terminated) {
      for (const job of this.queue.splice(0)) job.reject(err);
    }
  }
}

function parseFen(fen: string): Chess {
  try {
    return new Chess(fen);
  } catch (e) {
    throw new Error(`Invalid FEN "${fen}": ${(e as Error)?.message ?? e}`, { cause: e });
  }
}

function terminalResult(fen: string, checkmate: boolean): AnalysisResult {
  return {
    fen,
    depth: 0,
    bestMove: null,
    lines: [
      {
        rank: 1,
        depth: 0,
        score: checkmate ? toWhitePov({ type: "mate", value: 0 }, sideToMove(fen)) : { type: "cp", value: 0 },
        pv: [],
        pvSan: [],
      },
    ],
  };
}

/** Create an independent engine (own worker). The worker starts lazily on first use. */
export function createEngine(options?: CreateEngineOptions): EngineApi {
  return new StockfishEngine(options);
}

let singleton: StockfishEngine | null = null;

/** Shared app-wide engine. Re-created transparently if it was terminated. */
export function getEngine(): EngineApi {
  if (!singleton || singleton.terminated) singleton = new StockfishEngine();
  return singleton;
}
