import { coach } from "./index";
import type { AnalysisResult } from "@/engine/types";
import { analysis, cp, mate, play, START } from "./test/fixtures";

const FORK = "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1";
const FREE_KNIGHT = "rnbqkb1r/pppppppp/8/4n3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 3";
const MATE_IN_ONE = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
const MATE_THREAT = "6k1/5ppp/3b4/8/7q/8/5PPP/5RK1 w - - 0 1";
const ITALIAN = play(START, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6");

const texts = (hints: { text: string }[]) => hints.map((h) => h.text);

describe("coach.getHints", () => {
  it("returns four progressive levels with the right board marks", () => {
    const hints = coach.getHints(FORK, analysis(FORK, ["d5c7", "e8d7", "c7a8"], cp(500)));
    expect(hints.map((h) => h.level)).toEqual([1, 2, 3, 4]);
    expect(hints[0]!.highlights ?? []).toEqual([]);
    expect(hints[0]!.arrows ?? []).toEqual([]);
    expect(hints[1]!.highlights).toEqual([{ square: "d5", kind: "hint" }]);
    expect(hints[2]!.highlights).toEqual([
      { square: "d5", kind: "hint" },
      { square: "c7", kind: "hint" },
    ]);
    expect(hints[3]!.arrows).toEqual([{ from: "d5", to: "c7", color: "green" }]);
  });

  it("only reveals the move at level 4", () => {
    const hints = coach.getHints(FORK, analysis(FORK, ["d5c7"], cp(500)));
    for (const h of hints.slice(0, 3)) expect(h.text).not.toContain("Nc7");
    expect(hints[1]!.text).toContain("knight on d5");
    expect(hints[2]!.text).toContain("c7");
    expect(hints[3]!.text).toContain("Nc7+");
  });

  it("tailors fork hints", () => {
    const [l1, , l3, l4] = texts(coach.getHints(FORK, analysis(FORK, ["d5c7"], cp(500))));
    expect(l1).toMatch(/two|double/i);
    expect(l3).toMatch(/c7/);
    expect(l4).toMatch(/forks the king and rook/);
  });

  it("tailors winning-capture hints", () => {
    const [l1, , l3, l4] = texts(
      coach.getHints(FREE_KNIGHT, analysis(FREE_KNIGHT, ["f3e5"], cp(350))),
    );
    expect(l1).toMatch(/material|loose|protected|free/i);
    expect(l3).toMatch(/e5/);
    expect(l4).toMatch(/Nxe5.*wins a knight/);
  });

  it("tailors mate hints", () => {
    const [l1, , l3, l4] = texts(
      coach.getHints(MATE_IN_ONE, analysis(MATE_IN_ONE, ["a1a8"], mate(1))),
    );
    expect(l1).toMatch(/mate|game/i);
    expect(l3).toMatch(/a8/);
    expect(l4).toMatch(/Ra8#.*checkmate/);
  });

  it("shows the mating line for longer mates", () => {
    const fen = "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1";
    // Re7 threatens Re8#; the score fixture says it forces mate in 2.
    const hints = coach.getHints(fen, analysis(fen, ["e1e7", "h7h6", "e7e8"], mate(2)));
    expect(hints[0]!.text).toMatch(/mate in 2/);
    expect(hints[3]!.text).toMatch(/Re7.*forced mate in 2/);
    expect(hints[3]!.text).toContain("1. Re7 h6 2. Re8+");
  });

  it("tailors defensive hints when mate is threatened", () => {
    const [l1, , , l4] = texts(
      coach.getHints(MATE_THREAT, analysis(MATE_THREAT, ["h2h3"], cp(-200))),
    );
    expect(l1).toMatch(/checkmate/i);
    expect(l1).toContain("Qxh2#");
    expect(l4).toMatch(/h3.*stops the mate threat on h2/);
  });

  it("tailors castling hints", () => {
    const hints = coach.getHints(ITALIAN, analysis(ITALIAN, ["e1g1"], cp(30)));
    expect(hints[0]!.text).toMatch(/king/i);
    expect(hints[1]!.text).toMatch(/king/i);
    expect(hints[1]!.highlights).toEqual([{ square: "e1", kind: "hint" }]);
    expect(hints[2]!.text).toMatch(/kingside|g1/);
    expect(hints[3]!.text).toMatch(/O-O/);
  });

  it("tailors development hints", () => {
    const fen = play(START, "e2e4", "e7e5");
    const [l1, , , l4] = texts(coach.getHints(fen, analysis(fen, ["g1f3"], cp(30))));
    expect(l1).toMatch(/develop|pieces|game/i);
    expect(l4).toMatch(/Nf3.*develops your knight/);
  });

  it("names the threatened piece for defensive hints", () => {
    const fen = "4k3/8/8/3n4/8/8/8/3QK3 b - - 0 1";
    const hints = coach.getHints(fen, analysis(fen, ["d5f6"], cp(900)));
    expect(hints[0]!.text).toContain("knight on d5");
    expect(hints[3]!.text).toMatch(/Nf6.*saves your knight/);
  });

  it("is deterministic per position", () => {
    const a = coach.getHints(START, analysis(START, ["e2e4"], cp(30)));
    const b = coach.getHints(START, analysis(START, ["e2e4"], cp(30)));
    expect(a).toEqual(b);
  });

  it("varies its phrasing across positions", () => {
    const fens = [
      START,
      play(START, "e2e4", "e7e5"),
      play(START, "d2d4", "d7d5"),
      play(START, "c2c4", "e7e5"),
      play(START, "g1f3", "g8f6"),
      play(START, "e2e4", "c7c5"),
    ];
    const l2 = new Set(
      fens.map((f) => coach.getHints(f, analysis(f, ["b1c3"], cp(20)))[1]!.text.split(" ")[0]),
    );
    expect(l2.size).toBeGreaterThan(1);
  });

  it("every hint is a complete sentence", () => {
    const cases: AnalysisResult[] = [
      analysis(FORK, ["d5c7"], cp(500)),
      analysis(FREE_KNIGHT, ["f3e5"], cp(350)),
      analysis(MATE_IN_ONE, ["a1a8"], mate(1)),
      analysis(MATE_THREAT, ["h2h3"], cp(-200)),
      analysis(ITALIAN, ["e1g1"], cp(30)),
      analysis(START, ["e2e4"], cp(30)),
    ];
    for (const a of cases) {
      const hints = coach.getHints(a.fen, a);
      expect(hints).toHaveLength(4);
      for (const h of hints) expect(h.text).toMatch(/^[A-Z0-9].*[.!?]$/);
    }
  });

  describe("edge cases (never throws)", () => {
    it("returns [] when the game is over", () => {
      const mated = play(MATE_IN_ONE, "a1a8");
      expect(
        coach.getHints(mated, {
          fen: mated,
          depth: 12,
          bestMove: null,
          lines: [{ rank: 1, depth: 12, score: mate(1), pv: [], pvSan: [] }],
        }),
      ).toEqual([]);
      const stalemate = "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1";
      expect(
        coach.getHints(stalemate, {
          fen: stalemate,
          depth: 12,
          bestMove: null,
          lines: [{ rank: 1, depth: 12, score: cp(0), pv: [], pvSan: [] }],
        }),
      ).toEqual([]);
    });

    it("returns [] for empty analysis", () => {
      expect(coach.getHints(START, { fen: START, depth: 0, bestMove: null, lines: [] })).toEqual(
        [],
      );
    });

    it("works from bestMove alone when lines are empty", () => {
      const hints = coach.getHints(START, { fen: START, depth: 12, bestMove: "g1f3", lines: [] });
      expect(hints).toHaveLength(4);
      expect(hints[3]!.text).toContain("Nf3");
    });

    it("returns [] for stale analysis of a different position", () => {
      const other = play(START, "e2e4");
      expect(coach.getHints(START, analysis(other, ["e7e5"], cp(30)))).toEqual([]);
    });

    it("returns [] for an illegal best move or a bad FEN", () => {
      expect(coach.getHints(START, { fen: START, depth: 12, bestMove: "e2e5", lines: [] })).toEqual(
        [],
      );
      expect(
        coach.getHints("garbage", { fen: "garbage", depth: 1, bestMove: "e2e4", lines: [] }),
      ).toEqual([]);
    });

    it("handles being in check", () => {
      const fen = "4k3/8/8/8/8/8/3q4/4K3 w - - 0 1";
      const hints = coach.getHints(fen, analysis(fen, ["e1d2"], cp(0)));
      expect(hints).toHaveLength(4);
      expect(hints[3]!.text).toContain("Kxd2");
    });
  });
});
