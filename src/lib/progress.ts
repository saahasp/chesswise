/**
 * Shared player-progress model, persisted locally (there are no accounts in v2 —
 * everything stays on the user's device). Feature modules record events here;
 * the landing page / profile summary reads it.
 */
import { load, save } from "./storage";

export interface GameRecord {
  id: string;
  date: string; // ISO
  pgn: string;
  result: "1-0" | "0-1" | "1/2-1/2" | "*";
  playerColor: "w" | "b";
  botLevel: number;
  accuracy?: number;
}

export interface Progress {
  puzzleRating: number;
  puzzlesSolved: number;
  puzzlesAttempted: number;
  puzzleStreak: number;
  bestPuzzleStreak: number;
  solvedPuzzleIds: string[];
  openingsDrilled: Record<string, number>; // opening id -> times completed
  games: GameRecord[]; // most recent first, capped at 50
}

const KEY = "progress";
export const DEFAULT_PROGRESS: Progress = {
  puzzleRating: 1200,
  puzzlesSolved: 0,
  puzzlesAttempted: 0,
  puzzleStreak: 0,
  bestPuzzleStreak: 0,
  solvedPuzzleIds: [],
  openingsDrilled: {},
  games: [],
};

export function getProgress(): Progress {
  return { ...DEFAULT_PROGRESS, ...load<Partial<Progress>>(KEY, {}) };
}

export function updateProgress(fn: (p: Progress) => Progress): Progress {
  const next = fn(getProgress());
  next.games = next.games.slice(0, 50);
  save(KEY, next);
  window.dispatchEvent(new CustomEvent("chesswise:progress", { detail: next }));
  return next;
}

export function resetProgress(): void {
  save(KEY, DEFAULT_PROGRESS);
  window.dispatchEvent(new CustomEvent("chesswise:progress", { detail: DEFAULT_PROGRESS }));
}
