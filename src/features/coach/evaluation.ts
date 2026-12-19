/**
 * Score helpers. Engine scores are always from WHITE's point of view; the coach talks
 * to a particular side, so everything here converts to a chosen POV.
 */
import type { AnalysisResult, MoveClassification, MoveQuality, Score } from "@/engine/types";
import { colorName } from "./language";
import type { Color } from "./board";

const MATE_CP = 10000;

/** Centipawns from `pov`'s perspective; mates map to ±(10000 − 10·distance). */
export function povCp(score: Score, pov: Color): number {
  const sign = pov === "w" ? 1 : -1;
  if (score.type === "cp") return score.value * sign;
  if (score.value === 0) return 0;
  const white = Math.sign(score.value) * (MATE_CP - Math.abs(score.value) * 10);
  return white * sign;
}

/**
 * Mate distance from `pov`'s perspective: N > 0 means `pov` mates in N, N < 0 means
 * `pov` is getting mated in |N|. Null when there's no forced mate.
 */
export function mateFor(score: Score | null | undefined, pov: Color): number | null {
  if (!score || score.type !== "mate" || score.value === 0) return null;
  return pov === "w" ? score.value : -score.value;
}

export function topScore(analysis: AnalysisResult | null | undefined): Score | null {
  return analysis?.lines[0]?.score ?? null;
}

export function bestMoveOf(analysis: AnalysisResult | null | undefined): string | null {
  return analysis?.bestMove ?? analysis?.lines[0]?.pv[0] ?? null;
}

export type EvalBand = "winning" | "clearly-better" | "slightly-better" | "equal";

export function evalBand(cp: number): EvalBand {
  const a = Math.abs(cp);
  if (a < 35) return "equal";
  if (a < 100) return "slightly-better";
  if (a < 250) return "clearly-better";
  return "winning";
}

/** "roughly equal", "White is slightly better", "Black is winning", "White has mate in 3". */
export function evalWords(score: Score): string {
  const mate = mateFor(score, "w");
  if (mate !== null) {
    const side = colorName(mate > 0 ? "w" : "b");
    const n = Math.abs(mate);
    return n === 1 ? `${side} has mate in one` : `${side} has a forced mate in ${n}`;
  }
  const cp = povCp(score, "w");
  const band = evalBand(cp);
  if (band === "equal") return "the position is roughly equal";
  const side = colorName(cp > 0 ? "w" : "b");
  if (band === "slightly-better") return `${side} is slightly better`;
  if (band === "clearly-better") return `${side} is clearly better`;
  return `${side} is winning`;
}

/** Same idea as evalWords but addressed to `pov`: "you're winning", "it's roughly equal". */
export function evalWordsFor(score: Score, pov: Color): string {
  const mate = mateFor(score, pov);
  if (mate !== null) {
    const n = Math.abs(mate);
    if (mate > 0) return n === 1 ? "you have mate in one" : `you have a forced mate in ${n}`;
    return n === 1 ? "you're about to be mated" : `you're facing a forced mate in ${n}`;
  }
  const cp = povCp(score, pov);
  const band = evalBand(cp);
  if (band === "equal") return "it's roughly equal";
  const good = cp > 0;
  if (band === "slightly-better") return good ? "you're slightly better" : "you're slightly worse";
  if (band === "clearly-better") return good ? "you're clearly better" : "you're clearly worse";
  return good ? "you're winning" : "you're losing";
}

/** Lichess-style logistic win probability for `pov` (0..1). */
export function winChance(score: Score, pov: Color): number {
  const cp = Math.max(-1000, Math.min(1000, povCp(score, pov)));
  return 1 / (1 + Math.exp(-0.00368208 * cp));
}

/**
 * Local classification used only if the engine's classifier is unavailable.
 * Thresholds mirror common win-probability based schemes.
 */
export function fallbackClassify(args: {
  before: Score;
  after: Score;
  mover: Color;
  playedUci: string;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
}): MoveClassification {
  const { before, after, mover, playedUci, bestMoveUci, bestMoveSan } = args;
  const winBefore = winChance(before, mover);
  const winAfter = winChance(after, mover);
  const cpLoss = Math.max(
    0,
    Math.min(1000, povCp(before, mover)) - Math.min(1000, povCp(after, mover)),
  );
  const drop = winBefore - winAfter;
  let quality: MoveQuality;
  if (bestMoveUci && playedUci === bestMoveUci) quality = "best";
  else if (drop >= 0.2) quality = "blunder";
  else if (drop >= 0.1) quality = "mistake";
  else if (drop >= 0.05) quality = "inaccuracy";
  else if (drop >= 0.02) quality = "good";
  else quality = "excellent";
  return { quality, cpLoss, winBefore, winAfter, bestMoveUci, bestMoveSan };
}
