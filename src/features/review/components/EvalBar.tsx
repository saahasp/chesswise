import type { Color } from "@/components/board/types";

/**
 * Vertical evaluation bar. `whiteWin` is 0..100 (null = unknown → centred, muted).
 * White's share always grows from White's side of the board.
 */
export function EvalBar({
  whiteWin,
  label,
  orientation,
  pending,
}: {
  whiteWin: number | null;
  label: string;
  orientation: Color;
  pending?: boolean;
}) {
  const w = whiteWin ?? 50;
  const whiteAhead = w >= 50;
  return (
    <div
      className={`rv-evalbar ${orientation === "b" ? "rv-evalbar--flipped" : ""} ${pending ? "rv-evalbar--pending" : ""}`}
      role="meter"
      aria-label="Evaluation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(w)}
      aria-valuetext={whiteWin == null ? "Not evaluated yet" : `${label} (White ${Math.round(w)}% to win)`}
    >
      <div className="rv-evalbar__white" style={{ height: `${w}%` }} />
      <span className={`rv-evalbar__label ${whiteAhead ? "rv-evalbar__label--white" : "rv-evalbar__label--black"}`}>
        {whiteWin == null ? "…" : label}
      </span>
    </div>
  );
}
