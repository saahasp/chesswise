import {
  attacksFrom,
  attackersOf,
  fromFen,
  movePiece,
  nullMoveFen,
  parseUci,
  playUci,
  see,
  seeMove,
  toIndex,
  toSquare,
  tryFromFen,
  uciToSan,
} from "./board";

const sq = toIndex;
const squares = (idxs: number[]) => idxs.map(toSquare).sort();

describe("board model", () => {
  it("converts between squares and indices", () => {
    expect(toIndex("a1")).toBe(0);
    expect(toIndex("h1")).toBe(7);
    expect(toIndex("a8")).toBe(56);
    expect(toIndex("e4")).toBe(28);
    expect(toSquare(63)).toBe("h8");
    expect(() => toIndex("z9")).toThrow();
  });

  it("parses FEN into a board with the right pieces", () => {
    const pos = fromFen("4k3/8/8/8/4P3/8/8/4K3 b - - 0 1");
    expect(pos.turn).toBe("b");
    expect(pos.board[sq("e4")]).toEqual({ type: "p", color: "w" });
    expect(pos.board[sq("e8")]).toEqual({ type: "k", color: "b" });
    expect(pos.board.filter(Boolean)).toHaveLength(3);
  });

  it("returns null for invalid FEN with tryFromFen", () => {
    expect(tryFromFen("not a fen")).toBeNull();
  });

  it("generates attacks for each piece type", () => {
    const pos = fromFen("4k3/8/8/3p4/4N3/8/1B6/R3K3 w - - 0 1");
    expect(squares(attacksFrom(pos.board, sq("e4")))).toEqual(
      ["c3", "c5", "d2", "d6", "f2", "f6", "g3", "g5"].sort(),
    );
    // The rook stops at the king on e1.
    expect(squares(attacksFrom(pos.board, sq("a1")))).toContain("e1");
    expect(squares(attacksFrom(pos.board, sq("a1")))).not.toContain("f1");
    // Black pawn on d5 attacks c4 and e4.
    expect(squares(attacksFrom(pos.board, sq("d5")))).toEqual(["c4", "e4"]);
    expect(squares(attackersOf(pos.board, sq("e4"), "b"))).toEqual(["d5"]);
  });

  it("parses UCI and plays moves without mutating the original", () => {
    expect(parseUci("e7e8q")).toEqual({ from: "e7", to: "e8", promotion: "q" });
    expect(parseUci("e2")).toBeNull();
    const pos = fromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    const res = playUci(pos, "e2e4");
    expect(res?.move.san).toBe("e4");
    expect(res?.after.turn).toBe("b");
    expect(pos.turn).toBe("w");
    expect(playUci(pos, "e2e5")).toBeNull();
    expect(uciToSan(pos, "g1f3")).toBe("Nf3");
  });

  it("promotes pawns to queens in movePiece", () => {
    const pos = fromFen("8/4P3/8/8/8/8/k7/4K3 w - - 0 1");
    expect(movePiece(pos.board, sq("e7"), sq("e8"))[sq("e8")]).toEqual({ type: "q", color: "w" });
  });

  it("builds a null-move FEN unless in check", () => {
    const pos = fromFen("4k3/8/8/8/8/8/8/4K2R w K - 0 1");
    expect(nullMoveFen(pos)?.split(" ")[1]).toBe("b");
    expect(nullMoveFen(fromFen("4k3/8/8/8/8/8/8/4K2r w - - 0 1"))).toBeNull();
  });
});

describe("static exchange evaluation", () => {
  it("wins an undefended piece outright", () => {
    const pos = fromFen("4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1");
    expect(see(pos.board, sq("d5"), "w")).toBe(3);
  });

  it("does not capture a pawn-defended knight with the queen", () => {
    const pos = fromFen("4k3/8/4p3/3n4/8/8/8/3QK3 w - - 0 1");
    expect(see(pos.board, sq("d5"), "w")).toBe(0);
  });

  it("wins material when a pawn takes a defended knight", () => {
    const pos = fromFen("4k3/8/4p3/3n4/2P5/8/8/4K3 w - - 0 1");
    expect(see(pos.board, sq("d5"), "w")).toBe(2);
  });

  it("handles x-ray batteries", () => {
    // White rooks d1+d2 vs black rook d5 defended by rook d8.
    const pos = fromFen("3r2k1/8/8/3r4/8/8/3R4/3R2K1 w - - 0 1");
    expect(see(pos.board, sq("d5"), "w")).toBe(5);
  });

  it("does not let the king capture into a defended square", () => {
    const pos = fromFen("8/8/8/8/8/2b5/3p4/4K2k w - - 0 1");
    // d2 is defended by the bishop on c3.
    expect(see(pos.board, sq("d2"), "w")).toBe(0);
  });

  it("scores quiet moves onto attacked squares as losing", () => {
    const pos = fromFen("4k3/8/4p3/8/8/8/8/3QK3 w - - 0 1");
    // Qd5?? exd5
    expect(seeMove(pos.board, sq("d1"), sq("d5"))).toBe(-9);
    expect(seeMove(pos.board, sq("d1"), sq("d4"))).toBe(0);
  });
});
