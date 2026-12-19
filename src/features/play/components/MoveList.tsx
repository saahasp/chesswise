import { useEffect, useRef } from "react";
import type { MoveQuality } from "@/engine";
import type { PlayedMove } from "../game/types";

const QUALITY_MARK: Partial<Record<MoveQuality, string>> = {
  brilliant: "!!",
  inaccuracy: "?!",
  mistake: "?",
  blunder: "??",
};

export function MoveList({
  moves,
  ply,
  onSelect,
  qualities,
}: {
  moves: readonly PlayedMove[];
  /** Ply currently shown (0 = start). */
  ply: number;
  onSelect: (ply: number) => void;
  /** Quality per ply index (0-based move index), if the coach analysed it. */
  qualities: Record<number, MoveQuality | undefined>;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !active) {
      if (list) list.scrollTop = list.scrollHeight;
      return;
    }
    const a = active.getBoundingClientRect();
    const l = list.getBoundingClientRect();
    if (a.top < l.top || a.bottom > l.bottom) {
      list.scrollTop += a.top - l.top - l.height / 2 + a.height / 2;
    }
  }, [ply, moves.length]);

  if (moves.length === 0) {
    return <p className="play-moves__empty">Moves will appear here. White starts.</p>;
  }

  const rows: [PlayedMove, PlayedMove | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);

  const cell = (m: PlayedMove | undefined, index: number) => {
    if (!m) return <span className="play-moves__cell" />;
    const q = qualities[index];
    return (
      <button
        type="button"
        className="play-moves__cell play-moves__move"
        aria-current={ply === index + 1 ? "true" : undefined}
        data-quality={q}
        onClick={() => onSelect(index + 1)}
        title={q ? `${m.san} — ${q}` : m.san}
      >
        {m.san}
        {q && QUALITY_MARK[q] && <span className="play-moves__mark">{QUALITY_MARK[q]}</span>}
      </button>
    );
  };

  return (
    <ol className="play-moves" ref={listRef} aria-label="Move list">
      {rows.map(([w, b], r) => (
        <li key={r} className="play-moves__row">
          <span className="play-moves__num">{r + 1}.</span>
          {cell(w, r * 2)}
          {cell(b, r * 2 + 1)}
        </li>
      ))}
    </ol>
  );
}
