import { formatScore, winProbability, type Score } from "@/engine";
import type { Color } from "@/components/board/types";

/** Vertical evaluation bar. White's share fills from White's side of the board. */
export function EvalBar({ score, orientation }: { score: Score | null; orientation: Color }) {
  const white = score ? winProbability(score) : 0.5;
  const pct = Math.round(Math.min(0.98, Math.max(0.02, white)) * 1000) / 10;
  const label = score ? formatScore(score, "w") : "…";
  const whiteAhead = white >= 0.5;
  return (
    <div
      className="play-eval"
      data-orientation={orientation}
      role="meter"
      aria-label="Engine evaluation (White's point of view)"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white * 100)}
      aria-valuetext={score ? label : "Calculating"}
    >
      <div className="play-eval__white" style={{ blockSize: `${pct}%` }} />
      <span className="play-eval__label" data-side={whiteAhead ? "w" : "b"}>
        {label.replace(/^\+/, "")}
      </span>
    </div>
  );
}
