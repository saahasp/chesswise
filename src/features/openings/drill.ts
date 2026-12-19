/**
 * Pure drill logic. The learner plays one side; the trainer plays the other side's moves taken
 * from the opening's lines, choosing randomly among branches (biased toward lines that are due).
 */
import { lineStatus, type SrsState } from "./srs";
import type { StudyLine } from "./types";
import type { Color } from "@/components/board";

export interface DrillState {
  /** Moves played so far (SAN). */
  played: string[];
  /** The line currently being followed (index into `lines`). */
  target: number;
}

export type Rng = () => number;

export function sideToMove(ply: number): Color {
  return ply % 2 === 0 ? "w" : "b";
}

function startsWith(line: StudyLine, played: readonly string[]): boolean {
  return played.length < line.moves.length && played.every((m, i) => line.moves[i] === m);
}

/** Lines still compatible with the moves played so far (and not yet finished). */
export function compatibleLines(lines: readonly StudyLine[], played: readonly string[]): number[] {
  const out: number[] = [];
  lines.forEach((l, i) => {
    if (startsWith(l, played)) out.push(i);
  });
  return out;
}

function priority(line: StudyLine, srs: SrsState, now: number): number {
  const status = lineStatus(srs[line.key], now);
  return status === "due" ? 3 : status === "new" ? 2 : 1;
}

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}

/** Choose among candidate lines: only the highest-priority ones (due > new > rest), at random. */
export function chooseLine(
  lines: readonly StudyLine[],
  candidates: readonly number[],
  srs: SrsState,
  now: number,
  rng: Rng,
): number {
  if (candidates.length === 0) throw new Error("no candidate lines");
  const best = Math.max(...candidates.map((i) => priority(lines[i], srs, now)));
  return pick(
    candidates.filter((i) => priority(lines[i], srs, now) === best),
    rng,
  );
}

/**
 * Choose the trainer's next move: group compatible lines by their next move, pick a branch at
 * random (preferring branches that contain due/new lines), then a line within that branch.
 */
export function chooseOpponentMove(
  lines: readonly StudyLine[],
  state: DrillState,
  srs: SrsState,
  now: number,
  rng: Rng,
): { san: string; target: number } | null {
  const ply = state.played.length;
  const candidates = compatibleLines(lines, state.played);
  if (candidates.length === 0) return null;
  const branches = new Map<string, number[]>();
  for (const i of candidates) {
    const san = lines[i].moves[ply];
    branches.set(san, [...(branches.get(san) ?? []), i]);
  }
  const scored = [...branches.entries()].map(([san, idx]) => ({
    san,
    idx,
    score: Math.max(...idx.map((i) => priority(lines[i], srs, now))),
  }));
  const top = Math.max(...scored.map((s) => s.score));
  const branch = pick(
    scored.filter((s) => s.score === top),
    rng,
  );
  const target = branch.idx.includes(state.target) ? state.target : chooseLine(lines, branch.idx, srs, now, rng);
  return { san: branch.san, target };
}

export type LearnerVerdict =
  | { ok: true; target: number }
  | { ok: false; expected: string; target: number };

/**
 * Judge the learner's move. Any move that continues some compatible line is accepted (the
 * target switches to that line if needed); otherwise the target line's move is the correction.
 */
export function judgeLearnerMove(
  lines: readonly StudyLine[],
  state: DrillState,
  san: string,
  srs: SrsState,
  now: number,
  rng: Rng,
): LearnerVerdict {
  const ply = state.played.length;
  const candidates = compatibleLines(lines, state.played);
  const matching = candidates.filter((i) => lines[i].moves[ply] === san);
  if (matching.length > 0) {
    const target = matching.includes(state.target) ? state.target : chooseLine(lines, matching, srs, now, rng);
    return { ok: true, target };
  }
  const target = candidates.includes(state.target) ? state.target : (candidates[0] ?? state.target);
  return { ok: false, expected: lines[target].moves[ply], target };
}

export function isLineComplete(lines: readonly StudyLine[], state: DrillState): boolean {
  const line = lines[state.target];
  return !!line && state.played.length >= line.moves.length;
}
