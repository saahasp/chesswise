import { useEffect, useMemo, useRef, useState } from "react";
import type { AnalysisResult } from "@/engine";
import { coach, type Hint, type MoveExplanation } from "@/features/coach";
import type { AnalysisQueue } from "../game/analysisQueue";
import type { Color } from "@/components/board/types";
import type { PlayedMove } from "../game/types";

/** Analysis of `fen` from the queue, or null while pending / disabled. */
export function useQueuedAnalysis(
  queue: AnalysisQueue,
  fen: string,
  enabled: boolean,
  /** Wait this long before queueing (avoids a backlog while scrubbing through history). */
  delayMs = 0,
): AnalysisResult | null {
  const [entry, setEntry] = useState<{ fen: string; result: AnalysisResult } | null>(null);

  useEffect(() => {
    if (!enabled || queue.peek(fen)) return;
    let live = true;
    const run = () =>
      queue.analyze(fen).then(
        (result) => live && setEntry({ fen, result }),
        () => undefined,
      );
    const timer = delayMs > 0 ? window.setTimeout(run, delayMs) : (run(), undefined);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [queue, fen, enabled, delayMs]);

  if (!enabled) return null;
  return queue.peek(fen) ?? (entry?.fen === fen ? entry.result : null);
}

/** Stable key for a move so feedback survives takebacks / replays correctly. */
export const moveKey = (m: PlayedMove) => `${m.fenBefore}|${m.uci}`;

export type FeedbackEntry =
  | { status: "pending" }
  | { status: "ready"; explanation: MoveExplanation }
  | { status: "error"; message: string };

/**
 * After each of the player's moves, analyse before/after positions and ask the coach to
 * explain it. Only moves made while the page is open are explained (resumed games don't
 * re-analyse the whole history).
 */
export function useMoveFeedback({
  queue,
  moves,
  playerColor,
  enabled,
  gameId,
}: {
  queue: AnalysisQueue;
  moves: readonly PlayedMove[];
  playerColor: Color;
  enabled: boolean;
  gameId: string | null;
}): Record<string, FeedbackEntry> {
  const [feedback, setFeedback] = useState<{ gameId: string | null; map: Record<string, FeedbackEntry> }>({
    gameId,
    map: {},
  });
  const started = useRef(new Set<string>());
  // Moves that already existed when this game was first seen (e.g. resumed from storage).
  const baseline = useRef<{ gameId: string | null; count: number }>({ gameId, count: moves.length });

  useEffect(() => {
    if (baseline.current.gameId !== gameId) baseline.current = { gameId, count: moves.length };
  }, [gameId, moves.length]);

  const last = [...moves].reverse().find((m) => m.color === playerColor);
  const lastIndex = last ? moves.lastIndexOf(last) : -1;

  useEffect(() => {
    if (!enabled || !last || !gameId) return;
    if (baseline.current.gameId === gameId && lastIndex < baseline.current.count) return;
    const key = moveKey(last);
    const tag = `${gameId}|${key}`;
    if (started.current.has(tag)) return;
    started.current.add(tag);

    const put = (entry: FeedbackEntry) =>
      setFeedback((prev) => {
        const map = prev.gameId === gameId ? prev.map : {};
        return { gameId, map: { ...map, [key]: entry } };
      });
    put({ status: "pending" });

    (async () => {
      try {
        const before = await queue.analyze(last.fenBefore);
        const after = await queue.analyze(last.fenAfter);
        const explanation = coach.explainMove({ fenBefore: last.fenBefore, moveUci: last.uci, before, after });
        put({ status: "ready", explanation });
      } catch (err) {
        started.current.delete(tag);
        put({ status: "error", message: err instanceof Error ? err.message : String(err) });
      }
    })();
  }, [enabled, last, lastIndex, gameId, queue]);

  return feedback.gameId === gameId ? feedback.map : {};
}

/** Progressive hints for the live position; reveal one level at a time. */
export function useHints(analysis: AnalysisResult | null, fen: string) {
  const [revealed, setRevealed] = useState<{ fen: string; count: number }>({ fen, count: 0 });
  const hints: Hint[] = useMemo(() => {
    if (!analysis) return [];
    try {
      return [...coach.getHints(fen, analysis)].sort((a, b) => a.level - b.level);
    } catch {
      return [];
    }
  }, [analysis, fen]);
  const count = revealed.fen === fen ? Math.min(revealed.count, hints.length) : 0;
  return {
    hints,
    shown: hints.slice(0, count),
    ready: hints.length > 0,
    canReveal: count < hints.length,
    reveal: () => setRevealed({ fen, count: count + 1 }),
  };
}

/** Lichess-style accuracy (0..100) from the coach's win-probability classifications. */
export function accuracyFrom(entries: FeedbackEntry[]): number | undefined {
  const scores = entries.flatMap((e) => {
    if (e.status !== "ready") return [];
    const { winBefore, winAfter } = e.explanation.classification;
    const drop = Math.max(0, (winBefore - winAfter) * 100);
    return [Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669))];
  });
  if (!scores.length) return undefined;
  return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
}
