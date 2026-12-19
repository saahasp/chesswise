/**
 * ChessWise Coach — an offline, hint-based chess tutor.
 *
 *   coach.getHints(fen, analysis)          four progressive hints for the best move
 *   coach.explainMove({ ... })             what a move did, and what was better
 *   coach.describePosition(fen, analysis)  one-sentence summary for the coach panel
 *
 * Lower-level detectors and language helpers are exported too, for features (puzzles,
 * review) that want to label tactics themselves.
 */
import type { CoachApi } from "./types";
import { buildHints } from "./hints";
import { explainMove } from "./explain";
import { describePosition } from "./describe";

export * from "./types";

export const coach: CoachApi = {
  getHints: buildHints,
  explainMove,
  describePosition,
};

export { buildHints, type HintTheme } from "./hints";
export { explainMove, buildExplanation, classifyPlayedMove } from "./explain";
export { describePosition, describeMaterial } from "./describe";
export {
  analyzeMove,
  analyzeMoveFen,
  THEME_LABELS,
  THEME_PRIORITY,
  type AnalyzeMoveOptions,
  type MoveInsight,
  type Theme,
  type ThemeId,
} from "./insight";
export * from "./detectors";
export { evalWords, evalWordsFor, mateFor, povCp } from "./evaluation";
export { colorName, describePiece, formatLine, joinList, pieceName, sanFor } from "./language";
export { fromFen, tryFromFen, uciToSan, type Position } from "./board";
