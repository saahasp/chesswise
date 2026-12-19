import "@/components/ui/ui.css";
import { Link, useLocation } from "react-router-dom";
import "./notfound/notfound.css";

const SQ = 40;

/** A corner of the board, with a knight that has hopped clean off it. */
function OffTheBoard() {
  const squares = [];
  for (let r = 0; r < 4; r++) {
    for (let f = 0; f < 4; f++) {
      squares.push(
        <rect key={`${f}${r}`} x={f * SQ} y={60 + r * SQ} width={SQ} height={SQ} className={(f + r) % 2 ? "nf-sq nf-sq--dark" : "nf-sq nf-sq--light"} />,
      );
    }
  }
  return (
    <svg className="nf-art" viewBox="-20 20 230 225" aria-hidden="true" focusable="false">
      {squares}
      {["e", "f", "g", "h"].map((f, i) => (
        <text key={f} x={i * SQ + SQ / 2} y={237} className="nf-coord">
          {f}
        </text>
      ))}
      {[8, 7, 6, 5].map((r, i) => (
        <text key={r} x={-10} y={60 + i * SQ + SQ / 2 + 4} className="nf-coord">
          {r}
        </text>
      ))}
      {/* the jump: g7 to i8, two files right and one up, straight off the edge */}
      <path className="nf-path" d="M 100 120 Q 150 40 180 72" />
      <rect x={160} y={60} width={SQ} height={SQ} rx={4} className="nf-ghost" />
      <rect x={2 * SQ + 4} y={60 + SQ + 4} width={SQ - 8} height={SQ - 8} rx={4} className="nf-from" />
      <g className="nf-knight">
        <text x={180} y={80} className="nf-glyph nf-glyph--fill">
          {"\u265E\uFE0E"}
        </text>
        <text x={180} y={80} className="nf-glyph nf-glyph--line">
          {"\u2658\uFE0E"}
        </text>
      </g>
      <text x={180} y={124} className="nf-label">
        i8
      </text>
    </svg>
  );
}

export default function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <section className="nf" aria-labelledby="nf-title">
      <OffTheBoard />
      <div className="nf-copy">
        <h1 id="nf-title" className="nf-title">
          That square isn't on the board.
        </h1>
        <p className="nf-text">
          There's no page at <code>{pathname}</code>. Like a knight trying for i8, it's one hop past the edge of the board. Let's get you back on a real square.
        </p>
        <div className="nf-ctas">
          <Link to="/" className="cw-btn cw-btn--primary cw-btn--lg">
            Back to the start
          </Link>
          <Link to="/puzzles" className="cw-btn cw-btn--secondary cw-btn--lg">
            Solve a puzzle instead
          </Link>
        </div>
      </div>
    </section>
  );
}
