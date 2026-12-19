import { Chess } from "chess.js";
import type { BoardMove, Color } from "@/components/board/types";

export interface AppliedMove {
  fen: string;
  from: string;
  to: string;
  san: string;
  uci: string;
  checkmate: boolean;
  check: boolean;
}

export function parseUci(uci: string): BoardMove {
  const promotion = uci.length > 4 ? (uci[4] as BoardMove["promotion"]) : undefined;
  return promotion ? { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion } : { from: uci.slice(0, 2), to: uci.slice(2, 4) };
}

export function toUci(m: BoardMove): string {
  return `${m.from}${m.to}${m.promotion ?? ""}`;
}

/** Apply a UCI move to a FEN. Returns null if the move is illegal. */
export function applyUci(fen: string, uci: string): AppliedMove | null {
  try {
    const c = new Chess(fen);
    const m = c.move(parseUci(uci));
    return {
      fen: c.fen(),
      from: m.from,
      to: m.to,
      san: m.san,
      uci: m.from + m.to + (m.promotion ?? ""),
      checkmate: c.isCheckmate(),
      check: c.inCheck(),
    };
  } catch {
    return null;
  }
}

export function sideToMove(fen: string): Color {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

export function opposite(c: Color): Color {
  return c === "w" ? "b" : "w";
}
