/**
 * Puzzle-specific persisted state. The shared rating/streak lives in `@/lib/progress`;
 * everything here is namespaced under "puzzles:".
 */
import { getProgress, updateProgress } from "@/lib/progress";
import { load, save } from "@/lib/storage";
import { estimateRd, updateRating, type RatingUpdate } from "./logic/rating";
import type { Puzzle } from "./data/types";

export const KEYS = {
  rd: "puzzles:rd",
  history: "puzzles:history",
  rushBest: "puzzles:rushBest",
  theme: "puzzles:theme",
  mode: "puzzles:mode",
} as const;

export interface HistoryEntry {
  id: string;
  rating: number;
  result: "solved" | "failed";
  /** Rating change, or null for unrated replays. */
  delta: number | null;
  at: string; // ISO
}

const HISTORY_CAP = 40;

export function loadHistory(): HistoryEntry[] {
  const h = load<HistoryEntry[]>(KEYS.history, []);
  return Array.isArray(h) ? h : [];
}

/** Record a rated (or unrated replay) result, updating the shared progress model. */
export function recordResult(puzzle: Puzzle, solved: boolean, rated: boolean): { update: RatingUpdate | null; history: HistoryEntry[] } {
  let update: RatingUpdate | null = null;
  updateProgress((p) => {
    const next = { ...p };
    if (rated) {
      const rd = load<number | null>(KEYS.rd, null) ?? estimateRd(p.puzzlesAttempted);
      update = updateRating({ rating: p.puzzleRating, rd }, puzzle.rating, solved);
      save(KEYS.rd, update.rd);
      next.puzzleRating = update.rating;
      next.puzzlesAttempted = p.puzzlesAttempted + 1;
      if (solved) next.puzzlesSolved = p.puzzlesSolved + 1;
      next.puzzleStreak = solved ? p.puzzleStreak + 1 : 0;
      next.bestPuzzleStreak = Math.max(p.bestPuzzleStreak, next.puzzleStreak);
    }
    if (solved && !p.solvedPuzzleIds.includes(puzzle.id)) next.solvedPuzzleIds = [...p.solvedPuzzleIds, puzzle.id];
    return next;
  });
  const entry: HistoryEntry = {
    id: puzzle.id,
    rating: puzzle.rating,
    result: solved ? "solved" : "failed",
    delta: (update as RatingUpdate | null)?.delta ?? null,
    at: new Date().toISOString(),
  };
  const history = [entry, ...loadHistory()].slice(0, HISTORY_CAP);
  save(KEYS.history, history);
  return { update, history };
}

export function currentRating(): number {
  return getProgress().puzzleRating;
}
