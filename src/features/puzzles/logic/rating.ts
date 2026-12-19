/**
 * Glicko-1 rating update for a single player-vs-puzzle "game".
 *
 * The player's rating deviation (RD) shrinks as they solve more puzzles, so a new player's
 * rating moves quickly at first and settles down later. Puzzles are treated as opponents
 * with a fixed, well-established deviation.
 */

export const DEFAULT_RATING = 1200;
export const DEFAULT_RD = 350;
export const MIN_RD = 60;
export const MAX_RD = 350;
export const PUZZLE_RD = 75;
export const MIN_RATING = 400;
export const MAX_RATING = 3200;

const Q = Math.log(10) / 400;

function g(rd: number): number {
  return 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));
}

/** Probability that the player solves a puzzle of `puzzleRating`. */
export function expectedScore(playerRating: number, puzzleRating: number, puzzleRd = PUZZLE_RD): number {
  return 1 / (1 + Math.pow(10, (-g(puzzleRd) * (playerRating - puzzleRating)) / 400));
}

export interface RatingState {
  rating: number;
  rd: number;
}

export interface RatingUpdate extends RatingState {
  delta: number;
}

/**
 * Apply one result. `solved` = true for a clean first-try solve, false otherwise.
 * Returns the new rating (rounded) and deviation plus the signed rounded delta.
 */
export function updateRating(player: RatingState, puzzleRating: number, solved: boolean): RatingUpdate {
  const rd = clamp(Number.isFinite(player.rd) ? player.rd : DEFAULT_RD, MIN_RD, MAX_RD);
  const r = Number.isFinite(player.rating) ? player.rating : DEFAULT_RATING;
  const gj = g(PUZZLE_RD);
  const e = expectedScore(r, puzzleRating);
  const d2 = 1 / (Q * Q * gj * gj * e * (1 - e));
  const denom = 1 / (rd * rd) + 1 / d2;
  const s = solved ? 1 : 0;
  const rawRating = r + (Q / denom) * gj * (s - e);
  const rating = Math.round(clamp(rawRating, MIN_RATING, MAX_RATING));
  const newRd = clamp(Math.sqrt(1 / denom), MIN_RD, MAX_RD);
  return { rating, rd: Math.round(newRd * 10) / 10, delta: rating - Math.round(r) };
}

/** Rough deviation for a player we have no stored RD for, based on how much they've played. */
export function estimateRd(puzzlesAttempted: number): number {
  return clamp(DEFAULT_RD - puzzlesAttempted * 12, MIN_RD, MAX_RD);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
