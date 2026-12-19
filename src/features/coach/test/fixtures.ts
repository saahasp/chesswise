/** Hand-built engine analysis fixtures (no real engine in unit tests). */
import { Chess } from "chess.js";
import type { AnalysisResult, Score } from "@/engine/types";

/** Build an AnalysisResult for `fen` whose top line is `pv` with `score` (white POV). */
export function analysis(
  fen: string,
  pv: string[],
  score: Score,
  extra: { pv: string[]; score: Score }[] = [],
): AnalysisResult {
  const mkLine = (moves: string[], s: Score, rank: number) => {
    const chess = new Chess(fen);
    const pvSan: string[] = [];
    for (const uci of moves) {
      const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      pvSan.push(m.san);
    }
    return { rank, depth: 18, score: s, pv: moves, pvSan };
  };
  const lines = [mkLine(pv, score, 1), ...extra.map((e, i) => mkLine(e.pv, e.score, i + 2))];
  return { fen, depth: 18, bestMove: pv[0] ?? null, lines };
}

export const cp = (value: number): Score => ({ type: "cp", value });
export const mate = (value: number): Score => ({ type: "mate", value });

/** FEN after playing UCI moves from `fen`. */
export function play(fen: string, ...moves: string[]): string {
  const chess = new Chess(fen);
  for (const uci of moves)
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return chess.fen();
}

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
