import { vi, type Mock } from "vitest";
import type { MoveClassification, MoveQuality } from "@/engine/types";

vi.mock("@/engine", () => ({ classifyMove: vi.fn() }));

import { classifyMove } from "@/engine";
import { buildExplanation } from "./explain";
import { coach } from "./index";
import { analysis, cp, mate, play, START } from "./test/fixtures";

const classify = classifyMove as unknown as Mock;

function cls(
  quality: MoveQuality,
  best: string | null = null,
  bestSan: string | null = null,
): MoveClassification {
  return {
    quality,
    cpLoss: 0,
    winBefore: 0.5,
    winAfter: 0.5,
    bestMoveUci: best,
    bestMoveSan: bestSan,
  };
}

const SCHOLAR = play(START, "e2e4", "e7e5", "f1c4", "b8c6", "d1h5");
const ITALIAN_BG4 = play(START, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "d7d6", "b1c3");
const EMPTY = (fen: string) => ({ fen, depth: 0, bestMove: null, lines: [] });

beforeEach(() => {
  classify.mockReset();
  classify.mockImplementation(() => {
    throw new Error("engine classifier unavailable");
  });
});

describe("coach.explainMove", () => {
  it("uses the engine classifier with scores and the best move", () => {
    classify.mockReturnValue(cls("blunder", "g7g6", "g6"));
    const res = coach.explainMove({
      fenBefore: SCHOLAR,
      moveUci: "g8f6",
      before: analysis(SCHOLAR, ["g7g6", "h5f3"], cp(20)),
      after: analysis(play(SCHOLAR, "g8f6"), ["h5f7"], mate(1)),
    });
    expect(classify).toHaveBeenCalledWith({
      before: { score: cp(20), bestMoveUci: "g7g6", bestMoveSan: "g6" },
      after: mate(1),
      mover: "b",
      playedUci: "g8f6",
    });
    expect(res.classification.quality).toBe("blunder");
  });

  it("explains a move that allows mate in one", () => {
    const res = buildExplanation(
      {
        fenBefore: SCHOLAR,
        moveUci: "g8f6",
        before: analysis(SCHOLAR, ["g7g6", "h5f3"], cp(20)),
        after: analysis(play(SCHOLAR, "g8f6"), ["h5f7"], mate(1)),
      },
      cls("blunder", "g7g6", "g6"),
    );
    expect(res.san).toBe("Nf6");
    expect(res.summary).toMatch(/^(Blunder!|Ouch — that's a blunder\.)/);
    expect(res.summary).toContain("This allows Qxf7#, which is checkmate.");
    expect(res.better).toBe("Better was ...g6, stopping the mate threat on f7.");
    expect(res.themes).toContain("mate threat");
  });

  it("explains a hung queen through the opponent's reply", () => {
    const fen = play(START, "e2e4", "e7e5", "g1f3");
    const res = buildExplanation(
      {
        fenBefore: fen,
        moveUci: "d8g5",
        before: analysis(fen, ["b8c6"], cp(30)),
        after: analysis(play(fen, "d8g5"), ["f3g5"], cp(900)),
      },
      cls("blunder", "b8c6", "Nc6"),
    );
    expect(res.summary).toContain("After Qg5, White plays Nxg5, winning your queen.");
    expect(res.summary).toContain("This turns a balanced position into a losing one.");
    expect(res.better).toMatch(/^Better was \.\.\.Nc6, developing your knight/);
    expect(res.themes).toEqual(expect.arrayContaining(["hanging piece", "winning material"]));
  });

  it("explains a refutation by sacrifice that wins material back", () => {
    const after = play(ITALIAN_BG4, "c8g4");
    const res = buildExplanation(
      {
        fenBefore: ITALIAN_BG4,
        moveUci: "c8g4",
        before: analysis(ITALIAN_BG4, ["g8f6", "d2d3"], cp(-30)),
        after: analysis(after, ["c4f7", "e8f7", "f3g5", "f7e8", "d1g4"], cp(150)),
      },
      cls("mistake", "g8f6", "Nf6"),
    );
    expect(res.summary).toMatch(/^(Mistake\.|That's a mistake\.) After Bg4, White plays Bxf7\+/);
    expect(res.summary).toContain("exposing your king");
    expect(res.themes).toContain("combination");
  });

  it("explains a missed fork", () => {
    const fen = "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1";
    const res = buildExplanation(
      {
        fenBefore: fen,
        moveUci: "e1e2",
        before: analysis(fen, ["d5c7", "e8d7", "c7a8"], cp(600)),
        after: analysis(play(fen, "e1e2"), ["a8a5"], cp(50)),
      },
      cls("blunder", "d5c7", "Nc7+"),
    );
    expect(res.summary).toContain("Black plays Ra5, attacking your knight on d5");
    expect(res.summary).toContain("This turns a winning position into a balanced one.");
    expect(res.better).toBe("Better was Nc7+, forking the king and rook.");
  });

  it("calls a slow inaccuracy slow", () => {
    const fen = play(START, "e2e4", "e7e5", "g1f3", "b8c6");
    const res = buildExplanation(
      {
        fenBefore: fen,
        moveUci: "h2h3",
        before: analysis(fen, ["f1b5", "a7a6"], cp(40)),
        after: analysis(play(fen, "h2h3"), ["g8f6"], cp(-30)),
      },
      cls("inaccuracy", "f1b5", "Bb5"),
    );
    expect(res.summary).toMatch(
      /^(Inaccuracy\.|A small slip\.) It's a little slow — Black is comfortable after Nf6\.$/,
    );
    expect(res.better).toBe("Better was Bb5, developing your bishop.");
  });

  it("praises a developing move", () => {
    const fen = play(START, "e2e4", "e7e5");
    const res = buildExplanation(
      {
        fenBefore: fen,
        moveUci: "g1f3",
        before: analysis(fen, ["g1f3", "b8c6"], cp(30)),
        after: analysis(play(fen, "g1f3"), ["b8c6"], cp(30)),
      },
      cls("good", "b1c3", "Nc3"),
    );
    expect(res.summary).toMatch(/develops your knight and controls d4 and e5\.$/);
    expect(res.themes).toEqual(["development", "center control"]);
    expect(res.better).toMatch(/^Nc3 was a little more precise/);
  });

  it("does not suggest a better move for the best move", () => {
    const fen = play(START, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6");
    const res = buildExplanation(
      {
        fenBefore: fen,
        moveUci: "e1g1",
        before: analysis(fen, ["e1g1"], cp(30)),
        after: analysis(play(fen, "e1g1"), ["f6e4"], cp(30)),
      },
      cls("best", "e1g1", "O-O"),
    );
    expect(res.summary).toMatch(/castles your king to safety/);
    // The engine vouches for the move, so the "loose" e4 pawn isn't flagged.
    expect(res.summary).not.toMatch(/hanging/);
    expect(res.better).toBeUndefined();
  });

  it("praises a defensive move", () => {
    const fen = "6k1/5ppp/3b4/8/7q/8/5PPP/5RK1 w - - 0 1";
    const res = buildExplanation(
      {
        fenBefore: fen,
        moveUci: "h2h3",
        before: analysis(fen, ["h2h3"], cp(-200)),
        after: analysis(play(fen, "h2h3"), ["h4f4"], cp(-200)),
      },
      cls("best", "h2h3", "h3"),
    );
    expect(res.summary).toMatch(/stops the mate threat on h2/);
    expect(res.themes).toContain("defense");
  });

  it("handles book moves", () => {
    classify.mockImplementation(() => {
      throw new Error("unavailable");
    });
    const res = coach.explainMove({
      fenBefore: START,
      moveUci: "e2e4",
      before: analysis(START, ["e2e4"], cp(30)),
      after: analysis(play(START, "e2e4"), ["e7e5"], cp(30)),
      isBook: true,
    });
    expect(res.classification.quality).toBe("book");
    expect(res.summary).toMatch(/^(Book move|A well-known opening move)/);
    expect(res.better).toBeUndefined();
  });

  it("falls back to a local classifier if the engine's throws", () => {
    const res = coach.explainMove({
      fenBefore: SCHOLAR,
      moveUci: "g8f6",
      before: analysis(SCHOLAR, ["g7g6"], cp(20)),
      after: analysis(play(SCHOLAR, "g8f6"), ["h5f7"], mate(1)),
    });
    expect(res.classification.quality).toBe("blunder");
    expect(res.summary).toContain("Qxf7#");
  });

  describe("edge cases (never throws)", () => {
    const MATE_FEN = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";

    it("gives positive feedback for delivering checkmate", () => {
      const after = play(MATE_FEN, "a1a8");
      for (const score of [mate(1), mate(-1)]) {
        classify.mockReturnValue(cls("blunder", "a1a8", "Ra8#"));
        const res = coach.explainMove({
          fenBefore: MATE_FEN,
          moveUci: "a1a8",
          before: analysis(MATE_FEN, ["a1a8"], mate(1)),
          after: {
            fen: after,
            depth: 12,
            bestMove: null,
            lines: [{ rank: 1, depth: 12, score, pv: [], pvSan: [] }],
          },
        });
        expect(res.classification.quality).toBe("best");
        expect(res.summary).toMatch(/checkmate/i);
        expect(res.themes).toContain("checkmate");
        expect(res.better).toBeUndefined();
      }
    });

    it("explains a stalemating blunder", () => {
      const fen = "7k/8/6K1/8/8/8/8/5Q2 w - - 0 1";
      const after = play(fen, "f1f7");
      const res = coach.explainMove({
        fenBefore: fen,
        moveUci: "f1f7",
        before: analysis(fen, ["f1f8"], mate(1)),
        after: {
          fen: after,
          depth: 12,
          bestMove: null,
          lines: [{ rank: 1, depth: 12, score: cp(0), pv: [], pvSan: [] }],
        },
      });
      expect(res.classification.quality).toBe("blunder");
      expect(res.summary).toContain("Qf7 is stalemate, so the game ends in a draw.");
      expect(res.better).toBe("Better was Qf8#, delivering checkmate.");
    });

    it("copes with empty analysis lines", () => {
      const res = coach.explainMove({
        fenBefore: START,
        moveUci: "e2e4",
        before: EMPTY(START),
        after: EMPTY(play(START, "e2e4")),
      });
      expect(res.san).toBe("e4");
      expect(res.summary.length).toBeGreaterThan(0);
    });

    it("copes with a bad FEN or an illegal move", () => {
      const bad = coach.explainMove({
        fenBefore: "nonsense",
        moveUci: "e2e4",
        before: EMPTY(START),
        after: EMPTY(START),
      });
      expect(bad.san).toBe("e2e4");
      const illegal = coach.explainMove({
        fenBefore: START,
        moveUci: "e2e5",
        before: EMPTY(START),
        after: EMPTY(START),
      });
      expect(illegal.san).toBe("e2e5");
      expect(illegal.themes).toEqual([]);
    });

    it("copes with a classification that has no best move", () => {
      classify.mockReturnValue(cls("mistake"));
      const fen = play(START, "e2e4");
      const res = coach.explainMove({
        fenBefore: fen,
        moveUci: "f7f6",
        before: { fen, depth: 12, bestMove: null, lines: [] },
        after: { fen: play(fen, "f7f6"), depth: 12, bestMove: null, lines: [] },
      });
      expect(res.summary).toMatch(/^(Mistake\.|That's a mistake\.)/);
    });
  });
});
