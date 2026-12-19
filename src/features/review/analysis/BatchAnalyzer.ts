/**
 * Runs the engine over every position of a game, one at a time, skipping anything already
 * cached. Framework-agnostic external store (subscribe / getSnapshot) for useSyncExternalStore.
 */
import type { AnalysisResult, EngineApi } from "@/engine/types";
import type { AnalysisCache } from "./cache";
import { terminalState } from "../lib/timeline";

export type BatchStatus = "idle" | "running" | "done" | "cancelled" | "error";

export interface BatchSnapshot {
  status: BatchStatus;
  done: number;
  total: number;
  error: string | null;
  /** bumps whenever new results land, so consumers can recompute derived data */
  version: number;
  /** cached-result lookup; a new function identity accompanies every version bump */
  lookup: (fen: string) => AnalysisResult | undefined;
}

export interface BatchOptions {
  depth: number;
  multiPv?: number;
}

export class BatchAnalyzer {
  private snapshot: BatchSnapshot;
  private listeners = new Set<() => void>();
  private fens: string[] = [];
  private generation = 0;
  private controller: AbortController | null = null;
  private engine: EngineApi | null = null;
  private readonly opts: Required<BatchOptions>;

  constructor(
    private readonly createEngine: () => EngineApi,
    private readonly cache: AnalysisCache,
    opts: BatchOptions,
  ) {
    this.opts = { multiPv: 1, ...opts };
    this.snapshot = { status: "idle", done: 0, total: 0, error: null, version: 0, lookup: this.makeLookup() };
  }

  private makeLookup() {
    return (fen: string) => this.cache.get(fen, this.opts.depth, this.opts.multiPv);
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = () => this.snapshot;

  private emit(patch: Partial<Omit<BatchSnapshot, "lookup">>) {
    const bumped = patch.version !== undefined && patch.version !== this.snapshot.version;
    this.snapshot = { ...this.snapshot, ...patch, lookup: bumped ? this.makeLookup() : this.snapshot.lookup };
    for (const fn of this.listeners) fn();
  }

  private needsWork(fen: string) {
    return !terminalState(fen) && !this.cache.get(fen, this.opts.depth, this.opts.multiPv);
  }

  private countDone() {
    return this.fens.reduce((n, f) => n + (this.needsWork(f) ? 0 : 1), 0);
  }

  /** Sets the positions to analyse. Starts automatically unless the user cancelled. */
  setPositions(fens: readonly string[]) {
    this.fens = [...fens];
    const done = this.countDone();
    const total = this.fens.length;
    if (this.snapshot.status === "cancelled" || this.snapshot.status === "error") {
      this.emit({ done, total, version: this.snapshot.version + 1 });
      return;
    }
    if (done === total) {
      this.emit({ status: "done", done, total, version: this.snapshot.version + 1 });
      return;
    }
    this.emit({ done, total });
    if (this.snapshot.status !== "running") void this.run();
  }

  start() {
    if (this.snapshot.status === "running") return;
    void this.run();
  }

  cancel() {
    if (this.snapshot.status !== "running") return;
    this.generation++;
    this.controller?.abort();
    this.controller = null;
    try {
      this.engine?.stop();
    } catch {
      /* ignore */
    }
    this.emit({ status: "cancelled" });
  }

  /**
   * Stops work and frees the engine worker. The analyzer stays usable: the next
   * `setPositions` / `start` spins up a fresh engine (this keeps React StrictMode happy).
   */
  shutdown() {
    this.generation++;
    this.controller?.abort();
    this.controller = null;
    try {
      this.engine?.terminate();
    } catch {
      /* ignore */
    }
    this.engine = null;
    if (this.snapshot.status === "running") this.emit({ status: "idle" });
  }

  private async run() {
    const gen = ++this.generation;
    this.emit({ status: "running", error: null, done: this.countDone(), total: this.fens.length });
    try {
      let engine = this.engine;
      if (!engine) {
        engine = this.createEngine();
        this.engine = engine;
        await engine.ready();
      }
      for (;;) {
        if (gen !== this.generation) return;
        const fen = this.fens.find((f) => this.needsWork(f));
        if (!fen) break;
        const controller = new AbortController();
        this.controller = controller;
        const result = await engine.analyze(fen, {
          depth: this.opts.depth,
          multiPv: this.opts.multiPv,
          signal: controller.signal,
        });
        if (gen !== this.generation || controller.signal.aborted) return;
        // Store even if the engine reports a slightly lower depth than asked, to avoid loops.
        this.cache.set(fen, { ...result, depth: Math.max(result.depth, this.opts.depth) }, this.opts.multiPv);
        this.emit({ done: this.countDone(), version: this.snapshot.version + 1 });
      }
      if (gen === this.generation) this.emit({ status: "done", done: this.countDone(), version: this.snapshot.version + 1 });
    } catch (e) {
      if (gen !== this.generation) return;
      if ((e as Error)?.name === "AbortError") return;
      try {
        this.engine?.terminate();
      } catch {
        /* ignore */
      }
      this.engine = null;
      this.emit({ status: "error", error: friendlyEngineError(e) });
    }
  }
}

export function friendlyEngineError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/worker|wasm|load|fetch|not implemented/i.test(msg)) {
    return "The analysis engine couldn't start in this browser. Try reloading the page.";
  }
  return `The engine stopped unexpectedly (${msg}).`;
}
