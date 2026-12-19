import { describe, expect, it } from "vitest";
import { BOT_LEVELS, getBotLevel, pickBotMove } from "../levels";
import type { EngineLine } from "../types";

const line = (rank: number, move: string, cp: number): EngineLine => ({
  rank,
  depth: 5,
  score: { type: "cp", value: cp },
  pv: [move],
  pvSan: [],
});

describe("BOT_LEVELS", () => {
  it("has 8 levels, weakest first, with sane engine settings", () => {
    expect(BOT_LEVELS).toHaveLength(8);
    BOT_LEVELS.forEach((l, i) => {
      expect(l.id).toBe(i + 1);
      expect(l.skill).toBeGreaterThanOrEqual(0);
      expect(l.skill).toBeLessThanOrEqual(20);
      expect(l.name.length).toBeGreaterThan(0);
      expect(l.blurb.length).toBeGreaterThan(0);
      if (i > 0) {
        expect(l.elo).toBeGreaterThan(BOT_LEVELS[i - 1].elo);
        expect(l.depth).toBeGreaterThanOrEqual(BOT_LEVELS[i - 1].depth);
      }
    });
    expect(BOT_LEVELS[0].elo).toBeLessThanOrEqual(500);
    expect(BOT_LEVELS[7].elo).toBeGreaterThanOrEqual(2400);
    expect(getBotLevel(0).id).toBe(1);
    expect(getBotLevel(99).id).toBe(8);
  });
});

describe("pickBotMove", () => {
  const legal = ["e2e4", "d2d4", "g1f3", "a2a3"];
  const lines = [line(1, "e2e4", 40), line(2, "d2d4", 30), line(3, "a2a3", -300)];

  it("plays the engine move at full strength", () => {
    expect(pickBotMove({ level: BOT_LEVELS[7], lines, legalMoves: legal, mover: "w", engineBest: "g1f3" })).toBe("g1f3");
  });

  it("plays a random legal move when the random roll hits", () => {
    const rolls = [0.0, 0.99];
    const rng = () => rolls.shift() ?? 0;
    expect(pickBotMove({ level: BOT_LEVELS[0], lines, legalMoves: legal, mover: "w", engineBest: "e2e4", rng })).toBe(
      "a2a3",
    );
  });

  it("samples near-best candidates far more often than bad ones", () => {
    const level = { ...BOT_LEVELS[2], randomMoveChance: 0 };
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const m = pickBotMove({ level, lines, legalMoves: legal, mover: "w", engineBest: "e2e4", rng })!;
      counts[m] = (counts[m] ?? 0) + 1;
    }
    expect(counts.e2e4).toBeGreaterThan(counts.d2d4 * 0.9);
    expect(counts.d2d4).toBeGreaterThan(400);
    expect(counts.a2a3 ?? 0).toBeLessThan(50);
  });

  it("respects the mover's POV for black", () => {
    const level = { ...BOT_LEVELS[3], randomMoveChance: 0, temperatureCp: 1 };
    const black = [line(1, "e7e5", -50), line(2, "a7a6", 200)];
    expect(
      pickBotMove({ level, lines: black, legalMoves: ["e7e5", "a7a6"], mover: "b", engineBest: null, rng: () => 0.5 }),
    ).toBe("e7e5");
  });

  it("handles no legal moves and illegal candidates", () => {
    expect(pickBotMove({ level: BOT_LEVELS[0], lines, legalMoves: [], mover: "w", engineBest: null })).toBeNull();
    expect(
      pickBotMove({ level: BOT_LEVELS[7], lines: [line(1, "h7h8", 0)], legalMoves: ["a2a3"], mover: "w", engineBest: "zz" }),
    ).toBe("a2a3");
  });
});
