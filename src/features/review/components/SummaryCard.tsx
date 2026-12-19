import type { Color } from "@/components/board/types";
import type { GameReview } from "../lib/review";
import { QUALITY_META, QUALITY_ORDER } from "../lib/quality";
import { QualityIcon } from "./QualityIcon";

export interface PlayerInfo {
  name: string;
  rating?: string;
}

const RESULT_TEXT: Record<string, string> = {
  "1-0": "White won",
  "0-1": "Black won",
  "1/2-1/2": "Draw",
  "*": "Unfinished",
};

function Accuracy({ value, pending }: { value: number | null; pending: boolean }) {
  if (value == null) return <span className="rv-acc rv-acc--none">—</span>;
  return (
    <span className="rv-acc" title={pending ? "Still analysing — so far" : undefined}>
      {value.toFixed(1)}
      {pending && <span className="rv-acc__pending">*</span>}
    </span>
  );
}

/** Players, result, opening, accuracy and a per-quality count table. */
export function SummaryCard({
  players,
  result,
  opening,
  review,
  onFilter,
}: {
  players: Record<Color, PlayerInfo>;
  result: string;
  opening: { eco: string; name: string } | null;
  review: GameReview;
  /** jump to the first move of a given quality for a side */
  onFilter?: (color: Color, quality: (typeof QUALITY_ORDER)[number]) => void;
}) {
  const pending = !review.complete;
  return (
    <section className="rv-summary" aria-label="Game summary">
      <div className="rv-summary__players">
        {(["w", "b"] as const).map((c) => (
          <div key={c} className={`rv-player rv-player--${c}`}>
            <span className={`rv-player__swatch rv-player__swatch--${c}`} aria-hidden="true" />
            <span className="rv-player__name">
              {players[c].name}
              {players[c].rating && <span className="rv-player__rating"> ({players[c].rating})</span>}
            </span>
            <Accuracy value={review.sides[c].accuracy} pending={pending} />
            <span className="rv-player__acclabel">accuracy</span>
          </div>
        ))}
      </div>
      <p className="rv-summary__meta">
        <strong>{RESULT_TEXT[result] ?? result}</strong>
        {result !== "*" && <span className="mono"> · {result}</span>}
        {opening && (
          <>
            {" "}
            · <span className="rv-summary__opening">{opening.name}</span>{" "}
            <span className="rv-muted mono">{opening.eco}</span>
          </>
        )}
      </p>

      <table className="rv-counts">
        <caption className="visually-hidden">Move quality counts</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Quality</span>
            </th>
            <th scope="col">White</th>
            <th scope="col">Black</th>
          </tr>
        </thead>
        <tbody>
          {QUALITY_ORDER.map((q) => {
            const w = review.sides.w.counts[q];
            const b = review.sides.b.counts[q];
            const cell = (c: Color, n: number) =>
              n > 0 && onFilter ? (
                <button type="button" className="rv-counts__n" onClick={() => onFilter(c, q)} title={`Jump to ${c === "w" ? "White" : "Black"}'s first ${QUALITY_META[q].label.toLowerCase()}`}>
                  {n}
                </button>
              ) : (
                <span className={`rv-counts__n ${n === 0 ? "rv-counts__n--zero" : ""}`}>{n}</span>
              );
            return (
              <tr key={q}>
                <th scope="row">
                  <QualityIcon quality={q} size={16} />
                  <span style={{ color: QUALITY_META[q].color }}>{QUALITY_META[q].label}</span>
                </th>
                <td>{cell("w", w)}</td>
                <td>{cell("b", b)}</td>
              </tr>
            );
          })}
          <tr className="rv-counts__acpl">
            <th scope="row" title="Average centipawn loss — lower is better">
              Avg. centipawn loss
            </th>
            <td className="mono">{review.sides.w.acpl == null ? "—" : Math.round(review.sides.w.acpl)}</td>
            <td className="mono">{review.sides.b.acpl == null ? "—" : Math.round(review.sides.b.acpl)}</td>
          </tr>
        </tbody>
      </table>
      {pending && <p className="rv-muted rv-summary__note">* Analysis in progress — numbers so far.</p>}
    </section>
  );
}
