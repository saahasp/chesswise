import {
  countedPiece,
  describePiece,
  fill,
  formatLine,
  hashString,
  joinList,
  pick,
  pieceName,
  sanFor,
  sentence,
} from "./language";
import {
  evalBand,
  evalWords,
  evalWordsFor,
  fallbackClassify,
  mateFor,
  povCp,
  winChance,
} from "./evaluation";

describe("language helpers", () => {
  it("names pieces and squares", () => {
    expect(pieceName("n")).toBe("knight");
    expect(pieceName("q", true)).toBe("queens");
    expect(describePiece("n", "w", "f3", "w")).toBe("your knight on f3");
    expect(describePiece("b", "b", "b4", "w")).toBe("the bishop on b4");
    expect(describePiece("q", "b", "d8", "w", { named: true })).toBe("Black's queen on d8");
    expect(describePiece("r", "w", "a1", "w", { withSquare: false })).toBe("your rook");
  });

  it("counts and lists", () => {
    expect(countedPiece("p", 1)).toBe("a pawn");
    expect(countedPiece("p", 3)).toBe("three pawns");
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", "b", "c"])).toBe("a, b and c");
  });

  it("formats SAN and lines", () => {
    expect(sanFor("e6", "b")).toBe("...e6");
    expect(sanFor("Nf3", "w")).toBe("Nf3");
    expect(formatLine(["Qh5+", "Kf8", "Qf7#"], "w", 12)).toBe("12. Qh5+ Kf8 13. Qf7#");
    expect(formatLine(["e6", "Bxf7+"], "b", 5)).toBe("5...e6 6. Bxf7+");
  });

  it("fills templates and builds sentences", () => {
    expect(fill("Play {san} on {to}", { san: "Nf3", to: "f3" })).toBe("Play Nf3 on f3");
    expect(fill("{missing}", {})).toBe("{missing}");
    expect(sentence("hello")).toBe("Hello.");
    expect(sentence("Wow!")).toBe("Wow!");
  });

  it("picks deterministically", () => {
    expect(hashString("abc")).toBe(hashString("abc"));
    expect(pick(["x", "y", "z"], "key")).toBe(pick(["x", "y", "z"], "key"));
    const picks = new Set(Array.from({ length: 30 }, (_, i) => pick(["x", "y", "z"], `k${i}`)));
    expect(picks.size).toBe(3);
    expect(() => pick([], "k")).toThrow();
  });
});

describe("evaluation helpers", () => {
  it("converts scores to a point of view", () => {
    expect(povCp({ type: "cp", value: 120 }, "w")).toBe(120);
    expect(povCp({ type: "cp", value: 120 }, "b")).toBe(-120);
    expect(povCp({ type: "mate", value: 3 }, "w")).toBe(9970);
    expect(povCp({ type: "mate", value: -2 }, "w")).toBe(-9980);
    expect(mateFor({ type: "mate", value: -2 }, "b")).toBe(2);
    expect(mateFor({ type: "cp", value: 5 }, "w")).toBeNull();
  });

  it("describes evaluations", () => {
    expect(evalBand(20)).toBe("equal");
    expect(evalBand(-60)).toBe("slightly-better");
    expect(evalWords({ type: "cp", value: 10 })).toBe("the position is roughly equal");
    expect(evalWords({ type: "cp", value: -150 })).toBe("Black is clearly better");
    expect(evalWords({ type: "mate", value: 1 })).toBe("White has mate in one");
    expect(evalWordsFor({ type: "cp", value: -400 }, "b")).toBe("you're winning");
    expect(evalWordsFor({ type: "mate", value: 2 }, "b")).toBe("you're facing a forced mate in 2");
  });

  it("computes win chances", () => {
    expect(winChance({ type: "cp", value: 0 }, "w")).toBeCloseTo(0.5);
    expect(winChance({ type: "cp", value: 300 }, "w")).toBeGreaterThan(0.7);
    expect(winChance({ type: "cp", value: 300 }, "b")).toBeLessThan(0.3);
  });

  it("classifies locally as a fallback", () => {
    const base = { mover: "w" as const, bestMoveUci: "e2e4", bestMoveSan: "e4" };
    expect(
      fallbackClassify({
        ...base,
        before: { type: "cp", value: 30 },
        after: { type: "cp", value: 30 },
        playedUci: "e2e4",
      }).quality,
    ).toBe("best");
    expect(
      fallbackClassify({
        ...base,
        before: { type: "cp", value: 30 },
        after: { type: "cp", value: 20 },
        playedUci: "d2d4",
      }).quality,
    ).toBe("excellent");
    expect(
      fallbackClassify({
        ...base,
        before: { type: "cp", value: 30 },
        after: { type: "cp", value: -600 },
        playedUci: "f2f3",
      }).quality,
    ).toBe("blunder");
  });
});
