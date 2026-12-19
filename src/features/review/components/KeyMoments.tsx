import type { KeyMoment } from "../lib/review";
import { QUALITY_META } from "../lib/quality";
import { QualityIcon } from "./QualityIcon";

function describe(k: KeyMoment): string {
  const side = k.color === "w" ? "White" : "Black";
  const before = Math.round(k.color === "w" ? k.whiteWinBefore : 100 - k.whiteWinBefore);
  const after = Math.round(k.color === "w" ? k.whiteWinAfter : 100 - k.whiteWinAfter);
  if (k.quality === "brilliant") return `${side} found the only move that holds everything together.`;
  if (before >= 60 && after <= 40) return `${side} let a winning position slip (${before}% → ${after}% to win).`;
  if (after <= 10) return `${side}'s chances collapsed (${before}% → ${after}%).`;
  return `${side}'s winning chances dropped from ${before}% to ${after}%.`;
}

/** The biggest swings of the game, each a jump target. */
export function KeyMoments({ moments, onSelect, complete }: { moments: KeyMoment[]; onSelect: (ply: number) => void; complete: boolean }) {
  return (
    <section className="rv-moments" aria-label="Key moments">
      <h3 className="rv-panel-title">Key moments</h3>
      {moments.length === 0 ? (
        <p className="rv-muted">
          {complete ? "No big swings — a steady game from both sides." : "Key moments appear as the analysis runs."}
        </p>
      ) : (
        <ol className="rv-moments__list">
          {moments.map((k) => (
            <li key={k.moveIndex}>
              <button type="button" className="rv-moment" onClick={() => onSelect(k.ply)}>
                {k.quality && <QualityIcon quality={k.quality} size={20} />}
                <span className="rv-moment__move mono">
                  {k.moveNumber}
                  {k.color === "w" ? "." : "…"} {k.san}
                  {k.quality && QUALITY_META[k.quality].isError && QUALITY_META[k.quality].glyph}
                </span>
                <span className="rv-moment__text">{describe(k)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
