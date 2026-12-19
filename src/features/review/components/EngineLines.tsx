import { formatScore, type AnalysisResult } from "@/engine";
import { numberSanLine } from "../lib/timeline";

/** Top engine lines for the displayed position; click a move to preview the line on the board. */
export function EngineLines({
  fen,
  result,
  searching,
  error,
  terminal,
  onPreview,
  onHover,
}: {
  fen: string;
  result: AnalysisResult | null;
  searching: boolean;
  error: string | null;
  /** text to show instead of lines for game-over positions */
  terminal: string | null;
  onPreview: (uci: string[], cursor: number) => void;
  onHover: (uci: string | null) => void;
}) {
  const lines = result?.lines ?? [];
  return (
    <section className="rv-lines" aria-label="Engine lines">
      <header className="rv-lines__head">
        <h3 className="rv-panel-title">Engine</h3>
        <span className="rv-lines__meta mono" aria-live="polite">
          {terminal
            ? "game over"
            : error
              ? ""
              : result
                ? `depth ${result.depth}${searching ? "…" : ""}`
                : searching
                  ? "thinking…"
                  : ""}
        </span>
      </header>
      {terminal ? (
        <p className="rv-muted">{terminal}</p>
      ) : error ? (
        <p className="rv-error">{error}</p>
      ) : lines.length === 0 ? (
        <ul className="rv-lines__list" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="rv-line rv-line--skeleton" />
          ))}
        </ul>
      ) : (
        <ul className="rv-lines__list">
          {lines.map((line) => {
            const numbered = numberSanLine(fen, line.pvSan.slice(0, 10));
            const positive = line.score.value > 0;
            const zero = line.score.value === 0 && line.score.type === "cp";
            return (
              <li
                key={line.rank}
                className="rv-line"
                onMouseEnter={() => onHover(line.pv[0] ?? null)}
                onMouseLeave={() => onHover(null)}
              >
                <button
                  type="button"
                  className={`rv-line__score mono ${zero ? "" : positive ? "rv-line__score--w" : "rv-line__score--b"}`}
                  onClick={() => onPreview(line.pv, 1)}
                  onFocus={() => onHover(line.pv[0] ?? null)}
                  onBlur={() => onHover(null)}
                  aria-label={`Line ${line.rank}, evaluation ${formatScore(line.score)}. Preview on board`}
                >
                  {formatScore(line.score)}
                </button>
                <span className="rv-line__pv">
                  {numbered.map((m, i) => (
                    <button
                      key={i}
                      type="button"
                      className="rv-line__move"
                      onClick={() => onPreview(line.pv, i + 1)}
                      tabIndex={-1}
                    >
                      {m.label && <span className="rv-line__num">{m.label}</span>}
                      {m.san}
                    </button>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
