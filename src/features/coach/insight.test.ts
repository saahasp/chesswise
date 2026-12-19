import { analyzeMoveFen, materialWords, THEME_PRIORITY, type ThemeId } from "./insight";
import { play, START } from "./test/fixtures";

const ids = (fen: string, uci: string, opts?: Parameters<typeof analyzeMoveFen>[2]): ThemeId[] =>
  analyzeMoveFen(fen, uci, opts)?.themes.map((t) => t.id) ?? [];

const verbs = (fen: string, uci: string, opts?: Parameters<typeof analyzeMoveFen>[2]) =>
  analyzeMoveFen(fen, uci, opts)?.themes.map((t) => t.verb) ?? [];

describe("analyzeMove", () => {
  it("returns null for illegal moves", () => {
    expect(analyzeMoveFen(START, "e2e5")).toBeNull();
  });

  it("reports SAN, pieces and flags", () => {
    const i = analyzeMoveFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "a1a8");
    expect(i).toMatchObject({
      san: "Ra8#",
      piece: "r",
      from: "a1",
      to: "a8",
      isMate: true,
      isCheck: true,
    });
    expect(i?.themes[0]?.id).toBe("checkmate");
    expect(i?.themes[0]?.verb).toBe("delivers checkmate");
  });

  it("detects forks", () => {
    expect(verbs("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", "d5c7")[0]).toBe("forks the king and rook");
  });

  it("phrases forks of the listener's pieces as 'your'", () => {
    const i = analyzeMoveFen("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", "d5c7", { listener: "b" });
    expect(i?.themes[0]?.verb).toBe("forks your king and rook");
  });

  it("detects pins", () => {
    expect(verbs("4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1", "f1b5")).toEqual([
      "pins the knight to the king",
    ]);
  });

  it("detects skewers", () => {
    expect(ids("8/8/8/4k2q/8/8/8/R5K1 w - - 0 1", "a1a5")).toEqual(["skewer", "check"]);
  });

  it("detects discovered and double checks", () => {
    expect(ids("4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1", "e4c5")).toEqual(["discovered-check"]);
    expect(verbs("4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1", "e4f6")).toEqual(["delivers a double check"]);
  });

  it("detects promotion", () => {
    const i = analyzeMoveFen("8/4P3/8/8/8/8/k7/4K3 w - - 0 1", "e7e8q");
    expect(i?.themes[0]?.verb).toBe("promotes to a queen");
  });

  it("detects material won by a capture", () => {
    const i = analyzeMoveFen(
      "rnbqkb1r/pppppppp/8/4n3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 3",
      "f3e5",
    );
    expect(i?.materialGain).toBe(3);
    expect(i?.themes[0]?.verb).toBe("wins a knight");
  });

  it("calls rook-for-minor 'the exchange'", () => {
    // Knight takes a rook defended by a pawn.
    expect(verbs("4k3/1p6/r7/8/1N6/8/8/4K3 w - - 0 1", "b4a6")[0]).toBe("wins the exchange");
  });

  it("detects trades", () => {
    expect(ids(play(START, "e2e4", "d7d5"), "e4d5")).toContain("trade");
    expect(verbs(play(START, "e2e4", "d7d5"), "e4d5")).toContain("trades pawns");
  });

  it("flags pieces put en prise, or sacrifices when the engine approves", () => {
    const fen = play(START, "e2e4", "e7e5", "g1f3");
    expect(verbs(fen, "d8g5")).toEqual(["puts your queen where it can be taken"]);
    expect(verbs(fen, "d8g5", { engineApproves: true })).toEqual(["sacrifices your queen"]);
  });

  it("flags other pieces left hanging", () => {
    const fen = play(START, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6");
    expect(verbs(fen, "e1g1")[0]).toBe("leaves your pawn on e4 hanging");
    expect(ids(fen, "e1g1", { engineApproves: true })).toEqual(["castling"]);
  });

  it("detects a move that allows mate in one", () => {
    const fen = play(START, "e2e4", "e7e5", "f1c4", "b8c6", "d1h5");
    expect(verbs(fen, "g8f6")[0]).toBe("allows Qxf7#, which is checkmate");
  });

  it("detects defending against mate", () => {
    expect(ids("6k1/5ppp/3b4/8/7q/8/5PPP/5RK1 w - - 0 1", "h2h3")).toEqual(["stops-mate"]);
  });

  it("detects saving an attacked piece", () => {
    expect(verbs("4k3/8/8/3n4/8/8/8/3QK3 b - - 0 1", "d5f6")).toEqual(["saves your knight"]);
  });

  it("detects new threats", () => {
    expect(verbs("4k3/8/8/4n3/8/8/3P4/4K3 w - - 0 1", "d2d4")).toContain(
      "attacks the knight on e5",
    );
  });

  it("detects mate threats", () => {
    expect(verbs("6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1", "e1e7")).toContain(
      "threatens mate on e8",
    );
  });

  it("detects castling, development and center control", () => {
    expect(
      ids(play(START, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6"), "e1g1", {
        engineApproves: true,
      }),
    ).toEqual(["castling"]);
    expect(verbs(play(START, "e2e4", "e7e5"), "g1f3")).toEqual([
      "develops your knight",
      "controls d4 and e5",
    ]);
    expect(verbs(START, "e2e4")).toEqual(["stakes a claim in the center"]);
  });

  it("detects luft, open files and passed pawns", () => {
    expect(ids("r5k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1", "h2h3")).toContain("luft");
    expect(verbs("4k3/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1", "a1d1")).toEqual([
      "puts your rook on the open d-file",
    ]);
    expect(verbs("4k3/8/8/3P4/8/8/8/4K3 w - - 0 1", "d5d6")).toEqual(["pushes your passed pawn"]);
  });

  it("detects king exposure", () => {
    const fen = play(START, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "d7d6", "b1c3", "c8g4");
    expect(ids(fen, "c4f7")).toContain("exposes-king");
  });

  it("spots winning sequences in the engine continuation", () => {
    const i = analyzeMoveFen("4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1", "e1e2", {
      continuation: ["e8e7", "d1d5", "e7f6"],
    });
    expect(i?.themes.map((t) => t.verb)).toContain("starts a sequence that wins a piece");
  });

  it("adds forced-mate themes from the engine", () => {
    expect(ids("6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1", "e1e7", { mateIn: 2 })[0]).toBe(
      "forced-mate",
    );
  });

  it("orders themes by priority", () => {
    const i = analyzeMoveFen("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", "d5c7");
    const order = i!.themes.map((t) => THEME_PRIORITY.indexOf(t.id));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe("materialWords", () => {
  it("names common material amounts", () => {
    expect(materialWords(1)).toBe("a pawn");
    expect(materialWords(3)).toBe("a piece");
    expect(materialWords(5)).toBe("a rook");
    expect(materialWords(9)).toBe("the queen");
    expect(materialWords(4)).toBe("material");
  });
});
