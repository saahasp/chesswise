/**
 * Contract for the ChessWise Coach — the hint-based tutor that is the heart of the product
 * ("we help players improve through a hint-based AI system", from v1's mission).
 * It runs fully offline: Stockfish analysis + chess.js + hand-written heuristics produce
 * plain-English guidance. No external AI service, no API keys.
 */
import type { AnalysisResult, MoveClassification } from "@/engine/types";
import type { BoardArrow, BoardHighlight } from "@/components/board/types";

/** Progressive hints: each level reveals more. */
export interface Hint {
  level: 1 | 2 | 3 | 4; // 1 = idea, 2 = which piece, 3 = target square, 4 = full move
  text: string;
  highlights?: BoardHighlight[];
  arrows?: BoardArrow[];
}

export interface MoveExplanation {
  san: string;
  classification: MoveClassification;
  /**
   * 1–3 short sentences, e.g. "Blunder. This hangs your knight on f6 — Bxf6 wins a piece."
   * Does NOT repeat `better`; render both.
   */
  summary: string;
  /** Themes detected, e.g. ["fork", "hanging piece", "development"] */
  themes: string[];
  /** Suggested better move explanation if the move was not best. */
  better?: string;
}

/** API exported from src/features/coach/index.ts */
export interface CoachApi {
  /** Build up to 4 progressive hints for the side to move. */
  getHints(fen: string, analysis: AnalysisResult): Hint[];
  /** Explain a move just played, given analysis before and after. */
  explainMove(args: {
    fenBefore: string;
    moveUci: string;
    before: AnalysisResult;
    after: AnalysisResult;
    /** The move is known opening theory (classified as "book"). */
    isBook?: boolean;
  }): MoveExplanation;
  /** One-sentence description of the position for the coach panel (material, threats, phase). */
  describePosition(fen: string, analysis?: AnalysisResult): string;
}
