import { describe, expect, it } from "vitest";
import { currentFen, currentMove, initialNavState, navReducer, type LoadedGame, type NavState } from "../lib/navigation";
import { buildTimeline, START_FEN } from "../lib/timeline";

const game = (sans: string[], editable = false): LoadedGame => ({
  id: "g",
  source: "pgn",
  headers: {},
  result: "*",
  timeline: buildTimeline(START_FEN, sans),
  editable,
  orientation: "w",
});

const load = (g: LoadedGame, ply = 0): NavState => navReducer(initialNavState, { type: "load", game: g, ply });

describe("navReducer — main line", () => {
  it("steps, clamps and jumps", () => {
    let s = load(game(["e4", "e5", "Nf3"]));
    expect(currentFen(s)).toBe(START_FEN);
    expect(currentMove(s)).toBeNull();
    s = navReducer(s, { type: "step", delta: -1 });
    expect(s.ply).toBe(0);
    s = navReducer(s, { type: "step", delta: 1 });
    expect(currentMove(s)!.san).toBe("e4");
    s = navReducer(s, { type: "last" });
    expect(s.ply).toBe(3);
    s = navReducer(s, { type: "step", delta: 1 });
    expect(s.ply).toBe(3);
    s = navReducer(s, { type: "goto", ply: 99 });
    expect(s.ply).toBe(3);
    s = navReducer(s, { type: "first" });
    expect(s.ply).toBe(0);
  });

  it("playing the game's next move just advances", () => {
    const s = navReducer(load(game(["e4", "e5"])), { type: "play", move: { from: "e2", to: "e4" } });
    expect(s.ply).toBe(1);
    expect(s.variation).toBeNull();
  });

  it("ignores illegal moves", () => {
    const s0 = load(game(["e4"]));
    expect(navReducer(s0, { type: "play", move: { from: "e2", to: "e5" } })).toBe(s0);
  });
});

describe("navReducer — variations", () => {
  it("branches, extends, navigates and returns to the game", () => {
    let s = load(game(["e4", "e5", "Nf3"]), 1);
    s = navReducer(s, { type: "play", move: { from: "c7", to: "c5" } });
    expect(s.variation).toMatchObject({ basePly: 1, cursor: 1 });
    expect(currentMove(s)!.san).toBe("c5");
    s = navReducer(s, { type: "play", move: { from: "g1", to: "f3" } });
    expect(s.variation!.moves.map((m) => m.san)).toEqual(["c5", "Nf3"]);
    s = navReducer(s, { type: "step", delta: -1 });
    expect(s.variation!.cursor).toBe(1);
    // replaying the same continuation re-uses it
    s = navReducer(s, { type: "play", move: { from: "g1", to: "f3" } });
    expect(s.variation!.moves).toHaveLength(2);
    expect(s.variation!.cursor).toBe(2);
    // a different move truncates
    s = navReducer(s, { type: "varGoto", cursor: 1 });
    s = navReducer(s, { type: "play", move: { from: "b1", to: "c3" } });
    expect(s.variation!.moves.map((m) => m.san)).toEqual(["c5", "Nc3"]);
    s = navReducer(s, { type: "exitVariation" });
    expect(s.variation).toBeNull();
    expect(s.ply).toBe(1);
  });

  it("stepping back past the first variation move returns to the base", () => {
    let s = load(game(["e4"]), 0);
    s = navReducer(s, { type: "play", move: { from: "d2", to: "d4" } });
    s = navReducer(s, { type: "step", delta: -1 });
    expect(s.variation).toBeNull();
    expect(s.ply).toBe(0);
  });

  it("goto exits the variation", () => {
    let s = load(game(["e4", "e5"]));
    s = navReducer(s, { type: "play", move: { from: "d2", to: "d4" } });
    s = navReducer(s, { type: "goto", ply: 2 });
    expect(s.variation).toBeNull();
    expect(s.ply).toBe(2);
  });

  it("previews an engine line from the current position", () => {
    let s = load(game(["e4", "e5"]), 2);
    s = navReducer(s, { type: "preview", uci: ["g1f3", "b8c6", "f1b5", "zzzz"], cursor: 2 });
    expect(s.variation!.moves.map((m) => m.san)).toEqual(["Nf3", "Nc6", "Bb5"]);
    expect(s.variation!.cursor).toBe(2);
    expect(currentMove(s)!.san).toBe("Nc6");
    // preview again from inside the variation appends after the cursor
    s = navReducer(s, { type: "preview", uci: ["f1c4"] });
    expect(s.variation!.moves.map((m) => m.san)).toEqual(["Nf3", "Nc6", "Bc4"]);
    expect(s.variation!.cursor).toBe(3);
  });
});

describe("navReducer — editable boards", () => {
  it("extends the main line when playing at its end", () => {
    let s = load(game([], true));
    s = navReducer(s, { type: "play", move: { from: "e2", to: "e4" } });
    s = navReducer(s, { type: "play", move: { from: "e7", to: "e5" } });
    expect(s.variation).toBeNull();
    expect(s.ply).toBe(2);
    expect(s.game!.timeline.moves.map((m) => m.san)).toEqual(["e4", "e5"]);
    expect(s.game!.timeline.fens).toHaveLength(3);
    // in the middle it branches instead
    s = navReducer(s, { type: "goto", ply: 1 });
    s = navReducer(s, { type: "play", move: { from: "c7", to: "c5" } });
    expect(s.variation).not.toBeNull();
  });
});
