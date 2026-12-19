import { describe, expect, it } from "vitest";
import {
  classifyMove,
  formatScore,
  gameAccuracy,
  moveAccuracy,
  scoreToCp,
  winProbability,
} from "../classify";
import type { Score } from "../types";

const cp = (value: number): Score => ({ type: "cp", value });
const mate = (value: number): Score => ({ type: "mate", value });

describe("winProbability", () => {
  it("uses the lichess logistic curve", () => {
    expect(winProbability(cp(0))).toBeCloseTo(0.5);
    expect(winProbability(cp(100))).toBeCloseTo(1 / (1 + Math.exp(-0.368208)), 6);
    expect(winProbability(cp(-300)) + winProbability(cp(300))).toBeCloseTo(1);
  });
  it("maps mates to 0/1", () => {
    expect(winProbability(mate(3))).toBe(1);
    expect(winProbability(mate(-1))).toBe(0);
  });
});

describe("scoreToCp", () => {
  it("passes cp through and maps mates near ±10000", () => {
    expect(scoreToCp(cp(-45))).toBe(-45);
    expect(scoreToCp(mate(3))).toBe(9997);
    expect(scoreToCp(mate(-2))).toBe(-9998);
    expect(scoreToCp(mate(1))).toBeGreaterThan(scoreToCp(mate(5)));
  });
});

describe("formatScore", () => {
  it("formats centipawns", () => {
    expect(formatScore(cp(123))).toBe("+1.23");
    expect(formatScore(cp(-40))).toBe("-0.40");
    expect(formatScore(cp(0))).toBe("0.00");
    expect(formatScore(cp(-0.4))).toBe("0.00");
  });
  it("formats mates", () => {
    expect(formatScore(mate(3))).toBe("M3");
    expect(formatScore(mate(-2))).toBe("-M2");
  });
  it("flips for black's POV", () => {
    expect(formatScore(cp(123), "b")).toBe("-1.23");
    expect(formatScore(mate(-2), "b")).toBe("M2");
    expect(formatScore(cp(0), "b")).toBe("0.00");
  });
});

describe("classifyMove", () => {
  const before = (score: Score, best = "e2e4") => ({ score, bestMoveUci: best, bestMoveSan: "e4" });

  it("detects best and book moves", () => {
    expect(classifyMove({ before: before(cp(30)), after: cp(25), mover: "w", playedUci: "e2e4" }).quality).toBe("best");
    expect(
      classifyMove({ before: before(cp(30)), after: cp(-200), mover: "w", playedUci: "d2d4", isBook: true }).quality,
    ).toBe("book");
  });

  it("buckets by win-probability drop for white", () => {
    const q = (after: number) =>
      classifyMove({ before: before(cp(0)), after: cp(after), mover: "w", playedUci: "a2a3" }).quality;
    expect(q(-5)).toBe("excellent"); // ~0.5% drop
    expect(q(-40)).toBe("good"); // ~3.7%
    expect(q(-80)).toBe("inaccuracy"); // ~7.3%
    expect(q(-180)).toBe("mistake"); // ~15.9%
    expect(q(-400)).toBe("blunder"); // ~31%
  });

  it("uses the mover's POV for black", () => {
    // Black to move at 0.00; after black's move white is +4 → black blundered.
    const r = classifyMove({ before: before(cp(0), "e7e5"), after: cp(400), mover: "b", playedUci: "f7f6" });
    expect(r.quality).toBe("blunder");
    expect(r.winBefore).toBeCloseTo(0.5);
    expect(r.winAfter).toBeLessThan(0.25);
    expect(r.cpLoss).toBe(400);
    // Black improving its position is never penalised.
    expect(classifyMove({ before: before(cp(0), "e7e5"), after: cp(-50), mover: "b", playedUci: "c7c5" }).quality).toBe(
      "excellent",
    );
  });

  it("does not punish moves that keep a totally winning position", () => {
    const r = classifyMove({ before: before(mate(2)), after: cp(900), mover: "w", playedUci: "a2a3" });
    expect(r.quality).not.toBe("blunder");
    expect(r.cpLoss).toBe(100); // clamped to ±1000 each side
  });

  it("flags throwing away a forced mate into a loss as a blunder", () => {
    expect(classifyMove({ before: before(mate(3)), after: mate(-4), mover: "w", playedUci: "a2a3" }).quality).toBe(
      "blunder",
    );
  });

  it("upgrades an only-move best to brilliant", () => {
    const args = { before: before(cp(50)), after: cp(60), mover: "w" as const, playedUci: "e2e4" };
    expect(classifyMove({ ...args, secondBest: cp(-300) }).quality).toBe("brilliant");
    expect(classifyMove({ ...args, secondBest: cp(30) }).quality).toBe("best");
    // Already trivially winning: just "best".
    expect(classifyMove({ ...args, before: before(cp(1200)), after: cp(1200), secondBest: cp(0) }).quality).toBe("best");
  });

  it("reports cpLoss 0 for the best move and passes best move through", () => {
    const r = classifyMove({ before: before(cp(30)), after: cp(-10), mover: "w", playedUci: "E2E4" });
    expect(r.cpLoss).toBe(0);
    expect(r.bestMoveSan).toBe("e4");
  });
});

describe("accuracy", () => {
  it("scores perfect and terrible moves", () => {
    expect(moveAccuracy(0.6, 0.6)).toBe(100);
    expect(moveAccuracy(0.5, 0.7)).toBe(100);
    expect(moveAccuracy(0.9, 0)).toBeLessThan(5);
    expect(moveAccuracy(0.5, 0.4)).toBeCloseTo(103.1668100711649 * Math.exp(-0.4354415386753951) - 3.166924740191411, 6);
  });
  it("is monotonic in the drop", () => {
    expect(moveAccuracy(0.5, 0.45)).toBeGreaterThan(moveAccuracy(0.5, 0.35));
  });
  it("aggregates a game", () => {
    expect(gameAccuracy([])).toBeNull();
    const perfect = Array.from({ length: 20 }, () => ({ winBefore: 0.5, winAfter: 0.5 }));
    expect(gameAccuracy(perfect)).toBeCloseTo(100);
    const withBlunder = [...perfect.slice(0, 19), { winBefore: 0.5, winAfter: 0.1 }];
    const acc = gameAccuracy(withBlunder)!;
    expect(acc).toBeLessThan(100);
    expect(acc).toBeGreaterThan(50);
  });
});
