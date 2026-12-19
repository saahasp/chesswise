/**
 * Bot personas (weakest → strongest) and the humanlike move-picking policy used by
 * `EngineApi.botMove`.
 *
 * Elo figures are rough, friendly estimates for players — not calibrated ratings.
 */
import type { BotLevel, EngineLine } from "./types";
import { scoreToCp } from "./classify";

export const BOT_LEVELS: BotLevel[] = [
  {
    id: 1,
    name: "Pip the Pawn",
    elo: 400,
    skill: 0,
    depth: 1,
    movetimeMs: 60,
    candidates: 8,
    temperatureCp: 220,
    randomMoveChance: 0.25,
    blurb: "Just learned how the horsey moves. Leaves pieces hanging and loves pushing pawns.",
  },
  {
    id: 2,
    name: "Knightly Nell",
    elo: 700,
    skill: 1,
    depth: 2,
    movetimeMs: 100,
    candidates: 6,
    temperatureCp: 140,
    randomMoveChance: 0.12,
    blurb: "Spots a fork now and then, but forgets to look at what you're threatening.",
  },
  {
    id: 3,
    name: "Bishop Bea",
    elo: 1000,
    skill: 3,
    depth: 3,
    movetimeMs: 150,
    candidates: 5,
    temperatureCp: 80,
    randomMoveChance: 0.05,
    blurb: "Develops her pieces and castles early. Cracks under tactical pressure.",
  },
  {
    id: 4,
    name: "Castle Cal",
    elo: 1300,
    skill: 6,
    depth: 5,
    movetimeMs: 250,
    candidates: 4,
    temperatureCp: 45,
    randomMoveChance: 0.02,
    blurb: "A solid club regular. Rarely blunders outright, but drifts in quiet positions.",
  },
  {
    id: 5,
    name: "Queenside Quinn",
    elo: 1600,
    skill: 9,
    depth: 8,
    movetimeMs: 400,
    candidates: 3,
    temperatureCp: 20,
    blurb: "Knows her openings and punishes loose pieces. You'll need a plan to beat her.",
  },
  {
    id: 6,
    name: "Gambit Grace",
    elo: 1900,
    skill: 13,
    depth: 11,
    movetimeMs: 600,
    blurb: "Sharp, aggressive and comfortable in chaos. Calculates further than you'd like.",
  },
  {
    id: 7,
    name: "Master Mira",
    elo: 2200,
    skill: 17,
    depth: 14,
    movetimeMs: 900,
    blurb: "Tournament-hardened master. Converts small edges with quiet, relentless technique.",
  },
  {
    id: 8,
    name: "The Oracle",
    elo: 2600,
    skill: 20,
    depth: 18,
    movetimeMs: 1500,
    blurb: "Full-strength Stockfish. It sees everything. Good luck.",
  },
];

/** Look up a level by id (1..8), clamping out-of-range ids. */
export function getBotLevel(id: number): BotLevel {
  const idx = Math.max(0, Math.min(BOT_LEVELS.length - 1, Math.round(id) - 1));
  return BOT_LEVELS[idx];
}

/**
 * Pick a bot move from engine candidate lines (pure; `rng` injectable for tests).
 *
 *  - With probability `randomMoveChance`, play a uniformly random legal move.
 *  - Otherwise sample a candidate line with softmax weights
 *    `exp((cp_i − cp_best) / temperatureCp)` from the mover's POV.
 *  - Falls back to `engineBest`, then to any legal move.
 */
export function pickBotMove(args: {
  level: BotLevel;
  lines: readonly EngineLine[];
  legalMoves: readonly string[];
  mover: "w" | "b";
  engineBest: string | null;
  rng?: () => number;
}): string | null {
  const { level, lines, legalMoves, mover, engineBest } = args;
  const rng = args.rng ?? Math.random;

  if (legalMoves.length === 0) return null;
  if (level.randomMoveChance && rng() < level.randomMoveChance) {
    return legalMoves[Math.floor(rng() * legalMoves.length)] ?? legalMoves[0];
  }

  const candidates = lines.filter((l) => l.pv.length > 0 && legalMoves.includes(l.pv[0]));
  const temp = level.temperatureCp ?? 0;
  if (candidates.length > 1 && temp > 0) {
    const cps = candidates.map((l) => (mover === "w" ? 1 : -1) * scoreToCp(l.score));
    const best = Math.max(...cps);
    const weights = cps.map((cp) => Math.exp((cp - best) / temp));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rng() * total;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i].pv[0];
    }
    return candidates[candidates.length - 1].pv[0];
  }

  if (engineBest && legalMoves.includes(engineBest)) return engineBest;
  return candidates[0]?.pv[0] ?? legalMoves[0];
}
