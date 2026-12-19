/**
 * SVG arrow overlay. Works in a 0..8 coordinate space (one unit per square) so it stays
 * crisp at any board size. Knight moves are drawn as L-shapes; same-square "arrows"
 * become a ring around the square.
 */
import { memo } from "react";
import type { BoardArrow, Color } from "./types";
import { fileOf, isSquare, rankOf, squareToXY } from "./geometry";

const STROKE = 0.17;
const HEAD_LEN = 0.42;
const HEAD_HALF_WIDTH = 0.28;
/** Pull the tip back from the target center so it doesn't cover the piece completely. */
const TIP_INSET = 0.12;

type Pt = { x: number; y: number };

const center = (sq: string, o: Color): Pt => {
  const { x, y } = squareToXY(sq, o);
  return { x: x + 0.5, y: y + 0.5 };
};

const isKnightJump = (from: string, to: string) => {
  const df = Math.abs(fileOf(from) - fileOf(to));
  const dr = Math.abs(rankOf(from) - rankOf(to));
  return (df === 1 && dr === 2) || (df === 2 && dr === 1);
};

/** Build the shaft polyline points and the arrowhead polygon for one arrow. */
function arrowGeometry(arrow: BoardArrow, o: Color) {
  const a = center(arrow.from, o);
  const b = center(arrow.to, o);
  const pts: Pt[] = [a];
  if (isKnightJump(arrow.from, arrow.to)) {
    // Travel the long leg first, then turn: the familiar "L".
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    pts.push(Math.abs(dx) > Math.abs(dy) ? { x: b.x, y: a.y } : { x: a.x, y: b.y });
  }
  const last = pts[pts.length - 1];
  const vx = b.x - last.x;
  const vy = b.y - last.y;
  const len = Math.hypot(vx, vy) || 1;
  const ux = vx / len;
  const uy = vy / len;
  const tip = { x: b.x - ux * TIP_INSET, y: b.y - uy * TIP_INSET };
  const base = { x: tip.x - ux * HEAD_LEN, y: tip.y - uy * HEAD_LEN };
  pts.push(base);
  const nx = -uy * HEAD_HALF_WIDTH;
  const ny = ux * HEAD_HALF_WIDTH;
  const head = [tip, { x: base.x + nx, y: base.y + ny }, { x: base.x - nx, y: base.y - ny }];
  const fmt = (p: Pt) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
  return { shaft: pts.map(fmt).join(" "), head: head.map(fmt).join(" ") };
}

// Butt caps keep the shaft from overlapping the head, so translucent colors stay even.

export interface ArrowsProps {
  arrows: readonly BoardArrow[];
  orientation: Color;
}

/** Overlay that renders all arrows; pointer-transparent. */
export const Arrows = memo(function Arrows({ arrows, orientation }: ArrowsProps) {
  const valid = arrows.filter((a) => isSquare(a.from) && isSquare(a.to));
  if (valid.length === 0) return null;
  return (
    <svg className="cw-board__arrows" viewBox="0 0 8 8" aria-hidden="true" focusable="false">
      {valid.map((arrow, i) => {
        const color = arrow.color ?? "green";
        const key = `${arrow.from}${arrow.to}${color}${i}`;
        if (arrow.from === arrow.to) {
          const c = center(arrow.from, orientation);
          return (
            <circle
              key={key}
              className={`cw-arrow cw-arrow--${color}`}
              data-arrow={`${arrow.from}${arrow.to}`}
              cx={c.x}
              cy={c.y}
              r={0.45}
              fill="none"
              strokeWidth={0.08}
            />
          );
        }
        const { shaft, head } = arrowGeometry(arrow, orientation);
        return (
          <g key={key} className={`cw-arrow cw-arrow--${color}`} data-arrow={`${arrow.from}${arrow.to}`}>
            <polyline
              points={shaft}
              fill="none"
              strokeWidth={STROKE}
              strokeLinecap="butt"
              strokeLinejoin="round"
            />
            <polygon points={head} stroke="none" />
          </g>
        );
      })}
    </svg>
  );
});
