/**
 * Streams MultiPV analysis for whatever position is on the board, on its own engine instance
 * so it runs alongside the whole-game pass. Requests are debounced and superseded.
 */
import type { AnalysisResult, EngineApi } from "@/engine/types";
import type { AnalysisCache } from "./cache";
import { friendlyEngineError } from "./BatchAnalyzer";
import { terminalState } from "../lib/timeline";

export interface LiveSnapshot {
  fen: string | null;
  result: AnalysisResult | null;
  /** true while the search for `fen` is still deepening */
  searching: boolean;
  error: string | null;
}

export interface LiveOptions {
  depth: number;
  multiPv: number;
  debounceMs?: number;
}

export class LiveAnalyzer {
  private snapshot: LiveSnapshot = { fen: null, result: null, searching: false, error: null };
  private listeners = new Set<() => void>();
  private engine: EngineApi | null = null;
  private enginePromise: Promise<EngineApi> | null = null;
  private controller: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private request = 0;

  constructor(
    private readonly createEngine: () => EngineApi,
    private readonly cache: AnalysisCache,
    private readonly opts: LiveOptions,
  ) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = () => this.snapshot;

  private emit(next: LiveSnapshot) {
    this.snapshot = next;
    for (const fn of this.listeners) fn();
  }

  private getEngine(): Promise<EngineApi> {
    if (!this.enginePromise) {
      this.enginePromise = (async () => {
        const engine = this.createEngine();
        this.engine = engine;
        await engine.ready();
        return engine;
      })();
      this.enginePromise.catch(() => {
        this.enginePromise = null;
        this.engine = null;
      });
    }
    return this.enginePromise;
  }

  /** Analyse `fen` (null = idle). Cached results are served immediately. */
  setPosition(fen: string | null) {
    if (fen === this.snapshot.fen) return;
    const id = ++this.request;
    this.controller?.abort();
    this.controller = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;

    if (!fen || terminalState(fen)) {
      this.emit({ fen, result: null, searching: false, error: null });
      return;
    }
    const cached = this.cache.get(fen, this.opts.depth, this.opts.multiPv);
    if (cached) {
      this.emit({ fen, result: cached, searching: false, error: null });
      return;
    }
    const partial = this.cache.get(fen, 0, this.opts.multiPv) ?? this.cache.get(fen, 0, 2) ?? this.cache.get(fen, 0, 1) ?? null;
    this.emit({ fen, result: partial, searching: true, error: null });

    this.timer = setTimeout(() => {
      this.timer = null;
      void this.search(id, fen);
    }, this.opts.debounceMs ?? 120);
  }

  private async search(id: number, fen: string) {
    const controller = new AbortController();
    this.controller = controller;
    const live = () => id === this.request && !controller.signal.aborted;
    try {
      const engine = await this.getEngine();
      if (!live()) return;
      const result = await engine.analyze(fen, {
        depth: this.opts.depth,
        multiPv: this.opts.multiPv,
        signal: controller.signal,
        onUpdate: (p) => {
          if (live() && p.lines.length > 0) this.emit({ fen, result: p, searching: true, error: null });
        },
      });
      if (!live()) return;
      if (result.lines.length > 0) this.cache.set(fen, result, this.opts.multiPv);
      this.emit({ fen, result: result.lines.length ? result : this.snapshot.result, searching: false, error: null });
    } catch (e) {
      if (!live() || (e as Error)?.name === "AbortError") return;
      this.emit({ fen, result: this.snapshot.result, searching: false, error: friendlyEngineError(e) });
    }
  }

  /** Stops work and frees the worker; a later `setPosition` starts a fresh engine. */
  shutdown() {
    this.request++;
    this.controller?.abort();
    this.controller = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    try {
      this.engine?.terminate();
    } catch {
      /* ignore */
    }
    this.engine = null;
    this.enginePromise = null;
    this.emit({ ...this.snapshot, fen: null, searching: false });
  }
}
