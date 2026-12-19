import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PROGRESS,
  getProgress,
  resetProgress,
  updateProgress,
  type GameRecord,
} from "./progress";

const game = (i: number): GameRecord => ({
  id: `g${i}`,
  date: new Date(2026, 0, 1, 0, i).toISOString(),
  pgn: "1. e4 e5 *",
  result: "*",
  playerColor: "w",
  botLevel: 1,
});

describe("progress", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("returns defaults when nothing is stored", () => {
    expect(getProgress()).toEqual(DEFAULT_PROGRESS);
  });

  it("merges stored partial data over defaults (forward compatible)", () => {
    localStorage.setItem("chesswise:progress", JSON.stringify({ puzzleRating: 1500 }));
    const p = getProgress();
    expect(p.puzzleRating).toBe(1500);
    expect(p.puzzlesSolved).toBe(0);
    expect(p.games).toEqual([]);
  });

  it("falls back to defaults when stored data is corrupt", () => {
    localStorage.setItem("chesswise:progress", "{oops");
    expect(getProgress()).toEqual(DEFAULT_PROGRESS);
  });

  it("persists updates and returns the new value", () => {
    const next = updateProgress((p) => ({
      ...p,
      puzzlesSolved: p.puzzlesSolved + 1,
      puzzlesAttempted: p.puzzlesAttempted + 1,
      solvedPuzzleIds: [...p.solvedPuzzleIds, "abc12"],
    }));
    expect(next.puzzlesSolved).toBe(1);
    expect(getProgress()).toMatchObject({
      puzzlesSolved: 1,
      puzzlesAttempted: 1,
      solvedPuzzleIds: ["abc12"],
    });
  });

  it("does not mutate DEFAULT_PROGRESS", () => {
    const snapshot = structuredClone(DEFAULT_PROGRESS);
    updateProgress((p) => ({ ...p, openingsDrilled: { ...p.openingsDrilled, italian: 1 } }));
    resetProgress();
    expect(DEFAULT_PROGRESS).toEqual(snapshot);
  });

  it("caps stored games at the 50 most recent", () => {
    const games = Array.from({ length: 60 }, (_, i) => game(i));
    const next = updateProgress((p) => ({ ...p, games }));
    expect(next.games).toHaveLength(50);
    expect(next.games[0].id).toBe("g0");
    expect(next.games[49].id).toBe("g49");
    expect(getProgress().games).toHaveLength(50);
  });

  it("dispatches a chesswise:progress event with the new value", () => {
    const listener = vi.fn();
    window.addEventListener("chesswise:progress", listener);
    updateProgress((p) => ({ ...p, puzzleStreak: 3 }));
    window.removeEventListener("chesswise:progress", listener);
    expect(listener).toHaveBeenCalledTimes(1);
    const event = listener.mock.calls[0][0] as CustomEvent;
    expect(event.detail.puzzleStreak).toBe(3);
  });

  it("resets to defaults and notifies listeners", () => {
    updateProgress((p) => ({ ...p, puzzleRating: 1900, games: [game(1)] }));
    const listener = vi.fn();
    window.addEventListener("chesswise:progress", listener);
    resetProgress();
    window.removeEventListener("chesswise:progress", listener);
    expect(getProgress()).toEqual(DEFAULT_PROGRESS);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
