import { fromFen } from "./board";
import {
  centerControl,
  developmentStatus,
  findBackRankWeakness,
  findChecks,
  findDiscoveredAttacks,
  findForks,
  findHangingPieces,
  findMateInOne,
  findMateThreat,
  findPins,
  findPromotionThreats,
  findSkewers,
  findWinningCaptures,
  forkAt,
  gamePhase,
  isPassedPawn,
  kingSafety,
  materialBalance,
  pvMaterialSwing,
} from "./detectors";
import { play, START } from "./test/fixtures";

const board = (fen: string) => fromFen(fen).board;

describe("findHangingPieces", () => {
  it("finds an undefended knight attacked by a queen", () => {
    const hanging = findHangingPieces(board("4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1"), "b");
    expect(hanging).toHaveLength(1);
    expect(hanging[0]).toMatchObject({ square: "d5", type: "n", loss: 3, attackers: ["d1"] });
  });

  it("ignores adequately defended pieces", () => {
    expect(findHangingPieces(board("4k3/8/4p3/3n4/8/8/8/3QK3 w - - 0 1"), "b")).toEqual([]);
  });

  it("flags a defended piece attacked by something cheaper", () => {
    const hanging = findHangingPieces(board("4k3/8/4p3/3n4/2P5/8/8/4K3 w - - 0 1"), "b");
    expect(hanging[0]).toMatchObject({ square: "d5", loss: 2, defenders: ["e6"] });
  });

  it("never reports the king", () => {
    expect(findHangingPieces(board("4k3/8/8/8/8/8/8/4RK2 b - - 0 1"), "b")).toEqual([]);
  });

  it("sorts by the size of the loss", () => {
    const hanging = findHangingPieces(board("4k3/8/8/1r6/n7/8/8/1R1QK3 w - - 0 1"), "b");
    expect(hanging.map((h) => h.square)).toEqual(["b5", "a4"]);
  });
});

describe("forks", () => {
  it("detects a knight fork of king and rook", () => {
    const fork = forkAt(board("r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1"), "c7");
    expect(fork?.type).toBe("n");
    expect(fork?.targets.map((t) => t.type)).toEqual(["k", "r"]);
  });

  it("detects a pawn fork of two minor pieces", () => {
    const forks = findForks(board("4k3/8/2n1n3/3P4/8/8/8/4K3 b - - 0 1"), "w");
    expect(forks).toHaveLength(1);
    expect(forks[0]).toMatchObject({ square: "d5", type: "p" });
  });

  it("detects a queen fork of king and undefended rook", () => {
    const fork = forkAt(board("4k3/7r/8/8/4Q3/8/8/4K3 b - - 0 1"), "e4");
    expect(fork?.targets.map((t) => t.square).sort()).toEqual(["e8", "h7"]);
  });

  it("is not a fork if a target can capture the forking piece", () => {
    // The rook on h4 can simply take the queen on a4.
    expect(forkAt(board("4k3/8/8/8/Q6r/8/8/4K3 b - - 0 1"), "a4")).toBeNull();
  });

  it("is not a fork if the forking piece can simply be taken", () => {
    // c7 is covered by the queen on d8.
    expect(forkAt(board("r2qk3/2N5/8/8/8/8/8/4K3 b - - 0 1"), "c7")).toBeNull();
  });

  it("does not count defended pieces worth less than the attacker", () => {
    // Queen attacks two pawn-defended knights: no real fork.
    expect(forkAt(board("4k3/8/1p3p2/2n1n3/8/3Q4/8/4K3 b - - 0 1"), "d3")).toBeNull();
  });
});

describe("pins and skewers", () => {
  it("finds an absolute pin of a knight to the king", () => {
    const pins = findPins(board("4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1"), "w");
    expect(pins).toHaveLength(1);
    expect(pins[0]).toMatchObject({
      absolute: true,
      attacker: { square: "b5", type: "b" },
      front: { square: "c6", type: "n" },
      back: { square: "e8", type: "k" },
    });
  });

  it("finds a relative pin of a knight to a queen", () => {
    const pins = findPins(board("3qk3/8/8/3n4/8/8/8/3RK3 b - - 0 1"), "w");
    expect(pins[0]).toMatchObject({ absolute: false, front: { type: "n" }, back: { type: "q" } });
  });

  it("finds a skewer of king and queen", () => {
    const skewers = findSkewers(board("8/8/8/R3k2q/8/8/8/6K1 b - - 0 1"), "w");
    expect(skewers).toHaveLength(1);
    expect(skewers[0]).toMatchObject({ front: { type: "k" }, back: { square: "h5", type: "q" } });
  });

  it("ignores a 'pin' where the pinned piece can take the loose attacker", () => {
    // The rook on d5 can simply capture the undefended rook on d1.
    expect(findPins(board("3qk3/8/8/3r4/8/8/8/3R3K b - - 0 1"), "w")).toEqual([]);
  });
});

describe("findDiscoveredAttacks", () => {
  it("detects a discovered check when the knight leaves the e-file", () => {
    const before = fromFen("4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1");
    const after = fromFen(play(before.fen, "e4c5"));
    const found = findDiscoveredAttacks(before.board, after.board, "e4", "c5");
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      check: true,
      attacker: { square: "e1" },
      target: { type: "k" },
    });
  });

  it("detects a discovered attack on a queen", () => {
    const before = fromFen("3qk3/8/8/8/8/8/3N4/3RK3 w - - 0 1");
    const after = fromFen(play(before.fen, "d2f3"));
    const found = findDiscoveredAttacks(before.board, after.board, "d2", "f3");
    expect(found.map((d) => d.target.square)).toEqual(["d8"]);
  });
});

describe("move-list detectors", () => {
  it("lists checks with mates first", () => {
    const checks = findChecks(fromFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1"));
    expect(checks[0]).toEqual({ uci: "a1a8", san: "Ra8#" });
  });

  it("finds mate in one", () => {
    expect(findMateInOne(fromFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1"))?.san).toBe("Ra8#");
    expect(findMateInOne(fromFen(START))).toBeNull();
  });

  it("finds the opponent's mate threat via a null move", () => {
    const threat = findMateThreat(fromFen("6k1/5ppp/3b4/8/7q/8/5PPP/5RK1 w - - 0 1"));
    expect(threat?.san).toBe("Qxh2#");
    expect(findMateThreat(fromFen(START))).toBeNull();
  });

  it("finds winning captures, best first", () => {
    const pos = fromFen("rnbqkb1r/pppppppp/8/4n3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 3");
    const caps = findWinningCaptures(pos);
    expect(caps[0]).toMatchObject({ san: "Nxe5", gain: 3, captured: { type: "n", square: "e5" } });
  });

  it("does not consider an even trade a winning capture", () => {
    const pos = fromFen(play(START, "e2e4", "d7d5"));
    expect(findWinningCaptures(pos)).toEqual([]);
  });
});

describe("pawns and promotion", () => {
  it("identifies passed pawns", () => {
    const b = board("4k3/8/8/3P4/8/8/6p1/4K3 w - - 0 1");
    expect(isPassedPawn(b, "d5")).toBe(true);
    expect(isPassedPawn(b, "g2")).toBe(true);
    expect(isPassedPawn(board("4k3/2p5/8/3P4/8/8/8/4K3 w - - 0 1"), "d5")).toBe(false);
  });

  it("reports a pawn that can promote next move", () => {
    const threats = findPromotionThreats(board("8/4P3/8/8/8/8/k7/4K3 w - - 0 1"), "w");
    expect(threats).toEqual([
      { square: "e7", color: "w", distance: 1, passed: true, canPromoteNow: true },
    ]);
  });

  it("reports black promotion threats too", () => {
    const threats = findPromotionThreats(board("4k3/8/8/8/8/3p4/8/K7 b - - 0 1"), "b");
    expect(threats[0]).toMatchObject({ square: "d3", distance: 2, passed: true });
  });

  it("knows a blocked pawn can't promote now", () => {
    const threats = findPromotionThreats(board("4n3/4P3/8/8/8/8/k7/4K3 w - - 0 1"), "w");
    expect(threats[0]?.canPromoteNow).toBe(false);
  });
});

describe("king safety and back rank", () => {
  it("spots a back-rank weakness", () => {
    expect(findBackRankWeakness(board("6k1/5ppp/8/8/8/8/8/R5K1 b - - 0 1"), "b")).toEqual({
      king: "g8",
      heavyAttackers: ["a1"],
    });
  });

  it("is fine with luft", () => {
    expect(findBackRankWeakness(board("6k1/5pp1/7p/8/8/8/8/R5K1 b - - 0 1"), "b")).toBeNull();
  });

  it("is fine when our own rooks guard the rank", () => {
    expect(findBackRankWeakness(board(START), "w")).toBeNull();
  });

  it("rates a castled king with pawns as safe and a bare king as exposed", () => {
    const safe = kingSafety(
      board("r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQ1RK1 w - - 6 6"),
      "w",
    );
    expect(safe?.shield).toBe(3);
    expect(safe?.exposed).toBe(false);
    const bare = kingSafety(
      board("rnb1kbnr/pppp1ppp/8/4q3/8/4K3/PPP2PPP/RNBQ1BNR w kq - 0 6"),
      "w",
    );
    expect(bare?.exposed).toBe(true);
  });
});

describe("development, center, material, phase", () => {
  it("lists undeveloped minor pieces and castling rights", () => {
    const pos = fromFen(play(START, "e2e4", "e7e5", "g1f3"));
    const dev = developmentStatus(pos, "w");
    expect(dev.undeveloped.map((p) => p.square).sort()).toEqual(["b1", "c1", "f1"]);
    expect(dev.castling).toBe("can-castle");
    expect(developmentStatus(pos, "b").undeveloped).toHaveLength(4);
  });

  it("recognises a castled king and a king that lost castling rights", () => {
    const castled = fromFen(
      "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQ1RK1 w - - 6 6",
    );
    expect(developmentStatus(castled, "w").castling).toBe("castled");
    const lost = fromFen("rnbq1bnr/ppppkppp/8/4p3/4P3/8/PPPPKPPP/RNBQ1BNR w - - 2 3");
    expect(developmentStatus(lost, "b").castling).toBe("lost");
  });

  it("measures center control", () => {
    expect(centerControl(board(START))).toEqual({ w: 0, b: 0 });
    const cc = centerControl(board(play(START, "e2e4", "a7a6")));
    expect(cc.w).toBeGreaterThan(cc.b);
  });

  it("counts material", () => {
    const mb = materialBalance(board("4k3/8/8/8/8/8/8/3NK3 w - - 0 1"));
    expect(mb).toMatchObject({ w: 3, b: 0, diff: 3 });
    expect(mb.counts.w.n).toBe(1);
  });

  it("classifies the game phase", () => {
    expect(gamePhase(fromFen(START))).toBe("opening");
    expect(gamePhase(fromFen("8/5pk1/6p1/8/8/6P1/5PK1/3R4 w - - 0 40"))).toBe("endgame");
    expect(
      gamePhase(fromFen("r2q1rk1/pp2bppp/2n1bn2/3p4/3P4/2NBBN2/PP3PPP/R2Q1RK1 w - - 0 12")),
    ).toBe("middlegame");
  });

  it("measures material won along a PV only after the recapture", () => {
    const pos = fromFen("rnbqkb1r/pppppppp/8/4n3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 3");
    expect(pvMaterialSwing(pos, ["f3e5", "d7d6"], "w")).toBe(3);
    // Equal trade: 1.exd5 Qxd5.
    const trade = fromFen(play(START, "e2e4", "d7d5"));
    expect(pvMaterialSwing(trade, ["e4d5", "d8d5"], "w")).toBe(0);
  });
});
