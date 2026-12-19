/**
 * One-sentence position summaries for the coach panel.
 */
import type { AnalysisResult } from "@/engine/types";
import {
  opposite,
  PIECE_VALUE,
  tryFromFen,
  type Board,
  type Color,
  type PieceSymbol,
  type Position,
} from "./board";
import {
  centerControl,
  developmentStatus,
  findBackRankWeakness,
  findHangingPieces,
  findMateThreat,
  findPromotionThreats,
  gamePhase,
  kingSafety,
  materialBalance,
} from "./detectors";
import { evalWords, topScore } from "./evaluation";
import { capitalize, colorName, countedPiece, joinList, numberWord, pieceName } from "./language";

const ORDER: readonly PieceSymbol[] = ["q", "r", "b", "n", "p"];

/**
 * Material from `pov`'s side, with `subject` as the grammatical subject:
 * "you're up a knight", "White is down the exchange", "material is level".
 */
export function describeMaterial(board: Board, pov: Color, subject = "you're"): string {
  const { counts } = materialBalance(board);
  const mine = counts[pov];
  const theirs = counts[opposite(pov)];
  const diff: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  for (const t of ORDER) diff[t] = mine[t] - theirs[t];
  // A knight for a bishop is an even trade; don't call it out.
  if (diff.n * diff.b < 0) {
    const c = Math.min(Math.abs(diff.n), Math.abs(diff.b));
    diff.n -= Math.sign(diff.n) * c;
    diff.b -= Math.sign(diff.b) * c;
  }
  const net = ORDER.reduce((s, t) => s + diff[t] * PIECE_VALUE[t], 0);
  if (net === 0) return "material is level";
  const sign = Math.sign(net);
  const gains = ORDER.filter((t) => diff[t] * sign > 0);
  const losses = ORDER.filter((t) => diff[t] * sign < 0);
  const dir = net > 0 ? "up" : "down";
  if (gains.length + losses.length > 3) {
    const n = Math.abs(net);
    return `${subject} ${dir} material (about ${n === 1 ? "a pawn" : `${numberWord(n)} pawns`}' worth)`;
  }
  const isExchange =
    gains.length === 1 &&
    gains[0] === "r" &&
    Math.abs(diff.r) === 1 &&
    losses.filter((t) => t !== "p").length === 1 &&
    (losses.includes("n") || losses.includes("b")) &&
    Math.abs(diff.n + diff.b) === 1;
  if (isExchange) {
    const pawns = Math.abs(diff.p);
    return pawns > 0 && losses.includes("p")
      ? `${subject} ${dir} the exchange for ${countedPiece("p", pawns)}`
      : `${subject} ${dir} the exchange`;
  }
  const g = joinList(gains.map((t) => countedPiece(t, Math.abs(diff[t]))));
  const l = joinList(losses.map((t) => countedPiece(t, Math.abs(diff[t]))));
  return losses.length > 0 ? `${subject} ${dir} ${g} for ${l}` : `${subject} ${dir} ${g}`;
}

function gameOverText(pos: Position): string | null {
  const c = pos.chess;
  if (c.isCheckmate()) return `Checkmate — ${colorName(opposite(pos.turn))} wins.`;
  if (c.isStalemate()) return "Stalemate — the game is a draw.";
  if (c.isInsufficientMaterial()) return "Draw — neither side has enough material to checkmate.";
  if (c.isThreefoldRepetition()) return "Draw by threefold repetition.";
  if (c.isDraw()) return "The game is drawn.";
  return null;
}

/** The single most important thing to notice, addressed to the side to move. */
function keyFeature(pos: Position): string | null {
  const me = pos.turn;
  const opp = opposite(me);
  const oppName = colorName(opp);
  if (pos.chess.inCheck()) return "you're in check";
  const mateThreat = findMateThreat(pos);
  if (mateThreat)
    return `watch out: ${oppName} is threatening mate on ${mateThreat.uci.slice(2, 4)}`;
  const mineLoose = findHangingPieces(pos.board, me)[0];
  if (mineLoose) return `your ${pieceName(mineLoose.type)} on ${mineLoose.square} is under attack`;
  const theirsLoose = findHangingPieces(pos.board, opp)[0];
  if (theirsLoose && theirsLoose.loss >= 1)
    return "one of your opponent's pieces is loose — look for a way to win it";
  const myPromo = findPromotionThreats(pos.board, me)[0];
  if (myPromo && myPromo.distance === 1 && myPromo.canPromoteNow) {
    return `your pawn on ${myPromo.square} is ready to promote`;
  }
  const theirPromo = findPromotionThreats(pos.board, opp)[0];
  if (theirPromo && theirPromo.distance <= 2) {
    return `keep an eye on ${oppName}'s pawn on ${theirPromo.square} — it's close to promoting`;
  }
  if (findBackRankWeakness(pos.board, me))
    return "your back rank is weak, so watch for checks on it";
  const phase = gamePhase(pos);
  const ks = kingSafety(pos.board, me);
  if (phase !== "endgame" && ks?.exposed) return "your king looks exposed";
  if (phase === "opening") {
    const dev = developmentStatus(pos, me);
    if (dev.castling === "can-castle" && pos.fullmove >= 7) return "you haven't castled yet";
    if (dev.undeveloped.length >= 2 && pos.fullmove >= 5) {
      return `you still have ${numberWord(dev.undeveloped.length)} minor pieces to develop`;
    }
    const cc = centerControl(pos.board);
    if (Math.abs(cc.w - cc.b) >= 4)
      return `${colorName(cc.w > cc.b ? "w" : "b")} has the upper hand in the center`;
  }
  if (phase === "endgame") {
    const myPassers = findPromotionThreats(pos.board, me).filter((p) => p.passed);
    if (myPassers[0]) return `your passed pawn on ${myPassers[0].square} is a real asset`;
  }
  return null;
}

/**
 * e.g. "Middlegame, White to move: you're up a knight, and White is clearly better —
 * your queen on d4 is under attack." Never throws (returns "" on invalid input).
 */
export function describePosition(fen: string, analysis?: AnalysisResult): string {
  try {
    return describeUnsafe(fen, analysis);
  } catch {
    return "";
  }
}

function describeUnsafe(fen: string, analysis?: AnalysisResult): string {
  const pos = tryFromFen(fen);
  if (!pos) return "";
  const over = gameOverText(pos);
  if (over) return over;
  const phase = capitalize(gamePhase(pos));
  const material = describeMaterial(pos.board, pos.turn);
  const sameFen =
    !analysis ||
    !analysis.fen ||
    analysis.fen.split(" ").slice(0, 2).join(" ") === pos.fen.split(" ").slice(0, 2).join(" ");
  const score = sameFen ? topScore(analysis) : null;
  const evalText = score ? evalWords(score) : null;
  const feature = keyFeature(pos);
  let text = `${phase}, ${colorName(pos.turn)} to move: ${material}`;
  if (evalText) text += `, and ${evalText}`;
  if (feature) text += ` — ${feature}`;
  return `${text}.`;
}
