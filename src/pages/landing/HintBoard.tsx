import { useEffect, useRef, useState } from "react";
import { HINT_STEPS } from "./hintSteps";

/**
 * A decorative, self-contained demo board for the landing hero. It walks through the coach's
 * four-level hint ladder on a real position (a knight fork, Nc7+). Not the game board —
 * just SVG, no engine.
 */

const SQ = 60;
const FILES = "abcdefgh";

type Piece = { sq: string; t: "k" | "q" | "r" | "b" | "n" | "p"; c: "w" | "b"; id?: string };

const PIECES: Piece[] = [
  { sq: "a8", t: "r", c: "b" },
  { sq: "c8", t: "b", c: "b" },
  { sq: "e8", t: "k", c: "b" },
  { sq: "f8", t: "b", c: "b" },
  { sq: "h8", t: "r", c: "b" },
  ...["a7", "b7", "d7", "e7", "f7", "g7", "h7"].map((sq) => ({ sq, t: "p" as const, c: "b" as const })),
  { sq: "d5", t: "n", c: "w", id: "hero" },
  { sq: "c4", t: "b", c: "w" },
  ...["a2", "b2", "c2", "f2", "g2", "h2"].map((sq) => ({ sq, t: "p" as const, c: "w" as const })),
  { sq: "d1", t: "r", c: "w" },
  { sq: "f1", t: "r", c: "w" },
  { sq: "g1", t: "k", c: "w" },
];

// Solid glyphs are used for silhouettes; outline glyphs are laid on top for white pieces.
const SOLID = { k: "\u265A", q: "\u265B", r: "\u265C", b: "\u265D", n: "\u265E", p: "\u265F" };
const OUTLINE = { k: "\u2654", q: "\u2655", r: "\u2656", b: "\u2657", n: "\u2658", p: "\u2659" };
const TEXT = "\uFE0E"; // force text (not emoji) presentation

function xy(sq: string) {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]);
  return { x: f * SQ, y: (8 - r) * SQ };
}
const center = (sq: string) => {
  const { x, y } = xy(sq);
  return { cx: x + SQ / 2, cy: y + SQ / 2 };
};

function Glyph({ p }: { p: Piece }) {
  const common = { x: SQ / 2, y: SQ / 2 + 3, className: "hb-glyph" } as const;
  return p.c === "w" ? (
    <>
      <text {...common} className="hb-glyph hb-glyph--wfill">
        {SOLID[p.t] + TEXT}
      </text>
      <text {...common} className="hb-glyph hb-glyph--wline">
        {OUTLINE[p.t] + TEXT}
      </text>
    </>
  ) : (
    <text {...common} className="hb-glyph hb-glyph--b">
      {SOLID[p.t] + TEXT}
    </text>
  );
}

function Arrow({ from, to, className }: { from: string; to: string; className: string }) {
  const a = center(from);
  const b = center(to);
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const end = { x: b.cx - ux * 14, y: b.cy - uy * 14 };
  return (
    <g className={className}>
      <line x1={a.cx + ux * 12} y1={a.cy + uy * 12} x2={end.x} y2={end.y} />
      <polygon
        points={`${b.cx - ux * 2},${b.cy - uy * 2} ${end.x - uy * 11 - ux * 4},${end.y + ux * 11 - uy * 4} ${end.x + uy * 11 - ux * 4},${end.y - ux * 11 - uy * 4}`}
      />
    </g>
  );
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function HintBoard() {
  const [level, setLevel] = useState(0);
  const auto = useRef(true);

  // One orchestrated sequence on load: climb the ladder, then stop on the answer.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timers = [1400, 3600, 5800, 8000].map((ms, i) =>
      window.setTimeout(() => {
        if (auto.current) setLevel(i + 1);
      }, ms),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const choose = (l: number) => {
    auto.current = false;
    setLevel(l);
  };

  const knightAt = level >= 4 ? "c7" : "d5";
  const from = xy("d5");
  const to = xy(knightAt);
  const step = HINT_STEPS[level];

  return (
    <figure className="hb" aria-labelledby="hb-caption">
      <div className="hb-frame">
        <svg className="hb-board" viewBox={`-18 0 ${SQ * 8 + 18} ${SQ * 8 + 18}`} role="img" aria-label={`Demo position, white to move. ${step.text}`}>
          {Array.from({ length: 64 }, (_, i) => {
            const f = i % 8;
            const r = Math.floor(i / 8);
            return (
              <rect key={i} x={f * SQ} y={r * SQ} width={SQ} height={SQ} className={(f + r) % 2 ? "hb-sq hb-sq--dark" : "hb-sq hb-sq--light"} />
            );
          })}
          {FILES.split("").map((f, i) => (
            <text key={f} x={i * SQ + SQ / 2} y={SQ * 8 + 13} className="hb-coord">
              {f}
            </text>
          ))}
          {[8, 7, 6, 5, 4, 3, 2, 1].map((r, i) => (
            <text key={r} x={-9} y={i * SQ + SQ / 2 + 4} className="hb-coord">
              {r}
            </text>
          ))}

          {/* level 1: the idea — the two targets glow */}
          <g className="hb-layer" data-on={level >= 1 || undefined}>
            {["e8", "a8"].map((sq) => {
              const c = center(sq);
              return <circle key={sq} cx={c.cx} cy={c.cy} r={SQ * 0.46} className="hb-target" />;
            })}
          </g>
          {/* level 2: the piece */}
          <g className="hb-layer" data-on={level >= 2 || undefined}>
            <rect x={from.x} y={from.y} width={SQ} height={SQ} className="hb-hl" />
          </g>
          {/* level 3: the square */}
          <g className="hb-layer" data-on={level >= 3 || undefined}>
            <rect x={xy("c7").x + 3} y={xy("c7").y + 3} width={SQ - 6} height={SQ - 6} rx={6} className="hb-square" />
          </g>

          {/* level 4: the move, and what it attacks */}
          <g className="hb-layer" data-on={level >= 4 || undefined}>
            <Arrow from="d5" to="c7" className="hb-arrow hb-arrow--move" />
            <Arrow from="c7" to="e8" className="hb-arrow hb-arrow--attack" />
            <Arrow from="c7" to="a8" className="hb-arrow hb-arrow--attack" />
          </g>
          {PIECES.map((p) =>
            p.id === "hero" ? null : (
              <g key={p.sq} transform={`translate(${xy(p.sq).x} ${xy(p.sq).y})`}>
                <Glyph p={p} />
              </g>
            ),
          )}
          <g className="hb-knight" style={{ transform: `translate(${to.x}px, ${to.y}px)` }}>
            <Glyph p={PIECES.find((p) => p.id === "hero")!} />
          </g>

        </svg>
      </div>

      <figcaption id="hb-caption" className="hb-caption">
        <ol className="hb-ladder" aria-label="Hint level">
          {HINT_STEPS.slice(1).map((s, i) => (
            <li key={s.label}>
              <button type="button" className="hb-rung" aria-pressed={level === i + 1} data-reached={level >= i + 1 || undefined} onClick={() => choose(i + 1)}>
                <span className="hb-rung__n">{i + 1}</span>
                <span className="hb-rung__label">{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="hb-text" aria-live="polite">
          {step.text}
        </p>
        {level > 0 && (
          <button type="button" className="hb-reset" onClick={() => choose(0)}>
            Start over
          </button>
        )}
      </figcaption>
    </figure>
  );
}
