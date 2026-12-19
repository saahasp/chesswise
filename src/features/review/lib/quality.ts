import type { MoveQuality } from "@/engine/types";

export interface QualityMeta {
  label: string;
  /** Short annotation glyph shown next to the move. */
  glyph: string;
  /** CSS custom property holding the color. */
  color: string;
  /** Is this a move the player should look at again? */
  isError: boolean;
}

/** Display order, best first. */
export const QUALITY_ORDER: readonly MoveQuality[] = [
  "brilliant",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
];

export const QUALITY_META: Record<MoveQuality, QualityMeta> = {
  brilliant: { label: "Brilliant", glyph: "!!", color: "var(--q-brilliant)", isError: false },
  best: { label: "Best", glyph: "★", color: "var(--q-best)", isError: false },
  excellent: { label: "Excellent", glyph: "!", color: "var(--q-excellent)", isError: false },
  good: { label: "Good", glyph: "✓", color: "var(--q-good)", isError: false },
  book: { label: "Book", glyph: "≡", color: "var(--q-book)", isError: false },
  inaccuracy: { label: "Inaccuracy", glyph: "?!", color: "var(--q-inaccuracy)", isError: true },
  mistake: { label: "Mistake", glyph: "?", color: "var(--q-mistake)", isError: true },
  blunder: { label: "Blunder", glyph: "??", color: "var(--q-blunder)", isError: true },
};

/** Qualities worth an inline glyph in the move list (others stay quiet to reduce noise). */
export const LOUD_QUALITIES: ReadonlySet<MoveQuality> = new Set(["brilliant", "inaccuracy", "mistake", "blunder"]);

export function emptyCounts(): Record<MoveQuality, number> {
  return { brilliant: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
}
