import { useEffect, useRef } from "react";
import type { MoveReview } from "../lib/review";
import { LOUD_QUALITIES, QUALITY_META } from "../lib/quality";
import { QualityIcon } from "./QualityIcon";

interface Row {
  number: number;
  w?: MoveReview;
  b?: MoveReview;
}

function toRows(moves: readonly MoveReview[]): Row[] {
  const rows: Row[] = [];
  for (const m of moves) {
    const { moveNumber, color } = m.move;
    let row = rows.at(-1);
    if (!row || row.number !== moveNumber || (color === "w" && row.w) || (color === "b" && row.b)) {
      row = { number: moveNumber };
      rows.push(row);
    }
    row[color] = m;
  }
  return rows;
}

/** Two-column move list with quality glyphs. `ply` is the cursor (moves[ply - 1] is active). */
export function MoveList({
  moves,
  ply,
  dimmed,
  onSelect,
}: {
  moves: readonly MoveReview[];
  ply: number;
  /** true while a variation is shown (main-line cursor is just the branch point) */
  dimmed: boolean;
  onSelect: (ply: number) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>("[aria-current='true']");
    if (!list || !active) return;
    const top = active.offsetTop - list.offsetTop;
    if (top < list.scrollTop) list.scrollTop = top - 8;
    else if (top + active.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = top + active.offsetHeight - list.clientHeight + 8;
  }, [ply]);

  if (moves.length === 0) {
    return <p className="rv-muted rv-movelist__empty">No moves yet. Make a move on the board to start.</p>;
  }

  const cell = (m: MoveReview | undefined, placeholder: boolean) => {
    if (!m) return <span className="rv-move rv-move--empty">{placeholder ? "…" : ""}</span>;
    const q = m.quality;
    const meta = q ? QUALITY_META[q] : null;
    const active = ply === m.move.index + 1;
    return (
      <button
        type="button"
        className={`rv-move ${active ? "rv-move--active" : ""} ${active && dimmed ? "rv-move--branch" : ""}`}
        aria-current={active ? "true" : undefined}
        onClick={() => onSelect(m.move.index + 1)}
        title={meta ? `${m.move.san} — ${meta.label}` : m.move.san}
        style={q && LOUD_QUALITIES.has(q) ? { color: meta!.color } : undefined}
      >
        <span className="rv-move__san">{m.move.san}</span>
        {q && LOUD_QUALITIES.has(q) && <span className="rv-move__glyph">{meta!.glyph}</span>}
        {q === "book" && (
          <QualityIcon quality={q} size={14} title={meta!.label} />
        )}
      </button>
    );
  };

  return (
    <ol className="rv-movelist" ref={listRef} aria-label="Moves">
      {toRows(moves).map((row, i) => (
        <li key={`${row.number}-${i}`} className="rv-movelist__row">
          <span className="rv-movelist__num">{row.number}.</span>
          {cell(row.w, !!row.b)}
          {cell(row.b, false)}
        </li>
      ))}
    </ol>
  );
}
