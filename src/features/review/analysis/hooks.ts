import { useEffect, useState, useSyncExternalStore } from "react";
import { createEngine } from "@/engine";
import { BatchAnalyzer, type BatchSnapshot } from "./BatchAnalyzer";
import { LiveAnalyzer, type LiveSnapshot } from "./LiveAnalyzer";
import { reviewCache } from "./cache";

export const REVIEW_DEPTH = 14;
/** Two lines per position so the classifier can spot only-moves (brilliancies). */
export const REVIEW_MULTIPV = 2;
export const LIVE_DEPTH = 18;
export const LIVE_MULTIPV = 3;

/** Whole-game analysis on a dedicated engine instance. */
export function useBatchAnalysis(fens: readonly string[] | null): BatchSnapshot & {
  cancel: () => void;
  resume: () => void;
} {
  const [analyzer] = useState(() => new BatchAnalyzer(createEngine, reviewCache, { depth: REVIEW_DEPTH, multiPv: REVIEW_MULTIPV }));
  const snap = useSyncExternalStore(analyzer.subscribe, analyzer.getSnapshot, analyzer.getSnapshot);

  const key = fens ? fens.join("\n") : "";
  useEffect(() => {
    if (key) analyzer.setPositions(key.split("\n"));
  }, [analyzer, key]);

  useEffect(() => () => analyzer.shutdown(), [analyzer]);

  return { ...snap, cancel: () => analyzer.cancel(), resume: () => analyzer.start() };
}

/** MultiPV lines for the displayed position, on a second engine instance. */
export function useLiveLines(fen: string | null, enabled: boolean): LiveSnapshot {
  const [analyzer] = useState(
    () => new LiveAnalyzer(createEngine, reviewCache, { depth: LIVE_DEPTH, multiPv: LIVE_MULTIPV }),
  );
  const snap = useSyncExternalStore(analyzer.subscribe, analyzer.getSnapshot, analyzer.getSnapshot);
  const target = enabled ? fen : null;
  useEffect(() => {
    analyzer.setPosition(target);
  }, [analyzer, target]);
  useEffect(() => () => analyzer.shutdown(), [analyzer]);
  return snap.fen === target ? snap : { fen: target, result: null, searching: !!target, error: null };
}

