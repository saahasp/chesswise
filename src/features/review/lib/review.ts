/**
 * Turns a timeline + engine results into a full game review: per-move classification,
 * per-side accuracy and quality counts, and the key moments of the game. Pure — the engine
 * helpers are injectable so this can be unit-tested without Stockfish.
 */
import type { Color } from "@/components/board/types";
import {
  classifyMove as engineClassify,
  gameAccuracy,
  moveAccuracy,
  winProbability as engineWinProbability,
  type AnalysisResult,
  type MoveClassification,
  type MoveQuality,
  type Score,
} from "@/engine";
import { emptyCounts } from "./quality";
import { START_FEN, terminalScore, terminalState, type TerminalState, type Timeline, type TimelineMove } from "./timeline";

export type AnalysisLookup = (fen: string) => AnalysisResult | undefined;

export interface PositionEval {
  /** white POV */
  score: Score;
  /** white win %, 0..100 */
  whiteWin: number;
  terminal: TerminalState;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  /** white-POV score of the engine's second line, when MultiPV >= 2 */
  secondBest?: Score;
  depth: number;
}

export interface MoveReview {
  move: TimelineMove;
  book: boolean;
  classification: MoveClassification | null;
  quality: MoveQuality | null;
  /** 0..100, null until both positions are analysed */
  accuracy: number | null;
  whiteWinBefore: number | null;
  whiteWinAfter: number | null;
}

export interface SideSummary {
  color: Color;
  moves: number;
  accuracy: number | null;
  /** average centipawn loss (per-move loss capped at 1000) */
  acpl: number | null;
  counts: Record<MoveQuality, number>;
}

export interface KeyMoment {
  moveIndex: number;
  /** cursor ply showing the position after the move */
  ply: number;
  color: Color;
  san: string;
  moveNumber: number;
  quality: MoveQuality | null;
  /** white-POV win % before and after the move */
  whiteWinBefore: number;
  whiteWinAfter: number;
  /** how much the mover's winning chances changed (negative = got worse), percentage points */
  moverDelta: number;
}

export interface GameReview {
  evals: (PositionEval | null)[];
  moves: MoveReview[];
  sides: Record<Color, SideSummary>;
  keyMoments: KeyMoment[];
  /** how many positions have an evaluation */
  analyzed: number;
  complete: boolean;
  /** number of consecutive book half-moves from the start */
  bookPlies: number;
}

export interface ReviewDeps {
  classify?: typeof engineClassify;
  winProbability?: (s: Score) => number;
  isBookMove?: (sanBefore: string[], san: string) => boolean;
}

/** Builds an evaluation for a position, handling game-over positions locally. */
export function evaluatePosition(
  fen: string,
  result: AnalysisResult | undefined,
  winProbability: (s: Score) => number = engineWinProbability,
): PositionEval | null {
  const terminal = terminalState(fen);
  if (terminal) {
    const score = terminalScore(terminal);
    return {
      score,
      whiteWin: terminal.kind === "checkmate" ? (terminal.winner === "w" ? 100 : 0) : 50,
      terminal,
      bestMoveUci: null,
      bestMoveSan: null,
      depth: 0,
    };
  }
  const line = result?.lines[0];
  if (!result || !line) return null;
  return {
    score: line.score,
    whiteWin: clampPct(winProbability(line.score) * 100),
    terminal: null,
    bestMoveUci: result.bestMove ?? line.pv[0] ?? null,
    bestMoveSan: line.pvSan[0] ?? null,
    secondBest: result.lines[1]?.score,
    depth: result.depth,
  };
}

/** Ensures an AnalysisResult has at least one line (terminal positions get a synthetic one). */
export function completeResult(fen: string, result: AnalysisResult | undefined): AnalysisResult | null {
  const terminal = terminalState(fen);
  if (terminal) {
    return {
      fen,
      depth: 0,
      bestMove: null,
      lines: [{ rank: 1, depth: 0, score: terminalScore(terminal), pv: [], pvSan: [] }],
    };
  }
  return result && result.lines.length > 0 ? result : null;
}

const clampPct = (x: number) => Math.min(100, Math.max(0, x));

function emptySide(color: Color): SideSummary {
  return { color, moves: 0, accuracy: null, acpl: null, counts: emptyCounts() };
}

export function reviewGame(timeline: Timeline, lookup: AnalysisLookup, deps: ReviewDeps = {}): GameReview {
  const classify = deps.classify ?? engineClassify;
  const winProbability = deps.winProbability ?? engineWinProbability;
  const isBook = deps.isBookMove;

  const evals = timeline.fens.map((fen) => evaluatePosition(fen, lookup(fen), winProbability));
  const bookAllowed = !!isBook && timeline.startFen === START_FEN;
  let inBook = bookAllowed;
  let bookPlies = 0;
  const sansSoFar: string[] = [];

  const moves: MoveReview[] = timeline.moves.map((move, k) => {
    let book = false;
    if (inBook) {
      try {
        book = isBook!(sansSoFar.slice(), move.san);
      } catch {
        book = false;
      }
      if (book) bookPlies++;
      else inBook = false;
    }
    sansSoFar.push(move.san);

    const before = evals[k];
    const after = evals[k + 1];
    if (!before || !after) {
      return {
        move,
        book,
        classification: null,
        quality: book ? "book" : null,
        accuracy: null,
        whiteWinBefore: before?.whiteWin ?? null,
        whiteWinAfter: after?.whiteWin ?? null,
      };
    }
    let classification: MoveClassification | null;
    try {
      classification = classify({
        before: { score: before.score, bestMoveUci: before.bestMoveUci, bestMoveSan: before.bestMoveSan },
        after: after.score,
        mover: move.color,
        playedUci: move.uci,
        isBook: book,
        secondBest: before.secondBest,
      });
    } catch {
      classification = null;
    }
    return {
      move,
      book,
      classification,
      quality: classification?.quality ?? (book ? "book" : null),
      accuracy: null,
      whiteWinBefore: before.whiteWin,
      whiteWinAfter: after.whiteWin,
    };
  });

  // Accuracy needs a contiguous series, so only the analysed prefix counts.
  const firstGap = evals.findIndex((e) => e === null);
  const analysedMoves = firstGap === -1 ? moves.length : Math.max(0, firstGap - 1);
  const perSide: Record<Color, { winBefore: number; winAfter: number }[]> = { w: [], b: [] };
  for (const m of moves.slice(0, analysedMoves)) {
    const pov = (x: number) => (m.move.color === "w" ? x : 100 - x) / 100;
    const winBefore = pov(m.whiteWinBefore!);
    const winAfter = pov(m.whiteWinAfter!);
    m.accuracy = moveAccuracy(winBefore, winAfter);
    perSide[m.move.color].push({ winBefore, winAfter });
  }

  const sides: Record<Color, SideSummary> = { w: emptySide("w"), b: emptySide("b") };
  const loss: Record<Color, number[]> = { w: [], b: [] };
  for (const m of moves) {
    const side = sides[m.move.color];
    side.moves++;
    if (m.quality) side.counts[m.quality]++;
    if (m.classification) loss[m.move.color].push(Math.min(1000, Math.max(0, m.classification.cpLoss)));
  }
  sides.w.accuracy = gameAccuracy(perSide.w);
  sides.b.accuracy = gameAccuracy(perSide.b);
  for (const c of ["w", "b"] as const) {
    sides[c].acpl = loss[c].length ? loss[c].reduce((a, b) => a + b, 0) / loss[c].length : null;
  }

  const analyzed = evals.filter(Boolean).length;
  return {
    evals,
    moves,
    sides,
    keyMoments: detectKeyMoments(moves),
    analyzed,
    complete: analyzed === evals.length,
    bookPlies,
  };
}

/**
 * The biggest swings of the game: moves that changed the mover's winning chances the most
 * (blunders, missed wins) plus brilliancies. Returned in game order.
 */
export function detectKeyMoments(
  moves: readonly MoveReview[],
  { max = 5, threshold = 12 }: { max?: number; threshold?: number } = {},
): KeyMoment[] {
  const candidates: KeyMoment[] = [];
  for (const m of moves) {
    if (m.whiteWinBefore == null || m.whiteWinAfter == null) continue;
    const delta = m.whiteWinAfter - m.whiteWinBefore;
    const moverDelta = m.move.color === "w" ? delta : -delta;
    if (-moverDelta >= threshold || m.quality === "brilliant") {
      candidates.push({
        moveIndex: m.move.index,
        ply: m.move.index + 1,
        color: m.move.color,
        san: m.move.san,
        moveNumber: m.move.moveNumber,
        quality: m.quality,
        whiteWinBefore: m.whiteWinBefore,
        whiteWinAfter: m.whiteWinAfter,
        moverDelta,
      });
    }
  }
  const weight = (k: KeyMoment) => Math.abs(k.moverDelta) + (k.quality === "brilliant" ? 100 : 0);
  return candidates
    .sort((a, b) => weight(b) - weight(a))
    .slice(0, max)
    .sort((a, b) => a.moveIndex - b.moveIndex);
}
