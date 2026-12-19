import { useMemo, useState, type PointerEvent } from "react";
import type { MoveQuality } from "@/engine/types";
import { areaPath, graphMarkers, graphPoints, linePath, plyFromX, xForPly } from "../lib/graph";
import { QUALITY_META } from "../lib/quality";

const W = 600;
const H = 120;

export interface EvalGraphProps {
  /** white win % per position (null = not analysed yet) */
  whiteWin: readonly (number | null)[];
  /** quality of moves[k] (reaches ply k + 1) */
  qualities: readonly (MoveQuality | null)[];
  ply: number;
  onSelect: (ply: number) => void;
  /** formatted label per ply for the hover tooltip */
  describe: (ply: number) => string;
}

/** Clickable area chart of the game's evaluation from White's point of view. */
export function EvalGraph({ whiteWin, qualities, ply, onSelect, describe }: EvalGraphProps) {
  const plies = whiteWin.length - 1;
  const [hover, setHover] = useState<number | null>(null);
  const points = useMemo(() => graphPoints(whiteWin, W, H), [whiteWin]);
  const markers = useMemo(() => graphMarkers(points, qualities), [points, qualities]);
  const area = areaPath(points, H);
  const line = linePath(points);

  const plyAt = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return plyFromX(((e.clientX - rect.left) / rect.width) * W, plies, W);
  };

  if (plies < 1) {
    return (
      <div className="rv-graph rv-graph--empty">
        <p>The evaluation graph appears once the game has moves.</p>
      </div>
    );
  }

  const cursorX = xForPly(ply, plies, W);
  const hoverX = hover == null ? null : xForPly(hover, plies, W);

  return (
    <figure className="rv-graph">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="rv-graph__svg"
        role="slider"
        tabIndex={0}
        aria-label="Evaluation graph — click to jump to a move"
        aria-valuemin={0}
        aria-valuemax={plies}
        aria-valuenow={ply}
        aria-valuetext={describe(ply)}
        onPointerMove={(e) => setHover(plyAt(e))}
        onPointerLeave={() => setHover(null)}
        onPointerDown={(e) => onSelect(plyAt(e))}
      >
        <rect className="rv-graph__bg" x="0" y="0" width={W} height={H} />
        <path className="rv-graph__area" d={area} />
        <line className="rv-graph__mid" x1="0" x2={W} y1={H / 2} y2={H / 2} vectorEffect="non-scaling-stroke" />
        <path className="rv-graph__line" d={line} vectorEffect="non-scaling-stroke" />
        {hoverX != null && (
          <line className="rv-graph__hover" x1={hoverX} x2={hoverX} y1="0" y2={H} vectorEffect="non-scaling-stroke" />
        )}
        <line className="rv-graph__cursor" x1={cursorX} x2={cursorX} y1="0" y2={H} vectorEffect="non-scaling-stroke" />
      </svg>
      {/* Markers live in HTML so they stay round while the SVG stretches. */}
      <div className="rv-graph__markers" aria-hidden="true">
        {markers.map((m) => (
          <span
            key={m.ply}
            className="rv-graph__marker"
            style={{ left: `${(m.x / W) * 100}%`, top: `${(m.y / H) * 100}%`, background: QUALITY_META[m.quality].color }}
            title={`${describe(m.ply)} — ${QUALITY_META[m.quality].label}`}
          />
        ))}
      </div>
      {hover != null && (
        <div className="rv-graph__tip" style={{ left: `${(xForPly(hover, plies, W) / W) * 100}%` }} aria-hidden="true">
          {describe(hover)}
        </div>
      )}
    </figure>
  );
}
