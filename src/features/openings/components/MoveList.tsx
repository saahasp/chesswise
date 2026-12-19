import { moveNumberLabel } from "../chess";

export interface MoveListProps {
  moves: readonly string[];
  /** Number of plies currently shown on the board (0 = start position). */
  cursor: number;
  onSelect?: (ply: number) => void;
  /** Ply index from which moves are off the study line (rendered muted/italic). */
  divergeAt?: number;
  /** Plies that carry a comment get a small marker. */
  commented?: readonly (string | undefined)[];
  /** Shown when there are no moves. */
  emptyLabel?: string;
  ariaLabel?: string;
}

export function MoveList({
  moves,
  cursor,
  onSelect,
  divergeAt,
  commented,
  emptyLabel = "No moves yet.",
  ariaLabel = "Moves",
}: MoveListProps) {
  if (moves.length === 0) {
    return <p className="op-moves__empty">{emptyLabel}</p>;
  }
  const rows: number[] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push(i);

  return (
    <ol className="op-moves" aria-label={ariaLabel}>
      {rows.map((i) => (
        <li key={i} className="op-moves__row">
          <span className="op-moves__num" aria-hidden="true">
            {Math.floor(i / 2) + 1}.
          </span>
          {[i, i + 1].map((ply) =>
            ply < moves.length ? (
              <MoveCell
                key={ply}
                ply={ply}
                san={moves[ply]}
                current={ply === cursor - 1}
                future={ply >= cursor}
                offLine={divergeAt !== undefined && ply >= divergeAt}
                hasComment={!!commented?.[ply]}
                onSelect={onSelect}
              />
            ) : (
              <span key={ply} />
            ),
          )}
        </li>
      ))}
    </ol>
  );
}

function MoveCell({
  ply,
  san,
  current,
  future,
  offLine,
  hasComment,
  onSelect,
}: {
  ply: number;
  san: string;
  current: boolean;
  future: boolean;
  offLine: boolean;
  hasComment: boolean;
  onSelect?: (ply: number) => void;
}) {
  const cls = [
    "op-moves__move",
    current && "is-current",
    future && "is-future",
    offLine && "is-offline",
    hasComment && "has-comment",
  ]
    .filter(Boolean)
    .join(" ");
  const label = `${moveNumberLabel(ply)} ${san}`;
  if (!onSelect) {
    return (
      <span className={cls} aria-current={current ? "step" : undefined}>
        {san}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      aria-label={label}
      aria-current={current ? "step" : undefined}
      onClick={() => onSelect(ply + 1)}
    >
      {san}
    </button>
  );
}
