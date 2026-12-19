import { describe, expect, it } from "vitest";
import {
  canUndo,
  createGame,
  describeResult,
  fenAtPly,
  gameReducer,
  hasMatingMaterial,
  liveFen,
  replay,
  START_FEN,
  toPgn,
  turnOf,
} from "./gameReducer";
import { materialFromFen } from "./material";
import { rootReducer } from "./useChessGame";
import type { GameConfig, GameState } from "./types";

const cfg = (over: Partial<GameConfig> = {}): GameConfig => ({
  botLevel: 3,
  playerColor: "w",
  coachMode: true,
  timeControl: "none",
  ...over,
});

const NOW = new Date("2026-03-14T10:00:00Z");

function play(state: GameState, ...ucis: string[]): GameState {
  return ucis.reduce((s, m) => gameReducer(s, { type: "move", move: m }), state);
}

/** Build a state that starts from an arbitrary FEN-equivalent by playing SAN moves. */
function playSan(state: GameState, ...sans: string[]): GameState {
  let s = state;
  for (const san of sans) {
    const c = replay(s.moves);
    const mv = c.move(san);
    s = gameReducer(s, { type: "move", move: mv.from + mv.to + (mv.promotion ?? "") });
  }
  return s;
}

describe("createGame", () => {
  it("starts from the initial position with clocks per time control", () => {
    const g = createGame(cfg({ timeControl: "5+3" }), NOW);
    expect(g.moves).toEqual([]);
    expect(g.clocks).toEqual({ w: 300_000, b: 300_000 });
    expect(g.result).toBeNull();
    expect(g.startedAt).toBe(NOW.toISOString());
    expect(liveFen(g)).toBe(START_FEN);
    expect(createGame(cfg()).clocks).toBeNull();
  });

  it("generates unique ids", () => {
    expect(createGame(cfg(), NOW).id).not.toBe(createGame(cfg(), NOW).id);
  });
});

describe("moves", () => {
  it("applies legal UCI and object moves and records SAN + FENs", () => {
    let g = createGame(cfg(), NOW);
    g = play(g, "e2e4");
    g = gameReducer(g, { type: "move", move: { from: "e7", to: "e5" } });
    expect(g.moves.map((m) => m.san)).toEqual(["e4", "e5"]);
    expect(g.moves[0].fenBefore).toBe(START_FEN);
    expect(g.moves[1].fenBefore).toBe(g.moves[0].fenAfter);
    expect(turnOf(g)).toBe("w");
    expect(fenAtPly(g, 1)).toBe(g.moves[0].fenAfter);
    expect(fenAtPly(g, 0)).toBe(START_FEN);
  });

  it("ignores illegal or malformed moves (same reference)", () => {
    const g = createGame(cfg(), NOW);
    expect(play(g, "e2e5")).toBe(g);
    expect(play(g, "zz")).toBe(g);
    expect(gameReducer(g, { type: "move", move: { from: "e7", to: "e5" } })).toBe(g);
  });

  it("records captures and promotions", () => {
    let g = createGame(cfg(), NOW);
    g = playSan(g, "e4", "d5", "exd5");
    expect(g.moves[2].captured).toBe("p");
    // Race the a-pawn to promotion.
    g = playSan(createGame(cfg(), NOW), "b4", "a5", "bxa5", "Nc6", "a6", "Rb8", "axb7", "Nf6");
    g = play(g, "b7c8n");
    expect(g.moves.at(-1)?.san).toBe("bxc8=N");
    expect(g.moves.at(-1)?.promotion).toBe("n");
    expect(g.moves.at(-1)?.uci).toBe("b7c8n");
  });

  it("applies increment to the mover", () => {
    let g = createGame(cfg({ timeControl: "3+2" }), NOW);
    g = play(g, "e2e4");
    expect(g.clocks).toEqual({ w: 182_000, b: 180_000 });
  });

  it("refuses moves once the game is over", () => {
    const g = gameReducer(createGame(cfg(), NOW), { type: "resign" });
    expect(play(g, "e2e4")).toBe(g);
  });
});

describe("game-over detection", () => {
  it("detects checkmate (fool's mate)", () => {
    const g = playSan(createGame(cfg(), NOW), "f3", "e5", "g4", "Qh4#");
    expect(g.result).toEqual({ result: "0-1", winner: "b", reason: "checkmate" });
    expect(describeResult(g.result!, "w").title).toMatch(/Checkmated/);
  });

  it("detects stalemate", () => {
    // Shortest known stalemate (Sam Loyd, 10 moves).
    const g = playSan(
      createGame(cfg(), NOW),
      "e3", "a5", "Qh5", "Ra6", "Qxa5", "h5", "h4", "Rah6", "Qxc7", "f6",
      "Qxd7+", "Kf7", "Qxb7", "Qd3", "Qxb8", "Qh7", "Qxc8", "Kg6", "Qe6",
    );
    expect(g.result).toEqual({ result: "1/2-1/2", winner: null, reason: "stalemate" });
  });

  it("detects threefold repetition", () => {
    const g = playSan(createGame(cfg(), NOW), "Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8");
    expect(g.result?.reason).toBe("threefold");
  });

  it("detects insufficient material", () => {
    // K+N vs K after a forced sequence is long; check the helper on chess.js state instead.
    const c = replay([]);
    c.load("8/8/8/4k3/8/8/3NK3/8 w - - 0 1");
    expect(c.isInsufficientMaterial()).toBe(true);
    expect(hasMatingMaterial("8/8/8/4k3/8/8/3NK3/8 w - - 0 1", "w")).toBe(false);
    expect(hasMatingMaterial("8/8/8/4k3/8/8/3PK3/8 w - - 0 1", "w")).toBe(true);
    expect(hasMatingMaterial("8/8/8/4k3/8/8/2BNK3/8 w - - 0 1", "w")).toBe(true);
    expect(hasMatingMaterial(START_FEN, "b")).toBe(true);
  });

  it("records resignation as a loss for the player", () => {
    const g = gameReducer(createGame(cfg({ playerColor: "b" }), NOW), { type: "resign" });
    expect(g.result).toEqual({ result: "1-0", winner: "w", reason: "resign" });
    expect(gameReducer(g, { type: "resign" })).toBe(g);
  });
});

describe("undo / takeback", () => {
  it("removes the player's move and the bot's reply", () => {
    let g = play(createGame(cfg(), NOW), "e2e4", "e7e5", "g1f3", "b8c6");
    expect(canUndo(g)).toBe(true);
    g = gameReducer(g, { type: "undo" });
    expect(g.moves.map((m) => m.san)).toEqual(["e4", "e5"]);
    g = gameReducer(g, { type: "undo" });
    expect(g.moves).toEqual([]);
    expect(canUndo(g)).toBe(false);
  });

  it("removes only the player's move if the bot hasn't replied", () => {
    const g = gameReducer(play(createGame(cfg(), NOW), "e2e4"), { type: "undo" });
    expect(g.moves).toEqual([]);
  });

  it("never removes the bot's first move when the player is black", () => {
    let g = play(createGame(cfg({ playerColor: "b" }), NOW), "e2e4");
    expect(canUndo(g)).toBe(false);
    expect(gameReducer(g, { type: "undo" })).toBe(g);
    g = play(g, "e7e5", "g1f3");
    g = gameReducer(g, { type: "undo" });
    expect(g.moves.map((m) => m.san)).toEqual(["e4"]);
  });

  it("is disabled after the game ends", () => {
    const g = playSan(createGame(cfg(), NOW), "f3", "e5", "g4", "Qh4#");
    expect(canUndo(g)).toBe(false);
  });

  it("returns to the live view", () => {
    let g = play(createGame(cfg(), NOW), "e2e4", "e7e5");
    g = gameReducer(g, { type: "view", ply: 0 });
    g = gameReducer(g, { type: "undo" });
    expect(g.viewPly).toBeNull();
  });
});

describe("history navigation", () => {
  it("steps backwards and forwards, clamping, and snaps to live at the end", () => {
    let g = play(createGame(cfg(), NOW), "e2e4", "e7e5", "g1f3");
    g = gameReducer(g, { type: "step", delta: -1 });
    expect(g.viewPly).toBe(2);
    g = gameReducer(g, { type: "step", delta: -10 });
    expect(g.viewPly).toBe(0);
    g = gameReducer(g, { type: "step", delta: 1 });
    expect(g.viewPly).toBe(1);
    g = gameReducer(g, { type: "view", ply: 3 });
    expect(g.viewPly).toBeNull();
    expect(gameReducer(g, { type: "step", delta: 1 })).toBe(g);
  });

  it("keeps the viewed ply when a new move arrives", () => {
    let g = play(createGame(cfg(), NOW), "e2e4", "e7e5");
    g = gameReducer(g, { type: "view", ply: 1 });
    g = play(g, "g1f3");
    expect(g.viewPly).toBe(1);
  });
});

describe("clocks", () => {
  it("does not run before the first move", () => {
    const g = createGame(cfg({ timeControl: "10+0" }), NOW);
    expect(gameReducer(g, { type: "tick", elapsedMs: 5000 })).toBe(g);
  });

  it("ticks the side to move only", () => {
    let g = play(createGame(cfg({ timeControl: "10+0" }), NOW), "e2e4");
    g = gameReducer(g, { type: "tick", elapsedMs: 1500 });
    expect(g.clocks).toEqual({ w: 600_000, b: 598_500 });
    g = play(g, "e7e5");
    g = gameReducer(g, { type: "tick", elapsedMs: 250 });
    expect(g.clocks).toEqual({ w: 599_750, b: 598_500 });
  });

  it("flags on timeout and awards the win to the opponent", () => {
    let g = play(createGame(cfg({ timeControl: "3+2" }), NOW), "e2e4");
    g = gameReducer(g, { type: "tick", elapsedMs: 10 * 60_000 });
    expect(g.clocks?.b).toBe(0);
    expect(g.result).toEqual({ result: "1-0", winner: "w", reason: "timeout" });
    expect(gameReducer(g, { type: "tick", elapsedMs: 100 })).toBe(g);
  });

  it("is a draw on timeout if the opponent cannot mate", () => {
    const g: GameState = {
      ...play(createGame(cfg({ timeControl: "3+2" }), NOW), "e2e4"),
    };
    // Fake a final position where White (opponent of flagging Black) has a bare king.
    const last = { ...g.moves[0], fenAfter: "8/8/8/4k3/8/8/4K3/7q b - - 0 40" };
    const flagged = gameReducer({ ...g, moves: [last] }, { type: "tick", elapsedMs: 999_999 });
    expect(flagged.result).toEqual({ result: "1/2-1/2", winner: null, reason: "timeout" });
  });

  it("ignores ticks in untimed games and non-positive elapsed", () => {
    const g = play(createGame(cfg(), NOW), "e2e4");
    expect(gameReducer(g, { type: "tick", elapsedMs: 1000 })).toBe(g);
    const t = play(createGame(cfg({ timeControl: "5+3" }), NOW), "e2e4");
    expect(gameReducer(t, { type: "tick", elapsedMs: 0 })).toBe(t);
  });
});

describe("PGN", () => {
  it("writes headers, moves and result", () => {
    const g = playSan(createGame(cfg({ timeControl: "5+3" }), NOW), "f3", "e5", "g4", "Qh4#");
    const pgn = toPgn(g, { botName: "Pawnly", botElo: 800 });
    expect(pgn).toContain('[White "You"]');
    expect(pgn).toContain('[Black "Pawnly (800)"]');
    expect(pgn).toContain('[Result "0-1"]');
    expect(pgn).toContain('[TimeControl "300+3"]');
    expect(pgn).toContain('[Date "2026.03.14"]');
    expect(pgn).toMatch(/1\. f3 e5 2\. g4 Qh4# 0-1$/);
  });

  it("marks unfinished games with * and swaps names for black", () => {
    const g = play(createGame(cfg({ playerColor: "b" }), NOW), "e2e4");
    const pgn = toPgn(g, { botName: "Rookie" });
    expect(pgn).toContain('[White "Rookie"]');
    expect(pgn).toContain('[Black "You"]');
    expect(pgn).toContain('[Result "*"]');
    expect(pgn).toContain('[TimeControl "-"]');
    expect(pgn.trim().endsWith("1. e4 *")).toBe(true);
  });

  it("round-trips through chess.js", () => {
    const g = playSan(createGame(cfg(), NOW), "e4", "e5", "Nf3", "Nc6", "Bb5", "a6");
    const c = replay([]);
    c.loadPgn(toPgn(g, { botName: "X" }));
    expect(c.fen()).toBe(liveFen(g));
  });
});

describe("rootReducer", () => {
  it("starts and clears games", () => {
    const s = rootReducer(null, { type: "start", config: cfg() });
    expect(s?.moves).toEqual([]);
    expect(rootReducer(s, { type: "clear" })).toBeNull();
    expect(rootReducer(null, { type: "move", move: "e2e4" })).toBeNull();
  });
});

describe("materialFromFen", () => {
  it("is balanced at the start", () => {
    expect(materialFromFen(START_FEN)).toEqual({ captured: { w: [], b: [] }, diff: 0 });
  });

  it("lists captured pieces and the balance", () => {
    // White has captured both black knights and two pawns; black has captured a white pawn.
    const m = materialFromFen("r1bqkb1r/ppp2ppp/8/8/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1");
    expect(m.captured.w).toEqual(["n", "n", "p", "p"]);
    expect(m.captured.b).toEqual(["p"]);
    expect(m.diff).toBe(7);
  });

  it("handles promotions without negative counts", () => {
    // White promoted its h-pawn to a queen and lost the h1 rook: 7 pawns, 2 queens.
    const m = materialFromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPP1/RNBQKBNQ w KQkq - 0 1");
    expect(m.captured.b).toEqual(["r"]); // the promoted pawn is not "captured"
    expect(m.diff).toBe(9 - 1 - 5);
  });
});
