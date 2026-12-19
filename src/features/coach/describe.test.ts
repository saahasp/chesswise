import { coach } from "./index";
import { describeMaterial } from "./describe";
import { fromFen } from "./board";
import { analysis, cp, mate, play, START } from "./test/fixtures";

const mat = (fen: string, pov: "w" | "b" = "w") => describeMaterial(fromFen(fen).board, pov);

describe("describeMaterial", () => {
  it("handles level material", () => {
    expect(mat(START)).toBe("material is level");
    // Bishop vs knight is an even trade.
    expect(mat("4k3/8/8/8/8/8/8/2B1K1n1 w - - 0 1")).toBe("material is level");
  });

  it("names a single extra piece or pawns", () => {
    expect(mat("4k3/8/8/8/8/8/8/3NK3 w - - 0 1")).toBe("you're up a knight");
    expect(mat("4k3/8/8/8/8/8/8/3NK3 w - - 0 1", "b")).toBe("you're down a knight");
    expect(mat("4k3/8/8/8/8/8/PP6/4K3 w - - 0 1")).toBe("you're up two pawns");
  });

  it("describes trades of unequal material", () => {
    expect(mat("4k3/p7/8/8/8/8/8/3NK3 w - - 0 1")).toBe("you're up a knight for a pawn");
    expect(mat("4k3/8/8/8/8/8/8/3RK1n1 w - - 0 1")).toBe("you're up the exchange");
    expect(mat("4k3/8/8/8/8/8/8/3RK1n1 b - - 0 1", "b")).toBe("you're down the exchange");
  });
});

describe("coach.describePosition", () => {
  it("describes the starting position", () => {
    expect(coach.describePosition(START, analysis(START, ["e2e4"], cp(25)))).toBe(
      "Opening, White to move: material is level, and the position is roughly equal.",
    );
  });

  it("works without analysis", () => {
    expect(coach.describePosition(START)).toBe("Opening, White to move: material is level.");
  });

  it("uses human eval words", () => {
    const fen = "4k3/8/8/8/8/8/P7/3NK3 w - - 0 1";
    expect(coach.describePosition(fen, analysis(fen, ["a2a4"], cp(80)))).toContain(
      "White is slightly better",
    );
    expect(coach.describePosition(fen, analysis(fen, ["a2a4"], cp(180)))).toContain(
      "White is clearly better",
    );
    expect(coach.describePosition(fen, analysis(fen, ["a2a4"], cp(-400)))).toContain(
      "Black is winning",
    );
    expect(coach.describePosition(fen, analysis(fen, ["a2a4"], mate(3)))).toContain(
      "White has a forced mate in 3",
    );
  });

  it("ignores stale analysis", () => {
    const fen = play(START, "e2e4");
    expect(coach.describePosition(fen, analysis(START, ["e2e4"], cp(500)))).not.toContain(
      "winning",
    );
  });

  it("calls out a mate threat", () => {
    const fen = "6k1/5ppp/3b4/8/7q/8/5PPP/5RK1 w - - 0 1";
    expect(coach.describePosition(fen, analysis(fen, ["h2h3"], cp(-200)))).toBe(
      "Endgame, White to move: you're down a queen and a bishop for a rook, and Black is clearly better — watch out: Black is threatening mate on h2.",
    );
  });

  it("calls out a piece under attack", () => {
    expect(coach.describePosition("4k3/8/8/3n4/8/8/8/3QK3 b - - 0 1")).toContain(
      "your knight on d5 is under attack",
    );
  });

  it("calls out checks, promotions and development", () => {
    expect(coach.describePosition("4k3/8/8/8/8/8/3q4/4K3 w - - 0 1")).toContain("you're in check");
    expect(coach.describePosition("8/4P3/8/8/8/8/k7/4K3 w - - 0 1")).toContain(
      "your pawn on e7 is ready to promote",
    );
    expect(
      coach.describePosition(
        play(START, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "d2d3", "d7d6"),
      ),
    ).toContain("you still have two minor pieces to develop");
  });

  it("describes finished games", () => {
    expect(coach.describePosition(play("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "a1a8"))).toBe(
      "Checkmate — White wins.",
    );
    expect(coach.describePosition("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).toBe(
      "Stalemate — the game is a draw.",
    );
    expect(coach.describePosition("8/8/4k3/8/8/4K3/8/8 w - - 0 1")).toMatch(/^Draw/);
  });

  it("never throws", () => {
    expect(coach.describePosition("not a fen")).toBe("");
    expect(coach.describePosition(START, { fen: START, depth: 0, bestMove: null, lines: [] })).toBe(
      "Opening, White to move: material is level.",
    );
  });
});
