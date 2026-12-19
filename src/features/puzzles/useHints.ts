import { useCallback, useEffect, useRef, useState } from "react";
import { getEngine } from "@/engine";
import { coach, type Hint } from "@/features/coach";
import { applyUci } from "./logic/chess";
import { dataHints } from "./logic/hints";
import { expectedMove, type SessionState } from "./logic/session";

/** Becomes true once the engine has loaded at least once during this page visit. */
let engineReady = false;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

/** Warm the engine in the background so later hints can come from the coach. Never throws. */
function warmEngine() {
  if (engineReady) return;
  try {
    getEngine()
      .ready()
      .then(() => {
        engineReady = true;
      })
      .catch(() => {});
  } catch {
    /* engine unavailable — data hints keep working */
  }
}

async function coachHints(fen: string, expected: string, signal: AbortSignal): Promise<Hint[] | null> {
  if (!engineReady) return null;
  try {
    const analysis = await withTimeout(getEngine().analyze(fen, { depth: 16, signal }), 5000);
    if (signal.aborted) return null;
    const best = analysis.bestMove;
    // Only trust the coach when its best move agrees with the verified solution
    // (or is an alternative checkmate, which the trainer also accepts).
    const agrees = best === expected || (best != null && applyUci(fen, best)?.checkmate === true);
    if (!agrees) return null;
    const hints = coach.getHints(fen, analysis);
    return hints.length > 0 ? hints : null;
  } catch {
    return null;
  }
}

interface HintState {
  fen: string;
  hints: Hint[];
  shown: number; // how many levels are revealed
}

/**
 * Progressive hints for the current puzzle position. Uses the coach (engine-backed) when the
 * engine is already loaded; otherwise falls back to data-driven hints built from the puzzle's
 * themes and verified solution, and warms the engine for next time.
 */
export function useHints(session: SessionState) {
  const [state, setState] = useState<HintState | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const current = state && state.fen === session.fen ? state : null;
  const visible = current ? current.hints.slice(0, current.shown) : [];
  const exhausted = current ? current.shown >= current.hints.length : false;

  const requestHint = useCallback(async () => {
    const expected = expectedMove(session);
    if (!expected) return;
    if (current) {
      setState({ ...current, shown: Math.min(current.hints.length, current.shown + 1) });
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const fen = session.fen;
    let hints: Hint[] | null = null;
    if (engineReady) {
      setLoading(true);
      hints = await coachHints(fen, expected, ctrl.signal);
      setLoading(false);
      if (ctrl.signal.aborted) return;
    } else {
      warmEngine();
    }
    setState({ fen, hints: hints ?? dataHints(session.puzzle, fen, expected), shown: 1 });
  }, [session, current]);

  return { hints: visible, latest: visible[visible.length - 1] ?? null, exhausted, loading, requestHint };
}
