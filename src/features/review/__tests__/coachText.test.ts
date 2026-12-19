import { describe, expect, it } from "vitest";
import { moveCoachText, moveHeading } from "../lib/coachText";
import type { MoveReview } from "../lib/review";
import { buildTimeline, START_FEN } from "../lib/timeline";

const t = buildTimeline(START_FEN, ["e4", "e5", "Qh5"]);
const mk = (k: number, quality: MoveReview["quality"], bestMoveSan: string | null = "Nf3"): MoveReview => ({
  move: t.moves[k],
  book: quality === "book",
  quality,
  accuracy: null,
  whiteWinBefore: 50,
  whiteWinAfter: 40,
  classification: quality
    ? { quality, cpLoss: 80, winBefore: 0.5, winAfter: 0.4, bestMoveUci: "g1f3", bestMoveSan }
    : null,
});

describe("coach text", () => {
  it("builds headings with move numbers", () => {
    expect(moveHeading(mk(0, "best"))).toBe("1. e4 is the best move");
    expect(moveHeading(mk(1, "inaccuracy"))).toBe("1… e5 is an inaccuracy");
    expect(moveHeading(mk(2, "blunder"))).toBe("2. Qh5 is a blunder");
  });

  it("prefers the coach explanation and falls back gracefully", () => {
    const m = mk(2, "mistake");
    const fallback = moveCoachText(m, null);
    expect(fallback.body).toMatch(/advantage/);
    expect(fallback.better).toBe("Better was Nf3.");
    const coached = moveCoachText(m, {
      san: "Qh5",
      classification: m.classification!,
      summary: "Mistake. The queen comes out too early.",
      themes: ["development"],
      better: "Nf3 develops with tempo.",
    });
    expect(coached).toMatchObject({ body: "Mistake. The queen comes out too early.", better: "Nf3 develops with tempo.", themes: ["development"] });
  });

  it("names the opening for book moves and waits for analysis otherwise", () => {
    expect(moveCoachText(mk(0, "book"), null, "King's Pawn Game").body).toContain("King's Pawn Game");
    expect(moveCoachText(mk(0, null), null).body).toMatch(/still looking/);
    expect(moveCoachText(mk(0, "best"), null).better).toBeUndefined();
  });
});
