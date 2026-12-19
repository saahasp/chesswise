/**
 * Engine-result cache keyed by position (piece placement, side, castling, ep) and MultiPV.
 * Lives in memory and is mirrored to sessionStorage so a refresh doesn't re-run analysis.
 */
import type { AnalysisResult } from "@/engine/types";
import { positionKey } from "../lib/timeline";

const PREFIX = "chesswise:review:a1:";
const MAX_PV = 12;

export interface AnalysisCache {
  get(fen: string, minDepth: number, multiPv: number): AnalysisResult | undefined;
  set(fen: string, result: AnalysisResult, multiPv: number): void;
  clear(): void;
}

function storage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function compact(result: AnalysisResult): AnalysisResult {
  return {
    fen: result.fen,
    depth: result.depth,
    bestMove: result.bestMove,
    lines: result.lines.map((l) => ({
      rank: l.rank,
      depth: l.depth,
      score: l.score,
      pv: l.pv.slice(0, MAX_PV),
      pvSan: l.pvSan.slice(0, MAX_PV),
    })),
  };
}

export function createAnalysisCache(persist = true): AnalysisCache {
  const mem = new Map<string, AnalysisResult>();
  const keyOf = (fen: string, multiPv: number) => `${multiPv}|${positionKey(fen)}`;

  const read = (key: string): AnalysisResult | undefined => {
    const hit = mem.get(key);
    if (hit || !persist) return hit;
    const s = storage();
    if (!s) return undefined;
    try {
      const raw = s.getItem(PREFIX + key);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as AnalysisResult;
      if (!parsed || !Array.isArray(parsed.lines) || typeof parsed.depth !== "number") return undefined;
      mem.set(key, parsed);
      return parsed;
    } catch {
      return undefined;
    }
  };

  return {
    get(fen, minDepth, multiPv) {
      // A result with more lines also answers a request for fewer.
      for (const mpv of [multiPv, 2, 3, 5].filter((m, i, a) => m >= multiPv && a.indexOf(m) === i)) {
        const r = read(keyOf(fen, mpv));
        if (r && r.depth >= minDepth && r.lines.length > 0) {
          return mpv === multiPv ? r : { ...r, lines: r.lines.slice(0, multiPv) };
        }
      }
      return undefined;
    },
    set(fen, result, multiPv) {
      const key = keyOf(fen, multiPv);
      const prev = mem.get(key);
      if (prev && prev.depth > result.depth) return;
      const value = compact(result);
      mem.set(key, value);
      if (!persist) return;
      try {
        storage()?.setItem(PREFIX + key, JSON.stringify(value));
      } catch {
        /* quota exceeded — memory cache still works */
      }
    },
    clear() {
      mem.clear();
      const s = storage();
      if (!s) return;
      try {
        for (let i = s.length - 1; i >= 0; i--) {
          const k = s.key(i);
          if (k?.startsWith(PREFIX)) s.removeItem(k);
        }
      } catch {
        /* ignore */
      }
    },
  };
}

/** Shared app-wide cache for the review page. */
export const reviewCache = createAnalysisCache();
