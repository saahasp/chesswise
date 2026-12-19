import type { Color, PieceSymbol } from "@/components/board/types";

export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const START_COUNTS: Record<Exclude<PieceSymbol, "k">, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const ORDER: Exclude<PieceSymbol, "k">[] = ["q", "r", "b", "n", "p"];

export interface MaterialSummary {
  /** Pieces each side has captured (i.e. the opponent's missing pieces), most valuable first. */
  captured: Record<Color, PieceSymbol[]>;
  /** Material balance from White's POV in pawns (e.g. +2 = White is two pawns up). */
  diff: number;
}

/**
 * Derive captured pieces and material balance from a FEN. Promotions are handled
 * gracefully: a promoted queen counts as material, and "missing" counts never go negative.
 */
export function materialFromFen(fen: string): MaterialSummary {
  const counts: Record<Color, Record<PieceSymbol, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };
  for (const ch of fen.split(" ")[0]) {
    const p = ch.toLowerCase() as PieceSymbol;
    if (!(p in PIECE_VALUES)) continue;
    counts[ch === p ? "b" : "w"][p]++;
  }
  const score = (c: Color) =>
    (Object.keys(counts[c]) as PieceSymbol[]).reduce((s, p) => s + counts[c][p] * PIECE_VALUES[p], 0);

  const missing = (c: Color): PieceSymbol[] => {
    const out: PieceSymbol[] = [];
    // Promoted pieces beyond the starting count imply pawns were spent on them.
    let extraPawnsUsed = 0;
    for (const p of ORDER) if (p !== "p") extraPawnsUsed += Math.max(0, counts[c][p] - START_COUNTS[p]);
    for (const p of ORDER) {
      const start = START_COUNTS[p];
      const gone = p === "p" ? start - counts[c][p] - extraPawnsUsed : start - counts[c][p];
      for (let i = 0; i < Math.max(0, gone); i++) out.push(p);
    }
    return out;
  };

  return {
    captured: { w: missing("b"), b: missing("w") },
    diff: score("w") - score("b"),
  };
}
