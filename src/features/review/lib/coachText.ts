/**
 * Plain-English text for the coach panel. Prefers the Coach module's explanation and falls
 * back to wording derived from the classification, so the panel is never empty.
 */
import type { MoveQuality } from "@/engine/types";
import type { MoveExplanation } from "@/features/coach/types";
import type { MoveReview } from "./review";
import { QUALITY_META } from "./quality";
import { moveLabel } from "./timeline";

export const FALLBACK_TEXT: Record<MoveQuality, string> = {
  brilliant: "The only move that holds everything together — superbly found.",
  best: "The engine agrees: this is the top move in the position.",
  excellent: "Nearly as strong as the engine's first choice.",
  good: "A solid, reasonable move, though something a little stronger was available.",
  book: "A well-known opening move — straight out of theory.",
  inaccuracy: "Not a disaster, but it lets some of the advantage slip.",
  mistake: "This gives away a good part of the advantage.",
  blunder: "A serious error that swings the game.",
};

export function moveHeading(m: MoveReview): string {
  const name = `${moveLabel(m.move.moveNumber, m.move.color)} ${m.move.san}`;
  switch (m.quality) {
    case null:
      return name;
    case "book":
      return `${name} is a book move`;
    case "best":
      return `${name} is the best move`;
    case "brilliant":
      return `${name} is brilliant`;
    case "excellent":
      return `${name} is excellent`;
    case "good":
      return `${name} is a good move`;
    case "inaccuracy":
      return `${name} is an inaccuracy`;
    default:
      return `${name} is a ${QUALITY_META[m.quality].label.toLowerCase()}`;
  }
}

export interface MoveCoachText {
  heading: string;
  body: string;
  better?: string;
  themes: string[];
}

export function moveCoachText(m: MoveReview, explanation: MoveExplanation | null, openingName?: string | null): MoveCoachText {
  const heading = moveHeading(m);
  if (m.quality === "book") {
    return {
      heading,
      body: openingName ? `Opening theory — this is the ${openingName}.` : FALLBACK_TEXT.book,
      themes: [],
    };
  }
  if (!m.quality || !m.classification) {
    return { heading, body: "The engine is still looking at this move…", themes: [] };
  }
  const isError = QUALITY_META[m.quality].isError;
  const bestSan = m.classification.bestMoveSan;
  const fallbackBetter =
    bestSan && m.quality !== "best" && m.quality !== "brilliant" && bestSan !== m.move.san
      ? `${isError ? "Better was" : "The engine preferred"} ${bestSan}.`
      : undefined;
  return {
    heading,
    body: explanation?.summary?.trim() || FALLBACK_TEXT[m.quality],
    better: explanation?.better?.trim() || fallbackBetter,
    themes: explanation?.themes ?? [],
  };
}
