/**
 * Tactical and positional detectors. All functions are pure: they read a Board/Position
 * and return plain data. Wording lives elsewhere (insight.ts / language.ts).
 */
import {
  attackersOf,
  attacksFrom,
  countPieces,
  fileOf,
  findKing,
  fromFen,
  isAttacked,
  isSlider,
  materialOf,
  nullMoveFen,
  opposite,
  PIECE_VALUE,
  pieceMaterialOf,
  playUci,
  rankOf,
  see,
  seeMove,
  slidingDirs,
  toIndex,
  toSquare,
  type Board,
  type Color,
  type PieceSymbol,
  type Position,
  type Square,
} from "./board";

export interface PieceRef {
  square: Square;
  type: PieceSymbol;
  color: Color;
}

function ref(board: Board, idx: number): PieceRef {
  const p = board[idx]!;
  return { square: toSquare(idx), type: p.type, color: p.color };
}

function defended(board: Board, idx: number): boolean {
  const p = board[idx];
  return !!p && isAttacked(board, idx, p.color);
}

/* ------------------------------------------------------------------ hanging pieces */

export interface HangingPiece extends PieceRef {
  attackers: Square[];
  defenders: Square[];
  /** Material (pawns) the opponent wins by capturing, per static exchange evaluation. */
  loss: number;
}

/**
 * Pieces of `color` that the opponent could win right now if it were their move:
 * attacked and insufficiently defended (SEE > 0). Kings are never "hanging".
 * Sorted by loss, biggest first.
 */
export function findHangingPieces(board: Board, color: Color): HangingPiece[] {
  const enemy = opposite(color);
  const out: HangingPiece[] = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.color !== color || p.type === "k") continue;
    const attackers = attackersOf(board, i, enemy);
    if (attackers.length === 0) continue;
    const loss = see(board, i, enemy);
    if (loss <= 0) continue;
    out.push({
      ...ref(board, i),
      attackers: attackers.map(toSquare),
      defenders: attackersOf(board, i, color).map(toSquare),
      loss,
    });
  }
  return out.sort((a, b) => b.loss - a.loss || PIECE_VALUE[b.type] - PIECE_VALUE[a.type]);
}

/* ------------------------------------------------------------------ forks */

export interface Fork extends PieceRef {
  targets: PieceRef[];
}

/**
 * Does the piece on `square` attack two or more worthwhile targets? A target is
 * worthwhile if it is the king, worth more than the forking piece, or undefended
 * (pawns don't count). The forking piece itself must not simply be lost.
 */
export function forkAt(board: Board, square: Square): Fork | null {
  const idx = toIndex(square);
  const piece = board[idx];
  if (!piece || piece.type === "k") return null;
  const enemy = opposite(piece.color);
  if (see(board, idx, enemy) > 0) return null;
  const targets: PieceRef[] = [];
  for (const t of attacksFrom(board, idx)) {
    const victim = board[t];
    if (!victim || victim.color !== enemy || victim.type === "p") continue;
    const worthwhile =
      victim.type === "k" ||
      PIECE_VALUE[victim.type] > PIECE_VALUE[piece.type] ||
      !defended(board, t);
    if (worthwhile) targets.push(ref(board, t));
  }
  if (targets.length < 2) return null;
  targets.sort((a, b) => PIECE_VALUE[b.type] - PIECE_VALUE[a.type]);
  return { ...ref(board, idx), targets };
}

/** All forks currently delivered by `color`'s pieces. */
export function findForks(board: Board, color: Color): Fork[] {
  const out: Fork[] = [];
  for (let i = 0; i < 64; i++) {
    if (board[i]?.color !== color) continue;
    const f = forkAt(board, toSquare(i));
    if (f) out.push(f);
  }
  return out;
}

/* ------------------------------------------------------------------ pins & skewers */

export interface LineTactic {
  kind: "pin" | "skewer";
  attacker: PieceRef;
  /** The piece directly in the line of fire (pinned piece, or skewered front piece). */
  front: PieceRef;
  /** The piece behind it. */
  back: PieceRef;
  /** A pin to the king — the front piece may not legally move off the line. */
  absolute: boolean;
}

/** Pins and skewers delivered by `color`'s bishops, rooks and queens. */
export function findLineTactics(board: Board, color: Color): LineTactic[] {
  const enemy = opposite(color);
  const out: LineTactic[] = [];
  for (let i = 0; i < 64; i++) {
    const attacker = board[i];
    if (!attacker || attacker.color !== color || !isSlider(attacker.type)) continue;
    for (const [df, dr] of slidingDirs(attacker.type)) {
      const hits: number[] = [];
      let f = fileOf(i) + df;
      let r = rankOf(i) + dr;
      while (f >= 0 && f < 8 && r >= 0 && r < 8 && hits.length < 2) {
        const idx = r * 8 + f;
        if (board[idx]) hits.push(idx);
        f += df;
        r += dr;
      }
      if (hits.length < 2) continue;
      const [frontIdx, backIdx] = hits as [number, number];
      const front = board[frontIdx]!;
      const back = board[backIdx]!;
      if (front.color !== enemy || back.color !== enemy) continue;
      const vFront = PIECE_VALUE[front.type];
      const vBack = PIECE_VALUE[back.type];
      const vAtt = PIECE_VALUE[attacker.type];
      // If the front piece can just take an undefended attacker, nothing is pinned.
      const attackerLoose =
        attacksFrom(board, frontIdx).includes(i) && !isAttacked(board, i, color);
      if (attackerLoose) continue;
      const tactic = {
        attacker: ref(board, i),
        front: ref(board, frontIdx),
        back: ref(board, backIdx),
      };
      if (front.type !== "k" && vBack > vFront) {
        const absolute = back.type === "k";
        if (absolute || vBack > vAtt || !defended(board, backIdx)) {
          out.push({ kind: "pin", ...tactic, absolute });
        }
      } else if ((front.type === "k" || vFront > vBack) && back.type !== "p") {
        // Once the front piece steps aside, can the back piece be won?
        const without = board.slice();
        without[frontIdx] = null;
        const backDefended = isAttacked(without, backIdx, enemy);
        if (vBack > vAtt || !backDefended) out.push({ kind: "skewer", ...tactic, absolute: false });
      }
    }
  }
  return out;
}

export function findPins(board: Board, color: Color): LineTactic[] {
  return findLineTactics(board, color).filter((t) => t.kind === "pin");
}

export function findSkewers(board: Board, color: Color): LineTactic[] {
  return findLineTactics(board, color).filter((t) => t.kind === "skewer");
}

/* ------------------------------------------------------------------ discovered attacks */

export interface DiscoveredAttack {
  attacker: PieceRef;
  target: PieceRef;
  /** The target is the king (discovered check). */
  check: boolean;
}

/**
 * New attacks by `color`'s line pieces that appeared because the piece on `fromIdx`
 * moved away (the moved piece itself is excluded). Only worthwhile targets count:
 * the king, a piece worth more than the attacker, or an undefended piece.
 */
export function findDiscoveredAttacks(
  before: Board,
  after: Board,
  from: Square,
  to: Square,
): DiscoveredAttack[] {
  const fromIdx = toIndex(from);
  const toIdx = toIndex(to);
  const mover = before[fromIdx];
  if (!mover) return [];
  const color = mover.color;
  const out: DiscoveredAttack[] = [];
  for (let i = 0; i < 64; i++) {
    const p = after[i];
    if (!p || p.color !== color || !isSlider(p.type) || i === toIdx) continue;
    if (before[i]?.type !== p.type || before[i]?.color !== color) continue;
    const was = new Set(attacksFrom(before, i));
    for (const t of attacksFrom(after, i)) {
      const victim = after[t];
      if (!victim || victim.color === color || was.has(t)) continue;
      const worthwhile =
        victim.type === "k" ||
        PIECE_VALUE[victim.type] > PIECE_VALUE[p.type] ||
        (victim.type !== "p" && !defended(after, t));
      if (worthwhile) {
        out.push({ attacker: ref(after, i), target: ref(after, t), check: victim.type === "k" });
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ move lists */

export interface MoveRef {
  uci: string;
  san: string;
}

function uciOf(m: { from: string; to: string; promotion?: string }): string {
  return `${m.from}${m.to}${m.promotion ?? ""}`;
}

/** Legal checking moves for the side to move (mates first). */
export function findChecks(pos: Position): MoveRef[] {
  return pos.chess
    .moves({ verbose: true })
    .filter((m) => /[+#]$/.test(m.san))
    .map((m) => ({ uci: uciOf(m), san: m.san }))
    .sort((a, b) => Number(b.san.endsWith("#")) - Number(a.san.endsWith("#")));
}

/** A legal move that mates immediately, or null. */
export function findMateInOne(pos: Position): MoveRef | null {
  const m = pos.chess.moves({ verbose: true }).find((mv) => mv.san.endsWith("#"));
  return m ? { uci: uciOf(m), san: m.san } : null;
}

/**
 * What the opponent threatens: if the side to move "passed", could the opponent mate
 * in one? Returns that mating move, or null. (Null when in check — passing is illegal.)
 */
export function findMateThreat(pos: Position): MoveRef | null {
  const fen = nullMoveFen(pos);
  if (!fen) return null;
  try {
    return findMateInOne(fromFen(fen));
  } catch {
    return null;
  }
}

export interface WinningCapture extends MoveRef {
  captured: PieceRef;
  /** Net material gain (pawns) after the best recapture sequence. */
  gain: number;
}

/** Legal captures for the side to move that win material (SEE > 0), best first. */
export function findWinningCaptures(pos: Position): WinningCapture[] {
  const out: WinningCapture[] = [];
  for (const m of pos.chess.moves({ verbose: true })) {
    if (!m.captured) continue;
    const fromIdx = toIndex(m.from);
    const victimIdx = m.isEnPassant() ? toIndex(`${m.to[0]}${m.from[1]}`) : toIndex(m.to);
    const gain = m.isEnPassant() ? 1 : seeMove(pos.board, fromIdx, toIndex(m.to));
    if (gain > 0) {
      out.push({ uci: uciOf(m), san: m.san, captured: ref(pos.board, victimIdx), gain });
    }
  }
  return out.sort((a, b) => b.gain - a.gain);
}

/* ------------------------------------------------------------------ pawns */

export function isPassedPawn(board: Board, square: Square): boolean {
  const idx = toIndex(square);
  const p = board[idx];
  if (!p || p.type !== "p") return false;
  const dir = p.color === "w" ? 1 : -1;
  const f = fileOf(idx);
  for (let r = rankOf(idx) + dir; r >= 0 && r < 8; r += dir) {
    for (let df = -1; df <= 1; df++) {
      const ff = f + df;
      if (ff < 0 || ff > 7) continue;
      const q = board[r * 8 + ff];
      if (q && q.type === "p" && q.color !== p.color) return false;
    }
  }
  return true;
}

export interface PromotionThreat {
  square: Square;
  color: Color;
  /** Moves the pawn still needs to make to promote (1 = next move). */
  distance: number;
  passed: boolean;
  /** It can promote on its very next move (path or capture available). */
  canPromoteNow: boolean;
}

/** `color`'s pawns that are on the 6th/7th rank and passed, or on the 7th with a way through. */
export function findPromotionThreats(board: Board, color: Color): PromotionThreat[] {
  const out: PromotionThreat[] = [];
  const dir = color === "w" ? 1 : -1;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.type !== "p" || p.color !== color) continue;
    const relRank = color === "w" ? rankOf(i) + 1 : 8 - rankOf(i);
    if (relRank < 6) continue;
    const square = toSquare(i);
    const passed = isPassedPawn(board, square);
    const distance = 8 - relRank;
    let canPromoteNow = false;
    if (distance === 1) {
      const ahead = i + dir * 8;
      const f = fileOf(i);
      canPromoteNow =
        !board[ahead] ||
        [-1, 1].some((df) => {
          const ff = f + df;
          if (ff < 0 || ff > 7) return false;
          const q = board[ahead + df];
          return !!q && q.color !== color;
        });
    }
    if (canPromoteNow || (passed && distance <= 2)) {
      out.push({ square, color, distance, passed, canPromoteNow });
    }
  }
  return out.sort((a, b) => a.distance - b.distance);
}

/* ------------------------------------------------------------------ king & back rank */

export interface BackRankWeakness {
  king: Square;
  /** Enemy rooks/queens that could exploit it. */
  heavyAttackers: Square[];
}

/**
 * `color`'s king sits on its back rank with no escape square (all forward flight squares
 * are blocked by its own pieces or covered by the enemy) while the enemy has more rooks
 * and queens than we have guarding the back rank.
 */
export function findBackRankWeakness(board: Board, color: Color): BackRankWeakness | null {
  const k = findKing(board, color);
  if (k < 0) return null;
  const back = color === "w" ? 0 : 7;
  if (rankOf(k) !== back) return null;
  const enemy = opposite(color);
  const heavy: Square[] = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === enemy && (p.type === "r" || p.type === "q")) heavy.push(toSquare(i));
  }
  if (heavy.length === 0) return null;
  // Our own rooks/queens on the back rank guard it — as long as they aren't outnumbered.
  let guards = 0;
  for (let f = 0; f < 8; f++) {
    const p = board[back * 8 + f];
    if (p && p.color === color && (p.type === "r" || p.type === "q")) guards++;
  }
  if (guards >= heavy.length) return null;
  const kingless = board.slice();
  kingless[k] = null;
  // Sliding along the back rank doesn't escape a rook or queen; only forward squares count.
  const hasLuft = attacksFrom(board, k).some((sq) => {
    if (rankOf(sq) === back) return false;
    const occ = board[sq];
    if (occ && occ.color === color) return false;
    return !isAttacked(kingless, sq, enemy);
  });
  if (hasLuft) return null;
  return { king: toSquare(k), heavyAttackers: heavy };
}

export interface KingSafety {
  king: Square;
  /** Own pawns directly shielding the king (0–3). */
  shield: number;
  /** Files next to/at the king with no own pawn. */
  openFiles: number;
  /** Distinct enemy pieces attacking the squares around the king. */
  attackers: number;
  /** Composite danger score; higher is worse. */
  danger: number;
  /** Danger is high enough to mention, and the enemy has a queen to exploit it. */
  exposed: boolean;
}

export function kingSafety(board: Board, color: Color): KingSafety | null {
  const k = findKing(board, color);
  if (k < 0) return null;
  const enemy = opposite(color);
  const dir = color === "w" ? 1 : -1;
  const kf = fileOf(k);
  const kr = rankOf(k);
  let shield = 0;
  let openFiles = 0;
  for (let df = -1; df <= 1; df++) {
    const f = kf + df;
    if (f < 0 || f > 7) continue;
    let ownPawnOnFile = false;
    for (let r = 0; r < 8; r++) {
      const p = board[r * 8 + f];
      if (p && p.type === "p" && p.color === color) ownPawnOnFile = true;
    }
    if (!ownPawnOnFile) openFiles++;
    for (const step of [1, 2]) {
      const r = kr + dir * step;
      if (r < 0 || r > 7) continue;
      const p = board[r * 8 + f];
      if (p && p.type === "p" && p.color === color) {
        shield++;
        break;
      }
    }
  }
  const zone = new Set([k, ...attacksFrom(board, k)]);
  const attackerSet = new Set<number>();
  for (const sq of zone) for (const a of attackersOf(board, sq, enemy)) attackerSet.add(a);
  const attackers = attackerSet.size;
  const centralised = kf >= 2 && kf <= 5;
  const danger = 3 - shield + openFiles + attackers * 0.75 + (centralised ? 1 : 0);
  const enemyQueen = board.some((p) => p?.type === "q" && p.color === enemy);
  return {
    king: toSquare(k),
    shield,
    openFiles,
    attackers,
    danger,
    exposed: enemyQueen && danger >= 4.5,
  };
}

/* ------------------------------------------------------------------ development & castling */

const MINOR_HOMES: Record<Color, readonly Square[]> = {
  w: ["b1", "g1", "c1", "f1"],
  b: ["b8", "g8", "c8", "f8"],
};

export type CastlingState = "castled" | "can-castle" | "lost";

export interface DevelopmentStatus {
  /** Knights and bishops still on their starting squares. */
  undeveloped: PieceRef[];
  castling: CastlingState;
  canCastleKingside: boolean;
  canCastleQueenside: boolean;
}

export function developmentStatus(pos: Position, color: Color): DevelopmentStatus {
  const undeveloped: PieceRef[] = [];
  for (const sq of MINOR_HOMES[color]) {
    const idx = toIndex(sq);
    const p = pos.board[idx];
    const expected: PieceSymbol = sq[0] === "b" || sq[0] === "g" ? "n" : "b";
    if (p && p.color === color && p.type === expected) undeveloped.push(ref(pos.board, idx));
  }
  const rights = pos.chess.getCastlingRights(color);
  const k = findKing(pos.board, color);
  const back = color === "w" ? 0 : 7;
  const kf = k >= 0 ? fileOf(k) : -1;
  let castling: CastlingState;
  if (rights.k || rights.q) castling = "can-castle";
  else if (k >= 0 && rankOf(k) === back && (kf >= 6 || kf <= 2)) castling = "castled";
  else castling = "lost";
  return {
    undeveloped,
    castling,
    canCastleKingside: rights.k,
    canCastleQueenside: rights.q,
  };
}

/* ------------------------------------------------------------------ center */

export const CENTER: readonly Square[] = ["d4", "e4", "d5", "e5"];

export interface CenterControl {
  w: number;
  b: number;
}

/** Occupation (2 per pawn, 1 per piece) plus one point per attack on d4/e4/d5/e5. */
export function centerControl(board: Board): CenterControl {
  const res: CenterControl = { w: 0, b: 0 };
  for (const sq of CENTER) {
    const idx = toIndex(sq);
    const occ = board[idx];
    if (occ) res[occ.color] += occ.type === "p" ? 2 : 1;
    res.w += attackersOf(board, idx, "w").length;
    res.b += attackersOf(board, idx, "b").length;
  }
  return res;
}

/** Central squares attacked by the piece on `square`. */
export function centerSquaresControlledBy(board: Board, square: Square): Square[] {
  const atk = new Set(attacksFrom(board, toIndex(square)));
  return CENTER.filter((sq) => atk.has(toIndex(sq)));
}

/* ------------------------------------------------------------------ material & phase */

export interface MaterialBalance {
  w: number;
  b: number;
  /** White minus Black, in pawns. */
  diff: number;
  counts: Record<Color, Record<PieceSymbol, number>>;
}

export function materialBalance(board: Board): MaterialBalance {
  const w = materialOf(board, "w");
  const b = materialOf(board, "b");
  return { w, b, diff: w - b, counts: { w: countPieces(board, "w"), b: countPieces(board, "b") } };
}

export type GamePhase = "opening" | "middlegame" | "endgame";

export function gamePhase(pos: Position): GamePhase {
  const npm = pieceMaterialOf(pos.board, "w") + pieceMaterialOf(pos.board, "b");
  if (npm <= 26) return "endgame";
  if (pos.fullmove <= 10 && npm >= 54) return "opening";
  const undeveloped =
    developmentStatus(pos, "w").undeveloped.length + developmentStatus(pos, "b").undeveloped.length;
  if (pos.fullmove <= 15 && undeveloped >= 3) return "opening";
  return "middlegame";
}

/* ------------------------------------------------------------------ PV material */

/**
 * Material change (pawns, from `pov`'s perspective) after playing up to `maxPlies` of
 * `pv` from `pos`, measured only at points where the opponent has replied (so a
 * capture isn't counted before the recapture; a line ending on a capture is settled
 * with static exchange evaluation). Illegal PV moves end the walk.
 */
export function pvMaterialSwing(
  pos: Position,
  pv: readonly string[],
  pov: Color,
  maxPlies = 6,
): number {
  const start = materialOf(pos.board, pov) - materialOf(pos.board, opposite(pov));
  const diffNow = (p: Position) =>
    materialOf(p.board, pov) - materialOf(p.board, opposite(pov)) - start;
  let cur = pos;
  let best = 0;
  let lastTo = -1;
  const plies = Math.min(pv.length, maxPlies);
  for (let i = 0; i < plies; i++) {
    const res = playUci(cur, pv[i]!);
    if (!res) return best;
    cur = res.after;
    lastTo = toIndex(res.move.to);
    if (cur.turn === pos.turn || cur.chess.isGameOver()) best = diffNow(cur);
  }
  // The line ended right after `pos.turn`'s move: assume the opponent recaptures as
  // well as static exchange evaluation allows, rather than ignoring that last move.
  if (cur.turn !== pos.turn && lastTo >= 0 && !cur.chess.isGameOver()) {
    const sign = cur.turn === pov ? 1 : -1;
    best = diffNow(cur) - sign * see(cur.board, lastTo, cur.turn);
  }
  return best;
}
