import { describe, expect, it } from "vitest";
import type { Puzzle } from "../data/types";
import { DEFAULT_RD, MIN_RD, expectedScore, updateRating } from "./rating";
import { pickNextPuzzle, pickRushPuzzle, rushTargetRating, themeCounts } from "./selection";
import { createSession, expectedMove, sessionReducer, type SessionAction, type SessionState } from "./session";
import { dataHints, primaryTheme } from "./hints";
import { applyUci, parseUci, toUci } from "./chess";

// Scholar's mate: black blunders with ...Nf6?? and Qxf7 is mate.
const SCHOLAR: Puzzle = {
  id: "scholar",
  fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
  moves: ["g8f6", "h5f7"],
  rating: 700,
  themes: ["mate", "mateIn1", "opening"],
};

// After ...Qd7?? the knight forks king and queen: Nf6+ Ke7 Nxd7.
const FORK: Puzzle = {
  id: "fork",
  fen: "3qk3/8/8/8/4N3/8/8/4K3 b - - 0 1",
  moves: ["d8d7", "e4f6", "e8e7", "f6d7"],
  rating: 900,
  themes: ["fork", "endgame", "short"],
};

function run(s: SessionState, ...actions: SessionAction[]): SessionState {
  return actions.reduce(sessionReducer, s);
}

describe("chess helpers", () => {
  it("round-trips uci", () => {
    expect(toUci(parseUci("e7e8q"))).toBe("e7e8q");
    expect(parseUci("g1f3")).toEqual({ from: "g1", to: "f3" });
  });
  it("rejects illegal moves", () => {
    expect(applyUci(SCHOLAR.fen, "e2e5")).toBeNull();
  });
});

describe("session reducer", () => {
  it("plays the setup move and hands the turn to the player", () => {
    const s = run(createSession(SCHOLAR), { type: "setupDone" });
    expect(s.status).toBe("player");
    expect(s.playerColor).toBe("w");
    expect(s.lastMove).toEqual({ from: "g8", to: "f6" });
    expect(expectedMove(s)).toBe("h5f7");
  });

  it("solves a mate in one cleanly", () => {
    const s = run(createSession(SCHOLAR), { type: "setupDone" }, { type: "move", uci: "h5f7" });
    expect(s.status).toBe("solved");
    expect(s.outcome).toBe("solved");
    expect(s.feedback?.kind).toBe("correct");
  });

  it("marks a wrong move as failed but lets the player retry", () => {
    let s = run(createSession(SCHOLAR), { type: "setupDone" }, { type: "move", uci: "h5e5" });
    expect(s.status).toBe("player");
    expect(s.outcome).toBe("failed");
    expect(s.mistakes).toBe(1);
    expect(s.feedback?.kind).toBe("wrong");
    s = sessionReducer(s, { type: "move", uci: "h5f7" });
    expect(s.status).toBe("solved");
    expect(s.outcome).toBe("failed"); // first result sticks
  });

  it("ignores illegal moves entirely", () => {
    const s0 = run(createSession(SCHOLAR), { type: "setupDone" });
    expect(sessionReducer(s0, { type: "move", uci: "a1a8" })).toBe(s0);
  });

  it("accepts an alternative checkmate", () => {
    // White to move: Ra8# and Rb8# both mate (king h8 boxed by pawns g7/h7).
    const p: Puzzle = {
      id: "alt",
      fen: "6k1/5ppp/8/8/8/8/5PPP/RR4K1 b - - 0 1",
      moves: ["g8h8", "a1a8"],
      rating: 600,
      themes: ["mate", "mateIn1", "backRank"],
    };
    const s = run(createSession(p), { type: "setupDone" }, { type: "move", uci: "b1b8" });
    expect(s.status).toBe("solved");
    expect(s.outcome).toBe("solved");
  });

  it("auto-plays opponent replies in multi-move puzzles", () => {
    let s = run(createSession(FORK), { type: "setupDone" }, { type: "move", uci: "e4f6" });
    expect(s.status).toBe("opponent");
    s = sessionReducer(s, { type: "opponentReply" });
    expect(s.status).toBe("player");
    expect(expectedMove(s)).toBe("f6d7");
    s = sessionReducer(s, { type: "move", uci: "f6d7" });
    expect(s.status).toBe("solved");
    expect(s.played.map((m) => m.by)).toEqual(["opponent", "player", "opponent", "player"]);
  });

  it("ignores moves while waiting for the opponent", () => {
    const s = run(createSession(FORK), { type: "setupDone" }, { type: "move", uci: "e4f6" });
    expect(sessionReducer(s, { type: "move", uci: "e1e2" })).toBe(s);
  });

  it("hints count as a failed attempt", () => {
    const s = run(createSession(FORK), { type: "setupDone" }, { type: "hint" });
    expect(s.hintsUsed).toBe(1);
    expect(s.outcome).toBe("failed");
  });

  it("reveals the solution step by step", () => {
    let s = run(createSession(FORK), { type: "setupDone" }, { type: "reveal" });
    expect(s.status).toBe("revealing");
    expect(s.outcome).toBe("failed");
    s = run(s, { type: "revealStep" }, { type: "revealStep" });
    expect(s.status).toBe("revealing");
    s = sessionReducer(s, { type: "revealStep" });
    expect(s.status).toBe("revealed");
    expect(s.ply).toBe(4);
  });

  it("retry restarts the board but keeps the rated outcome", () => {
    const solved = run(createSession(SCHOLAR), { type: "setupDone" }, { type: "move", uci: "h5f7" });
    const again = sessionReducer(solved, { type: "retry" });
    expect(again.status).toBe("setup");
    expect(again.fen).toBe(SCHOLAR.fen);
    expect(again.outcome).toBe("solved");
  });
});

describe("rating", () => {
  it("expected score is 0.5 for equal ratings and monotonic", () => {
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5);
    expect(expectedScore(1700, 1500)).toBeGreaterThan(0.5);
  });

  it("goes up on a solve and down on a miss, more for surprising results", () => {
    const p = { rating: 1500, rd: 100 };
    const easyWin = updateRating(p, 1100, true);
    const hardWin = updateRating(p, 1900, true);
    const easyLoss = updateRating(p, 1100, false);
    expect(easyWin.delta).toBeGreaterThanOrEqual(0);
    expect(hardWin.delta).toBeGreaterThan(easyWin.delta);
    expect(easyLoss.delta).toBeLessThan(0);
    expect(Math.abs(easyLoss.delta)).toBeGreaterThan(easyWin.delta);
  });

  it("moves faster for new players and shrinks deviation", () => {
    const fresh = updateRating({ rating: 1200, rd: DEFAULT_RD }, 1200, true);
    const settled = updateRating({ rating: 1200, rd: MIN_RD }, 1200, true);
    expect(fresh.delta).toBeGreaterThan(settled.delta);
    expect(fresh.rd).toBeLessThan(DEFAULT_RD);
    expect(settled.rd).toBe(MIN_RD);
  });

  it("survives junk input", () => {
    const r = updateRating({ rating: Number.NaN, rd: Number.NaN }, 1200, true);
    expect(Number.isFinite(r.rating)).toBe(true);
  });
});

describe("selection", () => {
  const mk = (id: string, rating: number, themes: Puzzle["themes"] = ["fork"]): Puzzle => ({
    id,
    fen: SCHOLAR.fen,
    moves: SCHOLAR.moves,
    rating,
    themes,
  });
  const set = [mk("a", 800), mk("b", 1200), mk("c", 1250, ["pin"]), mk("d", 1600), mk("e", 2000, ["pin"])];
  const first = () => 0;

  it("picks the closest unsolved puzzle", () => {
    expect(pickNextPuzzle(set, { rating: 1210, random: first })?.id).toBe("b");
    expect(pickNextPuzzle(set, { rating: 1210, solvedIds: ["b"], random: first })?.id).toBe("c");
  });

  it("avoids the current puzzle and recent ones", () => {
    expect(pickNextPuzzle(set, { rating: 1210, excludeId: "b", recentIds: ["c"], random: first })?.id).not.toMatch(/[bc]/);
  });

  it("falls back to solved puzzles when everything is solved", () => {
    const all = set.map((p) => p.id);
    expect(pickNextPuzzle(set, { rating: 1210, solvedIds: all, random: first })).not.toBeNull();
  });

  it("filters by theme", () => {
    const picks = new Set([0, 0.5, 0.99].map((r) => pickNextPuzzle(set, { rating: 1900, theme: "pin", random: () => r })?.id));
    expect([...picks].every((id) => id === "c" || id === "e")).toBe(true);
    expect(pickNextPuzzle(set, { rating: 1900, theme: "mateIn3" })).toBeNull();
  });

  it("rush climbs in difficulty and never repeats", () => {
    expect(rushTargetRating(10)).toBeGreaterThan(rushTargetRating(0));
    const used: string[] = [];
    for (let i = 0; i < set.length; i++) {
      const p = pickRushPuzzle(set, i, used, first);
      expect(p).not.toBeNull();
      expect(used).not.toContain(p!.id);
      used.push(p!.id);
    }
    expect(pickRushPuzzle(set, 9, used)).toBeNull();
  });

  it("counts themes", () => {
    expect(themeCounts(set).get("pin")).toBe(2);
  });
});

describe("data hints", () => {
  it("builds four progressive hints ending with the move", () => {
    const s = run(createSession(FORK), { type: "setupDone" });
    const hints = dataHints(FORK, s.fen, "e4f6");
    expect(primaryTheme(FORK)).toBe("fork");
    expect(hints.map((h) => h.level)).toEqual([1, 2, 3, 4]);
    expect(hints[1].text).toContain("knight");
    expect(hints[3].text).toContain("Nf6+");
    expect(hints[3].arrows?.[0]).toMatchObject({ from: "e4", to: "f6" });
  });
});
