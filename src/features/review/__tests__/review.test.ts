import { describe, expect, it } from "vitest";
import type { AnalysisResult, Score } from "@/engine/types";
import { buildTimeline, START_FEN } from "../lib/timeline";
import { detectKeyMoments, evaluatePosition, reviewGame, type MoveReview } from "../lib/review";

const cp = (value: number): Score => ({ type: "cp", value });
const result = (fen: string, score: Score, best: string | null, bestSan: string | null = null): AnalysisResult => ({
  fen,
  depth: 14,
  bestMove: best,
  lines: [{ rank: 1, depth: 14, score, pv: best ? [best] : [], pvSan: bestSan ? [bestSan] : [] }],
});

describe("evaluatePosition", () => {
  it("returns null when unanalysed", () => {
    expect(evaluatePosition(START_FEN, undefined)).toBeNull();
  });
  it("handles checkmate locally", () => {
    const t = buildTimeline(START_FEN, ["f3", "e5", "g4", "Qh4#"]);
    const e = evaluatePosition(t.fens[4], undefined)!;
    expect(e.terminal).toEqual({ kind: "checkmate", winner: "b" });
    expect(e.whiteWin).toBe(0);
  });
  it("handles stalemate locally", () => {
    const e = evaluatePosition("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", undefined)!;
    expect(e.terminal?.kind).toBe("stalemate");
    expect(e.whiteWin).toBe(50);
  });
});

describe("reviewGame", () => {
  // 1. f3 e5 2. g4?? Qh4#
  const t = buildTimeline(START_FEN, ["f3", "e5", "g4", "Qh4#"]);
  const scores = [cp(30), cp(-150), cp(-150), cp(-900)];
  const bests = ["e2e4", "e7e5", "e2e4", "d8h4"];
  const bestSans = ["e4", "e5", "e4", "Qh4#"];
  const analyses = new Map(t.fens.slice(0, 4).map((f, i) => [f, result(f, scores[i], bests[i], bestSans[i])]));
  const lookup = (fen: string) => analyses.get(fen);

  it("classifies every move and summarises per side", () => {
    const r = reviewGame(t, lookup, { isBookMove: () => false });
    expect(r.complete).toBe(true);
    expect(r.analyzed).toBe(5);
    expect(r.moves.map((m) => m.quality)).toEqual(["mistake", "best", "blunder", "best"]);
    expect(r.sides.w.counts.blunder).toBe(1);
    expect(r.sides.w.counts.mistake).toBe(1);
    expect(r.sides.b.counts.best).toBe(2);
    expect(r.sides.b.accuracy).toBeGreaterThan(95);
    expect(r.sides.w.accuracy!).toBeLessThan(r.sides.b.accuracy!);
    expect(r.sides.w.moves).toBe(2);
    expect(r.moves[3].whiteWinAfter).toBe(0);
  });

  it("marks consecutive book moves only from the standard start", () => {
    const book = new Set(["f3", "e5"]);
    const r = reviewGame(t, lookup, { isBookMove: (_b, san) => book.has(san) });
    expect(r.moves.map((m) => m.book)).toEqual([true, true, false, false]);
    expect(r.moves[0].quality).toBe("book");
    expect(r.bookPlies).toBe(2);
  });

  it("is partial while analysis is incomplete", () => {
    const partial = (fen: string) => (fen === t.fens[0] || fen === t.fens[1] ? analyses.get(fen) : undefined);
    const r = reviewGame(t, partial);
    expect(r.complete).toBe(false);
    expect(r.moves[0].quality).not.toBeNull();
    expect(r.moves[1].quality).toBeNull();
    expect(r.sides.b.accuracy).toBeNull();
    expect(r.sides.w.accuracy).not.toBeNull();
  });

  it("survives a throwing classifier", () => {
    const r = reviewGame(t, lookup, {
      classify: () => {
        throw new Error("boom");
      },
    });
    expect(r.moves.every((m) => m.classification === null)).toBe(true);
  });

  it("surfaces key moments", () => {
    const r = reviewGame(t, lookup);
    expect(r.keyMoments.map((k) => k.san)).toContain("g4");
    expect(r.keyMoments.find((k) => k.san === "g4")!.moverDelta).toBeLessThan(-12);
  });
});

describe("detectKeyMoments", () => {
  const t = buildTimeline(START_FEN, ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nd4", "Nxe5", "Qg5"]);
  const mk = (k: number, before: number, after: number, quality: MoveReview["quality"] = "good"): MoveReview => ({
    move: t.moves[k],
    book: false,
    classification: null,
    quality,
    accuracy: null,
    whiteWinBefore: before,
    whiteWinAfter: after,
  });

  it("ranks by swing, caps the count and returns game order", () => {
    const moves = [
      mk(0, 50, 50),
      mk(1, 50, 52), // black loses 2 — ignored
      mk(2, 52, 30, "mistake"), // white -22
      mk(3, 30, 70, "blunder"), // black -40
      mk(4, 70, 71),
      mk(5, 71, 55, "inaccuracy"), // black +16 — improvement, ignored
      mk(6, 55, 20, "blunder"), // white -35
      mk(7, 20, 20, "brilliant"),
    ];
    const km = detectKeyMoments(moves, { max: 3 });
    expect(km.map((k) => k.moveIndex)).toEqual([3, 6, 7]);
    expect(km[0]).toMatchObject({ ply: 4, color: "b", moverDelta: -40 });
  });

  it("ignores unanalysed moves", () => {
    expect(detectKeyMoments([{ ...mk(0, 0, 0), whiteWinAfter: null }])).toEqual([]);
  });
});
