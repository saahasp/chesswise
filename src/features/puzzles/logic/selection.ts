import { PUZZLE_THEMES, THEME_INFO, type Puzzle, type PuzzleTheme } from "../data/types";

export interface SelectionOptions {
  /** Target difficulty, usually the player's puzzle rating. */
  rating: number;
  /** Puzzles solved cleanly before; these are only offered once everything else is used up. */
  solvedIds?: ReadonlySet<string> | readonly string[];
  /** Recently seen puzzles to avoid immediate repeats (includes failed ones). */
  recentIds?: readonly string[];
  /** Restrict to puzzles carrying this theme. */
  theme?: PuzzleTheme | null;
  /** Never return this id (the puzzle currently on the board). */
  excludeId?: string | null;
  /** Random source in [0, 1). Injected for deterministic tests. */
  random?: () => number;
}

const WINDOWS = [100, 175, 275, 400, 600, 900, Infinity];
const POOL_SIZE = 5;

/**
 * Pick the next puzzle: unsolved first, then not-recently-seen, closest to the target rating.
 * Picks randomly among the few nearest candidates so the order isn't predictable.
 */
export function pickNextPuzzle(puzzles: readonly Puzzle[], opts: SelectionOptions): Puzzle | null {
  const random = opts.random ?? Math.random;
  const solved = opts.solvedIds instanceof Set ? opts.solvedIds : new Set(opts.solvedIds ?? []);
  const recent = new Set(opts.recentIds ?? []);
  let pool = puzzles.filter((p) => p.id !== opts.excludeId && (!opts.theme || p.themes.includes(opts.theme)));
  if (pool.length === 0) {
    // The only candidate is the excluded one — allow it rather than return nothing.
    pool = puzzles.filter((p) => !opts.theme || p.themes.includes(opts.theme));
    if (pool.length === 0) return null;
  }

  const tiers = [
    pool.filter((p) => !solved.has(p.id) && !recent.has(p.id)),
    pool.filter((p) => !solved.has(p.id)),
    pool.filter((p) => !recent.has(p.id)),
    pool,
  ];
  const tier = tiers.find((t) => t.length > 0) ?? pool;

  for (const w of WINDOWS) {
    const near = tier.filter((p) => Math.abs(p.rating - opts.rating) <= w);
    if (near.length >= Math.min(3, tier.length)) {
      const sorted = near.sort((a, b) => Math.abs(a.rating - opts.rating) - Math.abs(b.rating - opts.rating));
      const top = sorted.slice(0, POOL_SIZE);
      return top[Math.floor(random() * top.length)] ?? top[0];
    }
  }
  return tier[0];
}

/** Target rating for the n-th puzzle (0-based) of a Puzzle Rush run: starts easy, climbs steadily. */
export function rushTargetRating(index: number): number {
  return Math.round(650 + index * 55 + Math.max(0, index - 10) * 25);
}

/** Next Rush puzzle: nearest to the climbing target, never repeating within a run. */
export function pickRushPuzzle(puzzles: readonly Puzzle[], index: number, usedIds: readonly string[], random?: () => number): Puzzle | null {
  const used = new Set(usedIds);
  const pool = puzzles.filter((p) => !used.has(p.id));
  if (pool.length === 0) return null;
  const target = rushTargetRating(index);
  const sorted = [...pool].sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target));
  const top = sorted.slice(0, 3);
  return top[Math.floor((random ?? Math.random)() * top.length)] ?? top[0];
}

/** Count puzzles per theme, for the theme picker. */
export function themeCounts(puzzles: readonly Puzzle[]): Map<PuzzleTheme, number> {
  const m = new Map<PuzzleTheme, number>();
  for (const p of puzzles) for (const t of p.themes) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

/** Minimum puzzles for a theme to be offered, so a themed session doesn't run dry immediately. */
export const MIN_THEME_PUZZLES = 4;

/** Themes worth offering in the theme picker (skips length tags like "short"). */
export function availableThemes(puzzles: readonly Puzzle[]): PuzzleTheme[] {
  const counts = themeCounts(puzzles);
  return PUZZLE_THEMES.filter((t) => THEME_INFO[t].group !== "length" && (counts.get(t) ?? 0) >= MIN_THEME_PUZZLES);
}
