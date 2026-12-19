/**
 * Geometry for the evaluation graph: white-POV win% over the course of the game, drawn as an
 * area chart where the light area is White's share. All functions are pure.
 */
import type { MoveQuality } from "@/engine/types";

export interface GraphPoint {
  ply: number;
  x: number;
  y: number;
  win: number;
}

export interface GraphMarker extends GraphPoint {
  quality: MoveQuality;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r = (v: number) => Math.round(v * 100) / 100;

/** x coordinate of a ply (0..plies) across `width`. */
export function xForPly(ply: number, plies: number, width: number): number {
  if (plies <= 0) return 0;
  return (clamp(ply, 0, plies) / plies) * width;
}

/** y coordinate for a white win% (100 = top). */
export function yForWin(win: number, height: number): number {
  return (1 - clamp(win, 0, 100) / 100) * height;
}

/** Nearest ply for an x coordinate — used to make the graph clickable. */
export function plyFromX(x: number, plies: number, width: number): number {
  if (plies <= 0 || width <= 0) return 0;
  return Math.round((clamp(x, 0, width) / width) * plies);
}

/**
 * Points for every analysed position. Unanalysed positions are skipped, so the line simply
 * ends where analysis has reached so far.
 */
export function graphPoints(whiteWin: readonly (number | null)[], width: number, height: number): GraphPoint[] {
  const plies = whiteWin.length - 1;
  const out: GraphPoint[] = [];
  whiteWin.forEach((win, ply) => {
    if (win == null) return;
    out.push({ ply, x: r(xForPly(ply, plies, width)), y: r(yForWin(win, height)), win });
  });
  return out;
}

/** Stroke path through the points. */
export function linePath(points: readonly GraphPoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
}

/** Closed area between the line and the bottom edge (White's share). */
export function areaPath(points: readonly GraphPoint[], height: number): string {
  if (points.length === 0) return "";
  const first = points[0];
  const last = points[points.length - 1];
  return `M${first.x},${height} ${points.map((p) => `L${p.x},${p.y}`).join(" ")} L${last.x},${height} Z`;
}

/** Markers for notable moves; `qualities[k]` is the quality of the move that reached ply k + 1. */
export function graphMarkers(
  points: readonly GraphPoint[],
  qualities: readonly (MoveQuality | null)[],
  show: ReadonlySet<MoveQuality> = new Set(["blunder", "mistake", "brilliant"]),
): GraphMarker[] {
  const byPly = new Map(points.map((p) => [p.ply, p]));
  const out: GraphMarker[] = [];
  qualities.forEach((q, k) => {
    const p = byPly.get(k + 1);
    if (q && p && show.has(q)) out.push({ ...p, quality: q });
  });
  return out;
}
