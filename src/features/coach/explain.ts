/**
 * Move explanations: classification + detectors on the position after the move and
 * after the engine's best reply, turned into a couple of concrete sentences.
 */
import { classifyMove } from "@/engine";
import type { AnalysisResult, MoveClassification, MoveQuality, Score } from "@/engine/types";
import {
  attacksFrom,
  fromFen,
  opposite,
  playUci,
  toIndex,
  tryFromFen,
  uciToSan,
  type Color,
  type Position,
} from "./board";
import { bestMoveOf, fallbackClassify, mateFor, povCp, topScore } from "./evaluation";
import { analyzeMove, type MoveInsight, type Theme, type ThemeId } from "./insight";
import { colorName, fill, pick, sanFor, sentence } from "./language";
import type { MoveExplanation } from "./types";

export interface ExplainArgs {
  fenBefore: string;
  moveUci: string;
  before: AnalysisResult;
  after: AnalysisResult;
  isBook?: boolean;
}

/** Themes that concretely change the material or king situation. */
const TACTICAL: ReadonlySet<ThemeId> = new Set<ThemeId>([
  "checkmate",
  "forced-mate",
  "promotion",
  "fork",
  "discovered-check",
  "discovered-attack",
  "skewer",
  "pin",
  "wins-material",
  "combination",
  "sacrifice",
  "stops-mate",
  "saves-piece",
]);

/** Themes worth naming when describing how the opponent punishes a move. */
const PUNISHING: ReadonlySet<ThemeId> = new Set<ThemeId>([
  ...TACTICAL,
  "exposes-king",
  "mate-threat",
  "threat",
  "check",
]);

const GOOD: ReadonlySet<MoveQuality> = new Set(["brilliant", "best", "excellent", "good", "book"]);

const PRAISE: Record<"brilliant" | "best" | "excellent" | "good" | "book", readonly string[]> = {
  brilliant: ["Brilliant! {san} {why}.", "Brilliant move — {san} {why}."],
  best: [
    "Best move! It {why}.",
    "That's the engine's top choice — it {why}.",
    "Spot on. This {why}.",
  ],
  excellent: ["Excellent — this {why}.", "Very nice: it {why}.", "Great move. It {why}."],
  good: ["Nice — this {why}.", "Good move — it {why}.", "Well played: this {why}."],
  book: ["Book move — it {why}.", "A well-known opening move that {why}."],
};

const PRAISE_PLAIN: Record<keyof typeof PRAISE, readonly string[]> = {
  brilliant: ["Brilliant! {san} is a move most players would never find."],
  best: ["Best move! {reason}", "That's exactly what the engine wanted. {reason}"],
  excellent: ["Excellent. {reason}", "Very nice. {reason}"],
  good: ["Good move. {reason}", "Solid. {reason}"],
  book: [
    "Book move — this is standard opening theory.",
    "Book move. Strong players play this all the time.",
  ],
};

const LABEL: Record<"inaccuracy" | "mistake" | "blunder", readonly string[]> = {
  inaccuracy: ["Inaccuracy.", "A small slip."],
  mistake: ["Mistake.", "That's a mistake."],
  blunder: ["Blunder!", "Ouch — that's a blunder."],
};

type Standing = "winning" | "better" | "balanced" | "worse" | "losing";

function standing(cp: number): Standing {
  if (cp >= 250) return "winning";
  if (cp >= 100) return "better";
  if (cp > -100) return "balanced";
  if (cp > -250) return "worse";
  return "losing";
}

const STANDING_ADJ: Record<Standing, string> = {
  winning: "a winning",
  better: "a better",
  balanced: "a balanced",
  worse: "a worse",
  losing: "a losing",
};

/** Up to two positive theme phrases, in the requested grammatical form. */
function phrases(themes: readonly Theme[], form: "verb" | "gerund", max = 2): string | null {
  const picked: Theme[] = [];
  for (const t of themes) {
    if (!t.positive) continue;
    if (picked.some((p) => p.label === t.label)) continue;
    if (t.id === "check" && picked.length > 0) continue;
    picked.push(t);
    if (picked.length === max) break;
  }
  if (picked.length === 0) return null;
  return picked.map((t) => t[form]).join(" and ");
}

function steadyReason(score: Score | null, mover: Color): string {
  if (!score) return "It keeps your position healthy.";
  const mate = mateFor(score, mover);
  if (mate !== null)
    return mate > 0 ? "You're closing in on checkmate." : "It's the most stubborn defence.";
  const s = standing(povCp(score, mover));
  if (s === "winning") return "You stay firmly in control.";
  if (s === "better") return "It keeps your edge.";
  if (s === "balanced") return "It keeps the balance.";
  return "It's the most resilient try.";
}

function keepWords(score: Score | null, mover: Color): string {
  if (!score) return "keeping your position together";
  const s = standing(povCp(score, mover));
  if (s === "winning" || s === "better") return "keeping your advantage";
  if (s === "balanced") return "keeping the balance";
  return "putting up more resistance";
}

/** Engine-classify the move, falling back to a local classifier if the engine module fails. */
export function classifyPlayedMove(args: ExplainArgs): MoveClassification {
  const pos = fromFen(args.fenBefore);
  const mover = pos.turn;
  const beforeScore = topScore(args.before) ?? { type: "cp", value: 0 };
  const afterScore = topScore(args.after) ?? beforeScore;
  const bestMoveUci = bestMoveOf(args.before);
  const bestMoveSan = bestMoveUci ? uciToSan(pos, bestMoveUci) : null;
  try {
    return classifyMove({
      before: { score: beforeScore, bestMoveUci, bestMoveSan },
      after: afterScore,
      mover,
      playedUci: args.moveUci,
      ...(args.isBook ? { isBook: true } : {}),
    });
  } catch {
    const c = fallbackClassify({
      before: beforeScore,
      after: afterScore,
      mover,
      playedUci: args.moveUci,
      bestMoveUci,
      bestMoveSan,
    });
    return args.isBook ? { ...c, quality: "book" } : c;
  }
}

function betterSentence(
  pos: Position,
  played: MoveInsight,
  bestUci: string | null,
  args: ExplainArgs,
  reply: MoveInsight | null,
  quality: MoveQuality,
): string | undefined {
  if (!bestUci || bestUci === played.uci) return undefined;
  const bestLine = args.before.lines.find((l) => l.pv[0] === bestUci) ?? args.before.lines[0];
  const mateIn = bestLine ? mateFor(bestLine.score, pos.turn) : null;
  const best = analyzeMove(pos, bestUci, {
    mateIn: mateIn && mateIn > 0 ? mateIn : null,
    continuation: bestLine?.pv[0] === bestUci ? bestLine.pv.slice(1) : [],
    engineApproves: true,
  });
  if (!best) return undefined;
  const san = sanFor(best.san, pos.turn);
  const strong = best.themes.filter((t) => TACTICAL.has(t.id));
  let reason = phrases(strong, "gerund");
  if (!reason && reply) {
    // Does the better move keep an eye on the square the opponent's reply exploited?
    const res = playUci(pos, bestUci);
    if (res) {
      const covers = attacksFrom(res.after.board, toIndex(best.to)).includes(toIndex(reply.to));
      if (covers && reply.to !== best.to) reason = `keeping ${reply.to} covered`;
    }
  }
  if (!reason) reason = phrases(best.themes, "gerund");
  if (!reason) reason = keepWords(bestLine?.score ?? null, pos.turn);
  if (quality === "good" || quality === "excellent")
    return sentence(`${san} was a little more precise, ${reason}`);
  return sentence(`Better was ${san}, ${reason}`);
}

/** Build the explanation for a given classification (exported for testing). */
export function buildExplanation(args: ExplainArgs, initial: MoveClassification): MoveExplanation {
  let classification = initial;
  const pos = fromFen(args.fenBefore);
  const mover = pos.turn;
  const opp = opposite(mover);
  const oppName = colorName(opp);
  const afterScore = topScore(args.after);
  const mateAfter = mateFor(afterScore, mover);

  const played = analyzeMove(pos, args.moveUci, {
    mateIn: mateAfter && mateAfter > 0 ? mateAfter : null,
    continuation: args.after.lines[0]?.pv ?? [],
    engineApproves: GOOD.has(classification.quality),
  });
  if (!played) throw new Error(`Illegal move ${args.moveUci} in position ${args.fenBefore}`);
  // Checkmate is always the best move, whatever the scores around it say.
  if (played.isMate) {
    classification = {
      ...classification,
      quality: classification.quality === "brilliant" ? "brilliant" : "best",
      cpLoss: 0,
      winAfter: 1,
    };
  }
  const quality = classification.quality;
  const good = GOOD.has(quality);
  const san = played.san;
  const key = `${pos.fen}|${args.moveUci}`;
  const bestUci = classification.bestMoveUci ?? bestMoveOf(args.before);

  // The opponent's best reply, narrated to the mover ("your king").
  const replyUci = played.isMate ? null : bestMoveOf(args.after);
  const replyLine = args.after.lines[0];
  const reply = replyUci
    ? analyzeMove(played.after, replyUci, {
        listener: mover,
        mateIn: (() => {
          const m = mateFor(afterScore, opp);
          return m && m > 0 ? m : null;
        })(),
        continuation: replyLine?.pv[0] === replyUci ? replyLine.pv.slice(1) : [],
        engineApproves: true,
      })
    : null;

  const themes: string[] = [];
  const addThemes = (list: readonly Theme[]) => {
    for (const t of list) if (!themes.includes(t.label)) themes.push(t.label);
  };

  let summary: string;
  if (played.isMate) {
    summary = pick(
      ["Checkmate! {san} ends the game.", "{san} is checkmate — well done!"],
      key,
    ).replace("{san}", san);
    addThemes(played.themes);
  } else if (played.after.chess.isStalemate()) {
    summary = good
      ? `${san} forces stalemate — a draw is a fine result from here.`
      : `${pick(LABEL[quality as keyof typeof LABEL] ?? LABEL.blunder, key)} ${san} is stalemate, so the game ends in a draw.`;
    themes.push("stalemate");
  } else if (good) {
    const q = quality as keyof typeof PRAISE;
    const why = phrases(played.themes, "verb");
    summary = why
      ? fill(pick(PRAISE[q], key), { san, why })
      : fill(pick(PRAISE_PLAIN[q], key), { san, reason: steadyReason(afterScore, mover) });
    addThemes(played.themes.filter((t) => t.positive));
  } else {
    const label = pick(LABEL[quality as keyof typeof LABEL], key);
    const sentences: string[] = [label];
    const allowsMate = played.themes.find((t) => t.id === "allows-mate");
    const mateBefore = mateFor(topScore(args.before), mover);

    if (allowsMate) {
      sentences.push(sentence(`This ${allowsMate.verb}`));
    } else if (mateAfter !== null && mateAfter < 0 && reply) {
      const n = -mateAfter;
      sentences.push(
        sentence(
          `After ${san}, ${oppName} has a forced mate in ${n}, starting with ${sanFor(reply.san, opp)}`,
        ),
      );
    } else if (mateBefore !== null && mateBefore > 0 && (mateAfter === null || mateAfter <= 0)) {
      sentences.push(sentence(`You had a forced mate in ${mateBefore} — ${san} lets it slip`));
    } else {
      const replyWhy = reply
        ? phrases(
            reply.themes.filter((t) => PUNISHING.has(t.id)),
            "gerund",
          )
        : null;
      const hangs = played.themes.find((t) => t.id === "hangs-piece");
      if (reply && replyWhy) {
        sentences.push(sentence(`After ${san}, ${oppName} plays ${reply.san}, ${replyWhy}`));
      } else if (hangs) {
        const follow = reply ? ` — ${reply.san} takes advantage` : "";
        sentences.push(sentence(`This ${hangs.verb}${follow}`));
      } else if (reply) {
        const now = afterScore ? standing(povCp(afterScore, mover)) : "balanced";
        sentences.push(
          now === "worse" || now === "losing"
            ? sentence(`After ${san}, ${oppName} gets the upper hand with ${reply.san}`)
            : sentence(`It's a little slow — ${oppName} is comfortable after ${reply.san}`),
        );
      }
      const before = topScore(args.before);
      if (before && afterScore && quality !== "inaccuracy") {
        const a = standing(povCp(before, mover));
        const b = standing(povCp(afterScore, mover));
        if (a !== b)
          sentences.push(`This turns ${STANDING_ADJ[a]} position into ${STANDING_ADJ[b]} one.`);
      }
    }
    summary = sentences.join(" ");
    addThemes(played.themes.filter((t) => !t.positive));
    if (reply) addThemes(reply.themes.filter((t) => PUNISHING.has(t.id) && t.id !== "check"));
    addThemes(played.themes.filter((t) => t.positive));
  }

  const better =
    quality === "book" || quality === "brilliant" || quality === "best"
      ? undefined
      : betterSentence(pos, played, bestUci, args, reply, quality);

  return {
    san,
    classification,
    summary,
    themes,
    ...(better ? { better } : {}),
  };
}

/**
 * Explain a move. Never throws: malformed input (bad FEN, illegal move) degrades to a
 * minimal explanation instead of breaking the UI.
 */
export function explainMove(args: ExplainArgs): MoveExplanation {
  let classification: MoveClassification | null = null;
  try {
    classification = classifyPlayedMove(args);
    return buildExplanation(args, classification);
  } catch {
    const pos = tryFromFen(args.fenBefore);
    const san = (pos && uciToSan(pos, args.moveUci)) ?? args.moveUci;
    const cls: MoveClassification = classification ?? {
      quality: "good",
      cpLoss: 0,
      winBefore: 0.5,
      winAfter: 0.5,
      bestMoveUci: bestMoveOf(args.before),
      bestMoveSan: null,
    };
    return { san, classification: cls, summary: QUALITY_WORD[cls.quality], themes: [] };
  }
}

const QUALITY_WORD: Record<MoveQuality, string> = {
  brilliant: "Brilliant move!",
  best: "Best move.",
  excellent: "Excellent move.",
  good: "Good move.",
  book: "Book move.",
  inaccuracy: "Inaccuracy.",
  mistake: "Mistake.",
  blunder: "Blunder.",
};
