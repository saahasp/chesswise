// STUB — owned by the engine agent.
import type { MoveClassification, Score } from "./types";
export function winProbability(_score: Score): number {
  return 0.5;
}
export function scoreToCp(score: Score): number {
  return score.type === "cp" ? score.value : Math.sign(score.value) * 10000;
}
export function formatScore(_score: Score, _pov: "w" | "b" = "w"): string {
  return "0.00";
}
export function classifyMove(_args: {
  /** analysis of the position BEFORE the move */
  before: { score: Score; bestMoveUci: string | null; bestMoveSan: string | null };
  /** score of the position AFTER the move (white POV) */
  after: Score;
  mover: "w" | "b";
  playedUci: string;
  isBook?: boolean;
}): MoveClassification {
  throw new Error("not implemented");
}
