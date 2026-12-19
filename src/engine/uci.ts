/**
 * Pure helpers for the UCI protocol: parsing engine output and converting
 * side-to-move scores to White's point of view. No I/O, fully unit-testable.
 */
import { Chess } from "chess.js";
import type { Score } from "./types";

/** A parsed `info ... score ... pv ...` line. Score is from the SIDE TO MOVE's POV. */
export interface UciInfo {
  depth: number;
  seldepth?: number;
  /** 1-based MultiPV index (1 if the engine omitted it). */
  multipv: number;
  score: Score;
  /** Set when the score is only a bound (fail-high / fail-low during aspiration search). */
  bound?: "lower" | "upper";
  pv: string[];
  nodes?: number;
  nps?: number;
  timeMs?: number;
}

/** A parsed `bestmove` line. `move` is null when the engine reports `(none)`. */
export interface UciBestMove {
  move: string | null;
  ponder: string | null;
}

const INT_FIELDS = new Set(["depth", "seldepth", "multipv", "nodes", "nps", "time"]);

/**
 * Parse a UCI `info` line that carries a score. Returns null for every other kind of
 * info line (`info string ...`, `currmove`, `hashfull`-only updates, ...) and for malformed input.
 *
 * A line with a score but no `pv` is accepted (pv = []) — Stockfish emits that for
 * terminal positions, e.g. `info depth 0 score mate 0`.
 */
export function parseInfoLine(line: string): UciInfo | null {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== "info") return null;

  let score: Score | undefined;
  let bound: UciInfo["bound"];
  let pv: string[] = [];
  const ints: Record<string, number> = {};

  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === "string") return null; // free-form text until end of line
    if (INT_FIELDS.has(tok)) {
      const n = Number(tokens[i + 1]);
      if (!Number.isFinite(n)) return null;
      ints[tok] = n;
      i++;
    } else if (tok === "score") {
      const kind = tokens[i + 1];
      const value = Number(tokens[i + 2]);
      if ((kind !== "cp" && kind !== "mate") || !Number.isFinite(value)) return null;
      score = { type: kind, value };
      i += 2;
      const next = tokens[i + 1];
      if (next === "lowerbound" || next === "upperbound") {
        bound = next === "lowerbound" ? "lower" : "upper";
        i++;
      }
    } else if (tok === "pv") {
      pv = tokens.slice(i + 1).filter(Boolean);
      break; // pv is always last
    } else if (tok === "currmove" || tok === "currmovenumber" || tok === "refutation" || tok === "currline") {
      return null; // progress updates, not evaluations
    }
  }

  const depth = ints.depth;
  if (depth === undefined || !score) return null;
  const info: UciInfo = { depth, multipv: ints.multipv ?? 1, score, pv };
  if (bound) info.bound = bound;
  if (ints.seldepth !== undefined) info.seldepth = ints.seldepth;
  if (ints.nodes !== undefined) info.nodes = ints.nodes;
  if (ints.nps !== undefined) info.nps = ints.nps;
  if (ints.time !== undefined) info.timeMs = ints.time;
  return info;
}

/** Parse `bestmove e2e4 [ponder e7e5]`. Returns null if the line is not a bestmove line. */
export function parseBestMove(line: string): UciBestMove | null {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== "bestmove") return null;
  const raw = tokens[1];
  const move = !raw || raw === "(none)" || raw === "0000" ? null : raw;
  const pi = tokens.indexOf("ponder");
  const ponder = pi > 0 && tokens[pi + 1] && tokens[pi + 1] !== "(none)" ? tokens[pi + 1] : null;
  return { move, ponder };
}

/** The side to move ("w" | "b") encoded in a FEN. Defaults to white for malformed input. */
export function sideToMove(fen: string): "w" | "b" {
  return fen.trim().split(/\s+/)[1] === "b" ? "b" : "w";
}

/**
 * Convert a score from the side-to-move's POV (what UCI reports) to WHITE's POV.
 *
 * `mate 0` means the side to move is already checkmated. Because a signed zero can't
 * survive JSON, it is mapped to a mate-in-1 for the winner (white POV `+1` if black is
 * mated, `-1` if white is mated) so that every numeric helper (win probability,
 * centipawn conversion, classification) gets the right sign.
 */
export function toWhitePov(score: Score, stm: "w" | "b"): Score {
  if (score.type === "mate" && score.value === 0) {
    return { type: "mate", value: stm === "w" ? -1 : 1 };
  }
  const value = stm === "w" ? score.value : -score.value;
  // Avoid -0 leaking into the UI as "-0.00".
  return { type: score.type, value: value === 0 ? 0 : value };
}

/**
 * Convert a UCI principal variation to SAN starting from `fen`.
 * Stops at the first move that is illegal in the resulting position (never throws).
 */
export function pvToSan(fen: string, pv: readonly string[]): string[] {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const uci of pv) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) break;
    try {
      const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}

/** Build the UCI `go` command for a search. `movetimeMs` and `depth` may be combined. */
export function goCommand(opts: { depth?: number; movetimeMs?: number }): string {
  const parts = ["go"];
  if (opts.depth !== undefined) parts.push("depth", String(Math.max(1, Math.round(opts.depth))));
  if (opts.movetimeMs !== undefined) parts.push("movetime", String(Math.max(1, Math.round(opts.movetimeMs))));
  if (parts.length === 1) parts.push("depth", "14");
  return parts.join(" ");
}
