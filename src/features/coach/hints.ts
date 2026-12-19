/**
 * Progressive hints for the engine's best move:
 *   L1 — the idea, in plain words      (no board marks)
 *   L2 — which piece                   (highlight its square)
 *   L3 — where it goes                 (highlight from + target)
 *   L4 — the full move and why         (green arrow)
 */
import type { AnalysisResult, EngineLine } from "@/engine/types";
import type { BoardArrow, BoardHighlight } from "@/components/board/types";
import { tryFromFen, type Position } from "./board";
import { findHangingPieces, findMateThreat } from "./detectors";
import { analyzeMove, type MoveInsight, type Theme, type ThemeId } from "./insight";
import { bestMoveOf, evalBand, mateFor, povCp } from "./evaluation";
import { fill, formatLine, pick, pieceName, sentence } from "./language";
import type { Hint } from "./types";

/** The headline idea a set of hints is built around. */
export type HintTheme = ThemeId | "escape-check" | "hold" | "quiet";

const IDEA: Partial<Record<HintTheme, readonly string[]>> = {
  checkmate: [
    "Checkmate is on the board — can you find it?",
    "There's a mate in one here. Check every check!",
    "The enemy king has nowhere to hide. One move ends the game.",
  ],
  "forced-mate": [
    "There's a forced checkmate in {mate}. Start with the most forcing moves — checks first.",
    "The enemy king is short of defenders: you have mate in {mate}. Look for checks and captures.",
    "You can force checkmate in {mate} moves. Don't let your opponent breathe!",
  ],
  promotion: [
    "One of your pawns is ready to become a queen.",
    "Look at your most advanced pawn — it's close to the finish line.",
  ],
  fork: [
    "One of your pieces can attack two targets at once.",
    "Look for a double attack — a single move that hits two things.",
    "There's a way to win material — find a square where one piece attacks two enemy pieces.",
  ],
  "discovered-check": [
    "Two of your pieces are lined up with the enemy king. Moving the front one can be very powerful.",
    "Look for a discovered check — move one piece out of the way of another.",
  ],
  "discovered-attack": [
    "Moving one piece can unleash another. Look for a hidden attack.",
    "One of your long-range pieces is being blocked by your own piece. What happens if it moves?",
  ],
  skewer: [
    "Two enemy pieces are lined up. Attack the front one and win the one behind it.",
    "Look along the diagonals, ranks and files — there's a skewer available.",
  ],
  pin: [
    "Look along the lines: you can pin an enemy piece to something more valuable.",
    "Two enemy pieces are on the same line. Can you freeze the front one in place?",
  ],
  "wins-material": [
    "Something of your opponent's isn't protected well enough. Count attackers and defenders.",
    "There's a way to win material — look for a loose piece.",
    "One of your opponent's pieces can be taken for free, or close to it.",
  ],
  combination: [
    "There's a sequence that wins material. Look for forcing moves.",
    "Your opponent's position has a tactical flaw. Calculate the forcing lines.",
    "Something's about to drop. Think about checks, captures and threats — in that order.",
  ],
  sacrifice: [
    "Sometimes you have to give something to get something. Look for a bold sacrifice.",
    "The quiet moves won't cut it here. Is there a sacrifice that rips the position open?",
  ],
  "stops-mate": [
    "Careful — your opponent is threatening checkmate. Deal with that first.",
    "Danger! Look at what your opponent wants to do next: it's checkmate if you're not careful.",
  ],
  "saves-piece": [
    "One of your pieces is in danger. Look after it before doing anything else.",
    "Check what your opponent is threatening — one of your pieces is under attack.",
    "Before you attack, defend: something of yours is loose.",
  ],
  "mate-threat": [
    "You can set up a checkmate threat that your opponent must answer.",
    "Point your pieces at the enemy king — there's a move that threatens mate.",
  ],
  threat: [
    "You can make a strong threat that your opponent has to answer.",
    "Go on the offensive: one move attacks something your opponent can't easily protect.",
  ],
  "exposes-king": [
    "The enemy king's shelter is weak. Can you tear it open?",
    "Look at the pawns around the enemy king — there's a way to expose it.",
  ],
  check: [
    "A forcing move works well here — consider your checks.",
    "Checks are the most forcing moves. One of them is strong here.",
  ],
  castling: [
    "Your king is still in the center. Time to tuck it away.",
    "King safety first — get your king out of the middle.",
  ],
  development: [
    "Bring another piece into the game — development comes first in the opening.",
    "Some of your pieces are still at home. Get them out!",
    "Knights and bishops before queen raids: develop a minor piece.",
  ],
  luft: [
    "Watch your back rank! Give your king an escape square.",
    "Your king could get trapped on the back rank. Make some room for it.",
  ],
  center: [
    "Fight for the center — d4, e4, d5 and e5 are the most important squares.",
    "Control the center and your pieces will have room to move.",
  ],
  "open-file": [
    "Rooks love open files. Is there one available?",
    "Your rook could be more active. Look for a file without pawns.",
  ],
  "passed-pawn": ["Passed pawns must be pushed!", "Your passed pawn is your trump card. Use it."],
  trade: [
    "A well-timed exchange helps you here.",
    "Simplify: trading pieces is the cleanest way forward.",
  ],
  "escape-check": [
    "You're in check. Move the king, block, or capture — one of those is clearly best.",
    "First things first: get out of check. Pick the option that keeps your position healthiest.",
  ],
  hold: [
    "This is a tough spot. Find the most stubborn defensive move.",
    "Things are difficult — look for the move that makes your opponent's life hardest.",
  ],
  quiet: [
    "No tactics jump out. Find the move that improves your position the most.",
    "Think about your worst-placed piece. How can it join the game?",
    "It's a quiet moment — strengthen your position before you strike.",
  ],
};

const WHICH_PIECE = [
  "The piece to move is {piece}.",
  "Take a closer look at {piece}.",
  "{Piece} is the hero here.",
  "It all starts with {piece}.",
];

const TARGET: Partial<Record<HintTheme, readonly string[]>> = {
  checkmate: ["The mating square is {to}.", "Your {type} delivers mate on {to}."],
  "forced-mate": ["The first move goes to {to}.", "Start the attack with your {type} on {to}."],
  fork: [
    "From {to}, your {type} would attack two pieces at once.",
    "Put your {type} on {to} and count what it hits.",
  ],
  "wins-material": [
    "Look at the {captured} on {to} — it's not as safe as it looks.",
    "Your {type} can take on {to}. Is it really defended enough?",
  ],
  combination: ["The sequence starts on {to}.", "Your {type} goes to {to} — then keep forcing."],
  promotion: ["Push to {to} and promote.", "{to} is the promotion square."],
  castling: [
    "Castle {side} — your king goes to {to}.",
    "Your king belongs on {to}. Castle {side}!",
  ],
  development: ["A good home for your {type} is {to}.", "Develop your {type} to {to}."],
  "saves-piece": ["{to} is a safe square for it.", "Bring it to safety on {to}."],
  "stops-mate": ["The defensive move goes to {to}.", "{to} is the key defensive square."],
};

const TARGET_DEFAULT = [
  "Your {type} wants to go to {to}.",
  "The key square is {to}. What does your {type} do from there?",
  "Move it to {to} — can you see why?",
];

const FULL = [
  "Play {san}. It {why}.",
  "The move is {san} — it {why}.",
  "Best is {san}, which {why}.",
];

const FULL_PLAIN = [
  "Play {san}. {reason}",
  "The engine's choice is {san}. {reason}",
  "Go with {san}. {reason}",
];

function positionKey(fen: string): string {
  return fen.split(" ").slice(0, 2).join(" ");
}

function lineFor(analysis: AnalysisResult, move: string): EngineLine | undefined {
  return analysis.lines.find((l) => l.pv[0] === move) ?? analysis.lines[0];
}

function headline(
  insight: MoveInsight,
  pos: Position,
  mateIn: number | null,
  line: EngineLine | undefined,
): HintTheme {
  const top = insight.themes.find((t) => t.positive);
  if (pos.chess.inCheck()) {
    const strong = ["checkmate", "forced-mate", "wins-material", "fork", "combination"];
    if (top && strong.includes(top.id)) return top.id;
    return "escape-check";
  }
  if (top) return top.id;
  if (mateIn !== null && mateIn < 0) return "hold";
  if (line && povCp(line.score, pos.turn) <= -300) return "hold";
  return "quiet";
}

function reasonWhenPlain(pos: Position, line: EngineLine | undefined): string {
  if (!line) return "It's the engine's top choice.";
  const mate = mateFor(line.score, pos.turn);
  if (mate !== null && mate < 0) return "It's the toughest defence available.";
  const cp = povCp(line.score, pos.turn);
  const band = evalBand(cp);
  if (band === "equal") return "It keeps the position balanced.";
  if (cp > 0) return band === "winning" ? "It keeps you firmly on top." : "It keeps your edge.";
  return "It holds things together as well as anything.";
}

function whyFrom(themes: readonly Theme[]): string | null {
  const picked: Theme[] = [];
  for (const t of themes) {
    if (!t.positive) continue;
    if (picked.some((p) => p.label === t.label)) continue;
    // "check" adds little next to a stronger tactical theme.
    if (t.id === "check" && picked.length > 0) continue;
    picked.push(t);
    if (picked.length === 2) break;
  }
  if (picked.length === 0) return null;
  return picked.map((t) => t.verb).join(" and ");
}

/**
 * Build the four progressive hints for the side to move in `fen`.
 * Returns [] if there's no usable best move (game over, stale or empty analysis).
 * Never throws.
 */
export function buildHints(fen: string, analysis: AnalysisResult): Hint[] {
  try {
    return buildHintsUnsafe(fen, analysis);
  } catch {
    return [];
  }
}

function buildHintsUnsafe(fen: string, analysis: AnalysisResult): Hint[] {
  const pos = tryFromFen(fen);
  if (!pos || pos.chess.isGameOver()) return [];
  if (analysis.fen && positionKey(analysis.fen) !== positionKey(pos.fen)) return [];
  const best = bestMoveOf(analysis);
  if (!best) return [];
  const line = lineFor(analysis, best);
  const mateIn = line ? mateFor(line.score, pos.turn) : null;
  const insight = analyzeMove(pos, best, {
    mateIn,
    continuation: line?.pv[0] === best ? line.pv.slice(1) : [],
    engineApproves: true,
  });
  if (!insight) return [];

  const topic = headline(insight, pos, mateIn, line);
  const key = `${pos.fen}|${topic}`;
  const pieceType = insight.isCastle ? "k" : insight.piece;
  const pieceText = `your ${pieceName(pieceType)} on ${insight.from}`;
  const captured = insight.captured ? pieceName(insight.captured) : "piece";
  const vars = {
    mate: mateIn ?? "",
    piece: pieceText,
    Piece: `Your ${pieceName(pieceType)} on ${insight.from}`,
    type: pieceName(pieceType),
    to: insight.to,
    from: insight.from,
    san: insight.san,
    captured,
    side: insight.to[0] === "g" ? "kingside" : "queenside",
  };

  // L1 — the idea.
  const ideas = IDEA[topic] ?? IDEA.quiet!;
  let idea = fill(pick(ideas, `${key}|1`), vars);
  if (topic === "saves-piece" || topic === "escape-check") {
    // Name the danger concretely when we can.
    const threatened = findHangingPieces(pos.board, pos.turn)[0];
    if (topic === "saves-piece" && threatened) {
      idea = `${idea} Your ${pieceName(threatened.type)} on ${threatened.square} is under attack.`;
    }
  } else if (topic === "stops-mate") {
    const threat = findMateThreat(pos);
    if (threat) idea = `${idea} The threat is ${threat.san}.`;
  }

  // L2 — which piece.
  const which = insight.isCastle
    ? pick(
        [
          "It's your king that should move.",
          "Your king is the piece to move — think about castling.",
        ],
        `${key}|2`,
      )
    : fill(pick(WHICH_PIECE, `${key}|2`), vars);
  const fromHl: BoardHighlight = { square: insight.from, kind: "hint" };

  // L3 — target square.
  const target = fill(pick(TARGET[topic] ?? TARGET_DEFAULT, `${key}|3`), vars);

  // L4 — the full move.
  const why = whyFrom(insight.themes);
  let full = why
    ? fill(pick(FULL, `${key}|4`), { ...vars, why })
    : fill(pick(FULL_PLAIN, `${key}|4`), { ...vars, reason: reasonWhenPlain(pos, line) });
  if (
    line &&
    line.pv[0] === best &&
    line.pvSan.length > 1 &&
    (topic === "forced-mate" || topic === "combination" || topic === "sacrifice")
  ) {
    const plies =
      topic === "forced-mate" && mateIn
        ? Math.min(line.pvSan.length, mateIn * 2 - 1)
        : Math.min(line.pvSan.length, 4);
    full = `${full} The line goes ${formatLine(line.pvSan.slice(0, plies), pos.turn, pos.fullmove)}.`;
  }
  const arrow: BoardArrow = { from: insight.from, to: insight.to, color: "green" };

  return [
    { level: 1, text: sentence(idea) },
    { level: 2, text: sentence(which), highlights: [fromHl] },
    {
      level: 3,
      text: sentence(target),
      highlights: [fromHl, { square: insight.to, kind: "hint" }],
    },
    { level: 4, text: sentence(full), arrows: [arrow] },
  ];
}
