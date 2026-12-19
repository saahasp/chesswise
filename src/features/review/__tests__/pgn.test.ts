import { describe, expect, it } from "vitest";
import { looksLikeFen, normalizeFen, parseGameInput, splitFirstGame, tokenizeMovetext, toPgn } from "../lib/pgn";
import { START_FEN } from "../lib/timeline";

const FULL = `[Event "Casual Game"]
[Site "Berlin GER"]
[Date "1852.??.??"]
[White "Adolf Anderssen"]
[Black "Jean Dufresne"]
[Result "1-0"]
[ECO "C52"]

1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Qb3 Qf6
9.e5 Qg6 10.Re1 Nge7 11.Ba3 b5 12.Qxb5 Rb8 13.Qa4 Bb6 14.Nbd2 Bb7 15.Ne4 Qf5
16.Bxd3 Qh5 17.Nf6+ gxf6 18.exf6 Rg8 19.Rad1 Qxf3 20.Rxe7+ Nxe7 21.Qxd7+ Kxd7
22.Bf5+ Ke8 23.Bd7+ Kf8 24.Bxe7# 1-0`;

describe("parseGameInput — PGN", () => {
  it("parses a full PGN with headers", () => {
    const r = parseGameInput(FULL);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.kind).toBe("pgn");
    expect(r.game.headers.White).toBe("Adolf Anderssen");
    expect(r.game.result).toBe("1-0");
    expect(r.game.timeline.moves).toHaveLength(47);
    expect(r.game.timeline.fens).toHaveLength(48);
    expect(r.game.timeline.moves.at(-1)!.san).toBe("Bxe7#");
    expect(r.game.timeline.startFen).toBe(START_FEN);
  });

  it("strips comments, variations (nested), NAGs, glyphs and clock annotations", () => {
    const pgn = `1. e4 {best by test} e5 $1 2. Nf3!? (2. f4 exf4 (2... d5) 3. Nf3) Nc6?! ; line comment
3. Bb5 {[%clk 0:05:00]} a6 4. Ba4 *`;
    const r = parseGameInput(pgn);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.timeline.moves.map((m) => m.san)).toEqual(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4"]);
    expect(r.game.result).toBe("*");
  });

  it("accepts bare move lists, black move numbers, 0-0 castling and figurines", () => {
    const r = parseGameInput("1.e4 e5 2.♘f3 ♞c6 3.♗c4 ♝c5 4.0-0 Nf6 5.d3 0-0");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.timeline.moves.map((m) => m.san)).toEqual([
      "e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O", "Nf6", "d3", "O-O",
    ]);
  });

  it("handles promotions without '=' and en passant suffixes", () => {
    const r = parseGameInput(`[FEN "8/P7/8/8/8/8/8/k6K w - - 0 1"]\n\n1. a8Q+ Kb2`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.timeline.moves[0].san).toBe("a8=Q+");
  });

  it("supports a [FEN] header and starting with black", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    const r = parseGameInput(`[SetUp "1"]\n[FEN "${fen}"]\n\n1... c5 2. Nf3`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.timeline.startFen).toBe(fen);
    expect(r.game.timeline.moves[0]).toMatchObject({ san: "c5", color: "b", moveNumber: 1 });
    expect(r.game.timeline.moves[1]).toMatchObject({ san: "Nf3", color: "w", moveNumber: 2 });
  });

  it("uses only the first game of a multi-game file", () => {
    const r = parseGameInput(`[White "A"]\n\n1. d4 d5 1/2-1/2\n\n[White "B"]\n\n1. e4 e5 1-0`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.headers.White).toBe("A");
    expect(r.game.timeline.moves).toHaveLength(2);
    expect(r.game.result).toBe("1/2-1/2");
  });

  it("handles CRLF line endings and a BOM", () => {
    const r = parseGameInput("\uFEFF[White \"X\"]\r\n\r\n1. e4 e5\r\n");
    expect(r.ok).toBe(true);
  });

  it("reports the illegal move precisely", () => {
    const r = parseGameInput("1. e4 e5 2. Nf3 Nc6 3. Bb5 Ke7 4. Qh8");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain("4.Qh8");
    const r2 = parseGameInput("1. e4 Qh3");
    expect(!r2.ok && r2.error).toContain("1…Qh3");
  });

  it("gives friendly errors for empty / junk / header-only input", () => {
    expect(parseGameInput("   ")).toEqual({ ok: false, error: expect.stringMatching(/paste/i) });
    expect(parseGameInput("hello world").ok).toBe(false);
    const h = parseGameInput('[Event "x"]\n[White "y"]');
    expect(!h.ok && h.error).toMatch(/no moves/i);
  });

  it("rejects null moves", () => {
    const r = parseGameInput("1. e4 -- 2. d4");
    expect(!r.ok && r.error).toMatch(/null move/i);
  });

  it("unescapes header values", () => {
    const { headers } = splitFirstGame('[Event "The \\"Immortal\\" Game"]\n\n1. e4');
    expect(headers.Event).toBe('The "Immortal" Game');
  });
});

describe("parseGameInput — FEN", () => {
  it("parses a full FEN", () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    const r = parseGameInput(fen);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.game.kind).toBe("fen");
    expect(r.game.timeline.startFen).toBe(fen);
    expect(r.game.timeline.moves).toHaveLength(0);
  });

  it("completes a FEN missing trailing fields", () => {
    expect(normalizeFen("8/8/8/8/8/8/8/k6K w")).toBe("8/8/8/8/8/8/8/k6K w - - 0 1");
    expect(parseGameInput("4k3/8/8/8/8/8/8/4K3 b").ok).toBe(true);
  });

  it("reports invalid FENs", () => {
    const r = parseGameInput("8/8/8/8/8/8/8/8 w - - 0 1");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/FEN isn't valid/);
  });

  it("detects FEN-like strings", () => {
    expect(looksLikeFen(START_FEN)).toBe(true);
    expect(looksLikeFen("1. e4 e5")).toBe(false);
  });

  it("accepts a FEN followed by moves", () => {
    const r = parseGameInput(`${START_FEN}\n1. e4 e5`);
    expect(r.ok && r.game.timeline.moves.length).toBe(2);
  });
});

describe("tokenizeMovetext / toPgn", () => {
  it("returns the result token", () => {
    expect(tokenizeMovetext("1. e4 e5 ½-½").result).toBe("1/2-1/2");
  });

  it("round-trips through toPgn", () => {
    const r = parseGameInput(FULL);
    if (!r.ok) throw new Error(r.error);
    const again = parseGameInput(toPgn(r.game));
    expect(again.ok && again.game.timeline.moves.map((m) => m.san)).toEqual(r.game.timeline.moves.map((m) => m.san));
    expect(again.ok && again.game.headers.White).toBe("Adolf Anderssen");
  });
});
