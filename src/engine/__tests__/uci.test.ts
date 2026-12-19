import { describe, expect, it } from "vitest";
import { goCommand, parseBestMove, parseInfoLine, pvToSan, sideToMove, toWhitePov } from "../uci";

describe("parseInfoLine", () => {
  it("parses a real Stockfish 19 MultiPV line", () => {
    const info = parseInfoLine(
      "info depth 5 seldepth 11 multipv 2 score cp -24 nodes 3814 nps 346727 hashfull 0 time 11 pv e7e6 g1f3 d7d5 e4d5 e6d5",
    );
    expect(info).toEqual({
      depth: 5,
      seldepth: 11,
      multipv: 2,
      score: { type: "cp", value: -24 },
      pv: ["e7e6", "g1f3", "d7d5", "e4d5", "e6d5"],
      nodes: 3814,
      nps: 346727,
      timeMs: 11,
    });
  });

  it("parses mate scores and defaults multipv to 1", () => {
    const info = parseInfoLine("info depth 4 seldepth 2 score mate 1 nodes 507 time 1 pv d1d8");
    expect(info?.score).toEqual({ type: "mate", value: 1 });
    expect(info?.multipv).toBe(1);
  });

  it("parses bounds", () => {
    expect(parseInfoLine("info depth 12 multipv 1 score cp 35 lowerbound nodes 1 pv e2e4")?.bound).toBe("lower");
    expect(parseInfoLine("info depth 12 score cp 35 upperbound pv e2e4")?.bound).toBe("upper");
  });

  it("accepts terminal lines with no pv", () => {
    expect(parseInfoLine("info depth 0 score mate 0")).toEqual({
      depth: 0,
      multipv: 1,
      score: { type: "mate", value: 0 },
      pv: [],
    });
  });

  it("ignores non-evaluation lines", () => {
    expect(parseInfoLine("info string NNUE evaluation using nn-xyz.nnue")).toBeNull();
    expect(parseInfoLine("info depth 10 currmove e2e4 currmovenumber 1")).toBeNull();
    expect(parseInfoLine("info nodes 100 nps 200")).toBeNull();
    expect(parseInfoLine("bestmove e2e4")).toBeNull();
    expect(parseInfoLine("info depth x score cp 1 pv e2e4")).toBeNull();
    expect(parseInfoLine("info depth 3 score wdl 1 2 3")).toBeNull();
    expect(parseInfoLine("")).toBeNull();
  });
});

describe("parseBestMove", () => {
  it("parses moves, ponder and (none)", () => {
    expect(parseBestMove("bestmove e7e6 ponder g1f3")).toEqual({ move: "e7e6", ponder: "g1f3" });
    expect(parseBestMove("bestmove d1d8")).toEqual({ move: "d1d8", ponder: null });
    expect(parseBestMove("bestmove (none)")).toEqual({ move: null, ponder: null });
    expect(parseBestMove("info depth 1")).toBeNull();
  });
});

describe("score normalization", () => {
  it("flips scores when black is to move", () => {
    expect(toWhitePov({ type: "cp", value: 30 }, "w")).toEqual({ type: "cp", value: 30 });
    expect(toWhitePov({ type: "cp", value: 30 }, "b")).toEqual({ type: "cp", value: -30 });
    expect(toWhitePov({ type: "mate", value: 3 }, "b")).toEqual({ type: "mate", value: -3 });
    expect(toWhitePov({ type: "mate", value: -2 }, "b")).toEqual({ type: "mate", value: 2 });
  });

  it("never yields negative zero", () => {
    expect(Object.is(toWhitePov({ type: "cp", value: 0 }, "b").value, 0)).toBe(true);
  });

  it("maps mate 0 (side to move is mated) to the winner", () => {
    expect(toWhitePov({ type: "mate", value: 0 }, "b")).toEqual({ type: "mate", value: 1 });
    expect(toWhitePov({ type: "mate", value: 0 }, "w")).toEqual({ type: "mate", value: -1 });
  });

  it("reads side to move from FEN", () => {
    expect(sideToMove("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1")).toBe("b");
    expect(sideToMove("8/8/8/8/8/8/8/K6k w - - 0 1")).toBe("w");
  });
});

describe("pvToSan", () => {
  const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  it("converts a PV and stops at the first illegal move", () => {
    expect(pvToSan(start, ["e2e4", "e7e5", "g1f3"])).toEqual(["e4", "e5", "Nf3"]);
    expect(pvToSan(start, ["e2e4", "e2e4", "g1f3"])).toEqual(["e4"]);
  });
  it("handles promotions and castling", () => {
    expect(pvToSan("8/P6k/8/8/8/8/8/K7 w - - 0 1", ["a7a8q"])).toEqual(["a8=Q"]);
    expect(pvToSan("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", ["e1g1", "e8c8"])).toEqual(["O-O", "O-O-O"]);
  });
  it("returns [] for an invalid fen", () => {
    expect(pvToSan("not a fen", ["e2e4"])).toEqual([]);
  });
});

describe("goCommand", () => {
  it("builds go commands", () => {
    expect(goCommand({ depth: 12 })).toBe("go depth 12");
    expect(goCommand({ movetimeMs: 500 })).toBe("go movetime 500");
    expect(goCommand({ depth: 3, movetimeMs: 150 })).toBe("go depth 3 movetime 150");
    expect(goCommand({})).toBe("go depth 14");
  });
});
