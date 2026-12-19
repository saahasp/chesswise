/**
 * Score math and move classification.
 *
 * Everything here works on WHITE-POV `Score`s (as produced by the engine layer) and is
 * pure, so it can be used both live and when re-analysing stored games.
 */
import type { MoveClassification, MoveQuality, Score } from "./types";

/** Lichess' logistic coefficient mapping centipawns to win probability. */
const WIN_COEFF = 0.00368208;
/** Centipawn magnitude used for forced mates (minus the distance to mate). */
const MATE_CP = 10000;
/** Clamp used when computing centipawn loss so one mate swing doesn't dominate ACPL. */
const CP_LOSS_CLAMP = 1000;

/**
 * Win-probability drop thresholds (mover's POV, 0..1 scale). A move is classified by the
 * first bucket whose upper bound exceeds its drop. Roughly matches lichess (which uses
 * 0.05 / 0.10 / 0.15 on this scale) but is a little more forgiving, like chess.com.
 */
export const CLASSIFY_THRESHOLDS = {
  excellent: 0.02,
  good: 0.05,
  inaccuracy: 0.1,
  mistake: 0.2,
} as const;

/** Win probability (0..1) for WHITE. Forced mates map to exactly 0 or 1. */
export function winProbability(score: Score): number {
  if (score.type === "mate") {
    if (score.value === 0) return 0.5; // never produced by the engine layer (see toWhitePov)
    return score.value > 0 ? 1 : 0;
  }
  return 1 / (1 + Math.exp(-WIN_COEFF * score.value));
}

/** Centipawns from White's POV. Mate in N maps to ±(10000 − N) so shorter mates rank higher. */
export function scoreToCp(score: Score): number {
  if (score.type === "cp") return score.value;
  if (score.value === 0) return 0;
  return Math.sign(score.value) * (MATE_CP - Math.abs(score.value));
}

/**
 * Human-readable evaluation: "+1.23", "-0.40", "0.00", "M3", "-M2".
 * `pov` = "b" flips the sign so the string reads from Black's perspective.
 */
export function formatScore(score: Score, pov: "w" | "b" = "w"): string {
  const v = pov === "b" ? -score.value : score.value;
  if (score.type === "mate") {
    return v < 0 ? `-M${Math.abs(v)}` : `M${Math.abs(v)}`;
  }
  const pawns = Math.abs(v) / 100;
  const text = pawns.toFixed(2);
  if (text === "0.00") return "0.00";
  return `${v > 0 ? "+" : "-"}${text}`;
}

/** Win probability from the given side's POV. */
function moverWin(score: Score, mover: "w" | "b"): number {
  const w = winProbability(score);
  return mover === "w" ? w : 1 - w;
}

function moverCp(score: Score, mover: "w" | "b"): number {
  const cp = Math.max(-CP_LOSS_CLAMP, Math.min(CP_LOSS_CLAMP, scoreToCp(score)));
  return mover === "w" ? cp : -cp;
}

/**
 * Classify a played move.
 *
 * Rules, in order:
 *  1. `isBook` → "book".
 *  2. Played move equals the engine's best move → "best", upgraded to "brilliant" when
 *     it was the ONLY good move: `secondBest` (score of the engine's 2nd line, white POV)
 *     is supplied, the alternative would have cost ≥ 0.2 win probability, the position
 *     was not already trivially won (< 0.95 before), and the mover is not worse after it
 *     (≥ 0.5). This is a "found the only move" heuristic — true sacrifice detection would
 *     need material tracking, which is out of scope here.
 *  3. Otherwise by win-probability drop: < 0.02 excellent, < 0.05 good,
 *     < 0.10 inaccuracy, < 0.20 mistake, else blunder.
 *
 * `cpLoss` is clamped per side to ±1000 cp before subtracting, so it is suitable for ACPL.
 */
export function classifyMove(args: {
  /** analysis of the position BEFORE the move */
  before: { score: Score; bestMoveUci: string | null; bestMoveSan: string | null };
  /** score of the position AFTER the move (white POV) */
  after: Score;
  mover: "w" | "b";
  playedUci: string;
  isBook?: boolean;
  /** optional: score (white POV) of the engine's second-best line before the move */
  secondBest?: Score;
}): MoveClassification {
  const { before, after, mover, playedUci, isBook, secondBest } = args;
  const winBefore = moverWin(before.score, mover);
  const winAfter = moverWin(after, mover);
  const drop = Math.max(0, winBefore - winAfter);
  const cpLoss = Math.max(0, moverCp(before.score, mover) - moverCp(after, mover));
  const isBest = before.bestMoveUci !== null && sameUci(playedUci, before.bestMoveUci);

  let quality: MoveQuality;
  if (isBook) quality = "book";
  else if (isBest) {
    const onlyMove =
      secondBest !== undefined &&
      winBefore - moverWin(secondBest, mover) >= 0.2 &&
      winBefore < 0.95 &&
      winAfter >= 0.5;
    quality = onlyMove ? "brilliant" : "best";
  } else if (drop < CLASSIFY_THRESHOLDS.excellent) quality = "excellent";
  else if (drop < CLASSIFY_THRESHOLDS.good) quality = "good";
  else if (drop < CLASSIFY_THRESHOLDS.inaccuracy) quality = "inaccuracy";
  else if (drop < CLASSIFY_THRESHOLDS.mistake) quality = "mistake";
  else quality = "blunder";

  return {
    quality,
    cpLoss: isBest ? 0 : Math.round(cpLoss),
    winBefore,
    winAfter,
    bestMoveUci: before.bestMoveUci,
    bestMoveSan: before.bestMoveSan,
  };
}

/** Compare UCI moves case-insensitively (some GUIs upper-case promotion pieces). */
function sameUci(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * Lichess per-move accuracy (0..100) from the mover's win probability (0..1) before and
 * after the move. A move that doesn't lose win probability scores 100.
 */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const diff = (winBefore - winAfter) * 100;
  if (diff <= 0) return 100;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * diff) - 3.166924740191411;
  return Math.max(0, Math.min(100, raw));
}

/**
 * Game accuracy (0..100) for ONE player, lichess-style: the average of a
 * volatility-weighted mean and the harmonic mean of per-move accuracies.
 * Pass that player's moves in order (MoveClassification objects work directly).
 * Returns null for an empty list.
 */
export function gameAccuracy(list: ReadonlyArray<{ winBefore: number; winAfter: number }>): number | null {
  if (list.length === 0) return null;
  const accs = list.map((m) => moveAccuracy(m.winBefore, m.winAfter));
  const wins = list.map((m) => m.winBefore * 100);

  // Volatility weights: stdev of win% in a sliding window around each move.
  const win = Math.max(2, Math.min(8, Math.floor(list.length / 10)));
  const weights = accs.map((_, i) => {
    const start = Math.max(0, Math.min(i - Math.floor(win / 2), wins.length - win));
    const slice = wins.slice(Math.max(0, start), Math.max(0, start) + win);
    return Math.max(0.5, Math.min(12, stdev(slice)));
  });
  const wSum = weights.reduce((a, b) => a + b, 0);
  const weighted = accs.reduce((sum, a, i) => sum + a * weights[i], 0) / wSum;
  const harmonic = accs.length / accs.reduce((sum, a) => sum + 1 / Math.max(a, 1), 0);
  return (weighted + harmonic) / 2;
}

function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length);
}
