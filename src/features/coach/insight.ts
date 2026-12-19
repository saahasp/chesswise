/**
 * Move insight: run every detector on a single move and turn the results into ranked,
 * ready-to-phrase "themes". Hints, explanations and the position summary are all built
 * from this.
 */
import {
  attacksFrom,
  fileOf,
  findKing,
  fromFen,
  opposite,
  PIECE_VALUE,
  playUci,
  rankOf,
  seeMove,
  toIndex,
  type Color,
  type PieceSymbol,
  type Position,
  type Square,
} from "./board";
import {
  centerSquaresControlledBy,
  CENTER,
  findBackRankWeakness,
  findDiscoveredAttacks,
  findHangingPieces,
  findLineTactics,
  findMateInOne,
  findMateThreat,
  forkAt,
  gamePhase,
  isPassedPawn,
  kingSafety,
  pvMaterialSwing,
  type LineTactic,
  type PieceRef,
} from "./detectors";
import { describePiece, fileName, joinList, owner, pieceName, withArticle } from "./language";

export type ThemeId =
  | "checkmate"
  | "forced-mate"
  | "allows-mate"
  | "promotion"
  | "fork"
  | "discovered-check"
  | "discovered-attack"
  | "skewer"
  | "pin"
  | "wins-material"
  | "combination"
  | "sacrifice"
  | "hangs-piece"
  | "stops-mate"
  | "saves-piece"
  | "mate-threat"
  | "threat"
  | "exposes-king"
  | "check"
  | "castling"
  | "development"
  | "luft"
  | "center"
  | "open-file"
  | "passed-pawn"
  | "trade";

/** Ranking used to pick the headline theme of a move (earlier = more important). */
export const THEME_PRIORITY: readonly ThemeId[] = [
  "checkmate",
  "forced-mate",
  "allows-mate",
  "promotion",
  "fork",
  "discovered-check",
  "discovered-attack",
  "skewer",
  "pin",
  "wins-material",
  "combination",
  "sacrifice",
  "hangs-piece",
  "stops-mate",
  "saves-piece",
  "mate-threat",
  "threat",
  "exposes-king",
  "check",
  "castling",
  "development",
  "luft",
  "center",
  "open-file",
  "passed-pawn",
  "trade",
];

/** Short human tags, used for MoveExplanation.themes. */
export const THEME_LABELS: Record<ThemeId, string> = {
  checkmate: "checkmate",
  "forced-mate": "forced mate",
  "allows-mate": "mate threat",
  promotion: "promotion",
  fork: "fork",
  "discovered-check": "discovered check",
  "discovered-attack": "discovered attack",
  skewer: "skewer",
  pin: "pin",
  "wins-material": "winning material",
  combination: "combination",
  sacrifice: "sacrifice",
  "hangs-piece": "hanging piece",
  "stops-mate": "defense",
  "saves-piece": "defense",
  "mate-threat": "mate threat",
  threat: "threat",
  "exposes-king": "king safety",
  check: "check",
  castling: "castling",
  development: "development",
  luft: "king safety",
  center: "center control",
  "open-file": "open file",
  "passed-pawn": "passed pawn",
  trade: "exchange",
};

export interface Theme {
  id: ThemeId;
  label: string;
  /** Present-tense verb phrase, e.g. "forks the king and rook". */
  verb: string;
  /** Gerund form, e.g. "forking the king and rook". */
  gerund: string;
  /** Squares worth pointing at (targets, threatened pieces...). */
  squares: Square[];
  /** Good for the side making the move. */
  positive: boolean;
}

export interface MoveInsight {
  uci: string;
  san: string;
  color: Color;
  piece: PieceSymbol;
  from: Square;
  to: Square;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  before: Position;
  after: Position;
  isCheck: boolean;
  isMate: boolean;
  isCastle: boolean;
  /** Net material (pawns) won on the spot, after the best recapture sequence. */
  materialGain: number;
  /** Ranked by THEME_PRIORITY. */
  themes: Theme[];
}

export interface AnalyzeMoveOptions {
  /** Who the text is addressed to ("your ..."). Defaults to the mover. */
  listener?: Color;
  /** Engine mate distance for the mover after this move (N > 0 = mover mates in N). */
  mateIn?: number | null;
  /** Engine continuation AFTER this move (UCI), used to spot winning sequences. */
  continuation?: readonly string[];
  /**
   * The engine considers this a good move. Material given away is then a "sacrifice"
   * rather than a "hanging piece", and loose pieces elsewhere aren't flagged.
   */
  engineApproves?: boolean;
}

const MINOR_HOMES = new Set(["b1", "g1", "c1", "f1", "b8", "g8", "c8", "f8"]);

function lineKey(t: LineTactic): string {
  return `${t.kind}:${t.attacker.square}:${t.front.square}:${t.back.square}`;
}

/** "a pawn", "a piece", "the exchange", "a rook", "the queen", "material" */
export function materialWords(pawns: number): string {
  if (pawns === 1) return "a pawn";
  if (pawns === 2) return "two pawns";
  if (pawns === 3) return "a piece";
  if (pawns === 5) return "a rook";
  if (pawns >= 9) return "the queen";
  return "material";
}

function theme(
  id: ThemeId,
  verb: string,
  gerund: string,
  squares: Square[] = [],
  positive = true,
): Theme {
  return { id, label: THEME_LABELS[id], verb, gerund, squares, positive };
}

/** "your king and rook", "the queen and knight" */
function targetsPhrase(targets: readonly PieceRef[], listener: Color): string {
  const first = targets[0];
  if (!first) return "";
  const who = owner(first.color, listener);
  return `${who} ${joinList(targets.map((t) => pieceName(t.type)))}`;
}

function nameRef(p: PieceRef, listener: Color, withSquare = true): string {
  return describePiece(p.type, p.color, p.square, listener, { withSquare });
}

/**
 * Analyse `uci` played in `pos`. Returns null if the move is illegal.
 */
export function analyzeMove(
  pos: Position,
  uci: string,
  opts: AnalyzeMoveOptions = {},
): MoveInsight | null {
  const played = playUci(pos, uci);
  if (!played) return null;
  const { move, after } = played;
  const mover = move.color;
  const enemy = opposite(mover);
  const listener = opts.listener ?? mover;
  const mine = owner(mover, listener);
  const theirs = owner(enemy, listener);
  const fromIdx = toIndex(move.from);
  const toIdx = toIndex(move.to);
  const isMate = after.chess.isCheckmate();
  const isCheck = after.chess.inCheck();
  const isCastle = move.isKingsideCastle() || move.isQueensideCastle();
  const phase = gamePhase(pos);
  const themes: Theme[] = [];

  // Material won/lost on the spot.
  let materialGain: number;
  if (move.isEnPassant()) materialGain = 1;
  else if (isCastle) materialGain = 0;
  else materialGain = seeMove(pos.board, fromIdx, toIdx);

  // --- Mates.
  if (isMate) {
    themes.push(theme("checkmate", "delivers checkmate", "delivering checkmate", [move.to]));
  } else if (opts.mateIn && opts.mateIn > 0) {
    const n = opts.mateIn;
    themes.push(
      theme("forced-mate", `starts a forced mate in ${n}`, `starting a forced mate in ${n}`),
    );
  }

  const opponentMate = isMate ? null : findMateInOne(after);
  if (opponentMate) {
    themes.push(
      theme(
        "allows-mate",
        `allows ${opponentMate.san}, which is checkmate`,
        `allowing ${opponentMate.san}, which is checkmate`,
        [opponentMate.uci.slice(2, 4)],
        false,
      ),
    );
  }

  // --- Promotion.
  if (move.promotion) {
    const p = pieceName(move.promotion);
    themes.push(
      theme("promotion", `promotes to ${withArticle(p)}`, `promoting to ${withArticle(p)}`, [
        move.to,
      ]),
    );
  }

  // --- Fork.
  const fork = isMate ? null : forkAt(after.board, move.to);
  if (fork) {
    const what = targetsPhrase(fork.targets, listener);
    themes.push(
      theme(
        "fork",
        `forks ${what}`,
        `forking ${what}`,
        fork.targets.map((t) => t.square),
      ),
    );
  }

  // --- Discovered attacks.
  const discovered = isMate
    ? []
    : findDiscoveredAttacks(pos.board, after.board, move.from, move.to);
  const discCheck = discovered.find((d) => d.check);
  if (discCheck) {
    const double = isMovedPieceChecking(after, toIdx);
    themes.push(
      double
        ? theme("discovered-check", "delivers a double check", "delivering a double check", [
            discCheck.target.square,
          ])
        : theme(
            "discovered-check",
            `unleashes a discovered check from ${nameRef(discCheck.attacker, listener, false)}`,
            `unleashing a discovered check from ${nameRef(discCheck.attacker, listener, false)}`,
            [discCheck.attacker.square, discCheck.target.square],
          ),
    );
  } else if (discovered[0]) {
    const d = discovered[0];
    const target = nameRef(d.target, listener);
    themes.push(
      theme(
        "discovered-attack",
        `uncovers an attack on ${target}`,
        `uncovering an attack on ${target}`,
        [d.attacker.square, d.target.square],
      ),
    );
  }

  // --- Pins & skewers newly created.
  if (!isMate) {
    const existing = new Set(findLineTactics(pos.board, mover).map(lineKey));
    const fresh = findLineTactics(after.board, mover).filter((t) => !existing.has(lineKey(t)));
    fresh.sort(
      (a, b) => Number(b.attacker.square === move.to) - Number(a.attacker.square === move.to),
    );
    const skewer = fresh.find((t) => t.kind === "skewer");
    const pin = fresh.find((t) => t.kind === "pin");
    if (skewer) {
      const front = nameRef(skewer.front, listener, false);
      const back = pieceName(skewer.back.type);
      themes.push(
        theme(
          "skewer",
          `skewers ${front}, with the ${back} behind it`,
          `skewering ${front} against the ${back} behind it`,
          [skewer.front.square, skewer.back.square],
        ),
      );
    }
    if (pin) {
      const front = nameRef(pin.front, listener, false);
      const back =
        pin.back.color === listener
          ? `your ${pieceName(pin.back.type)}`
          : `the ${pieceName(pin.back.type)}`;
      themes.push(
        theme("pin", `pins ${front} to ${back}`, `pinning ${front} to ${back}`, [
          pin.front.square,
          pin.back.square,
        ]),
      );
    }
  }

  // --- Captures, trades, sacrifices.
  const capturedType = move.captured;
  if (capturedType && materialGain > 0 && !move.promotion) {
    const capVal = PIECE_VALUE[capturedType];
    let what: string;
    if (capturedType === "r" && (move.piece === "n" || move.piece === "b") && materialGain === 2) {
      what = "the exchange";
    } else if (materialGain >= capVal) {
      what =
        enemy === listener && listener !== mover
          ? `your ${pieceName(capturedType)}`
          : withArticle(pieceName(capturedType));
    } else {
      what = `${theirs} ${pieceName(capturedType)} for ${mine} ${pieceName(move.piece)}`;
    }
    themes.push(theme("wins-material", `wins ${what}`, `winning ${what}`, [move.to]));
  } else if (capturedType && materialGain === 0) {
    const verb =
      capturedType === move.piece
        ? `trades ${pieceName(move.piece, true)}`
        : `exchanges ${mine} ${pieceName(move.piece)} for ${theirs} ${pieceName(capturedType)}`;
    themes.push(
      theme(
        "trade",
        verb,
        verb.replace(/^(trades|exchanges)/, (m) => (m === "trades" ? "trading" : "exchanging")),
        [move.to],
      ),
    );
  }

  if (materialGain < 0 && !isMate) {
    const lost = nameRef(
      { square: move.to, type: move.promotion ?? move.piece, color: mover },
      listener,
      false,
    );
    if (opts.engineApproves) {
      themes.push(theme("sacrifice", `sacrifices ${lost}`, `sacrificing ${lost}`, [move.to]));
    } else {
      themes.push(
        theme(
          "hangs-piece",
          `puts ${lost} where it can be taken`,
          `putting ${lost} where it can be taken`,
          [move.to],
          false,
        ),
      );
    }
  }

  // --- Other loose pieces left behind (only when the engine hasn't vouched for the move).
  if (!opts.engineApproves && !isMate) {
    const loose = findHangingPieces(after.board, mover).filter((h) => h.square !== move.to);
    const worst = loose[0];
    if (worst && !themes.some((t) => t.id === "hangs-piece")) {
      const name = nameRef(worst, listener);
      themes.push(
        theme(
          "hangs-piece",
          `leaves ${name} hanging`,
          `leaving ${name} hanging`,
          [worst.square],
          false,
        ),
      );
    }
  }

  // --- Defence: stopping mate, saving loose pieces.
  const threatBefore = findMateThreat(pos);
  if (threatBefore && !opponentMate && !isMate) {
    const sq = threatBefore.uci.slice(2, 4);
    themes.push(
      theme("stops-mate", `stops the mate threat on ${sq}`, `stopping the mate threat on ${sq}`, [
        sq,
      ]),
    );
  }
  const hangingBefore = findHangingPieces(pos.board, mover);
  if (hangingBefore.length > 0 && !isMate) {
    const stillHanging = new Set(findHangingPieces(after.board, mover).map((h) => h.square));
    const saved = hangingBefore.find((h) => {
      const now = h.square === move.from ? move.to : h.square;
      if (h.square !== move.from && after.board[toIndex(h.square)]?.type !== h.type) return false;
      return !stillHanging.has(now);
    });
    if (saved && saved.loss >= 2 && !(capturedType && materialGain > 0)) {
      const name = nameRef(saved, listener, false);
      themes.push(theme("saves-piece", `saves ${name}`, `saving ${name}`, [saved.square]));
    }
  }

  // --- New threats against the opponent.
  if (!isMate) {
    const mateThreat = findMateThreat(after);
    if (mateThreat) {
      const sq = mateThreat.uci.slice(2, 4);
      themes.push(
        theme("mate-threat", `threatens mate on ${sq}`, `threatening mate on ${sq}`, [sq]),
      );
    }
    const wasLoose = new Set(findHangingPieces(pos.board, enemy).map((h) => h.square));
    const nowLoose = findHangingPieces(after.board, enemy).filter(
      (h) => !wasLoose.has(h.square) && h.loss >= 2,
    );
    const target = nowLoose[0];
    if (target && !themes.some((t) => t.squares.includes(target.square) && t.id !== "trade")) {
      const name = nameRef(target, listener);
      themes.push(theme("threat", `attacks ${name}`, `attacking ${name}`, [target.square]));
    }
  }

  // --- King exposure.
  if (!isMate) {
    const ksBefore = kingSafety(pos.board, enemy);
    const ksAfter = kingSafety(after.board, enemy);
    if (ksBefore && ksAfter && ksAfter.exposed && ksAfter.danger - ksBefore.danger >= 1.5) {
      themes.push(
        theme("exposes-king", `exposes ${theirs} king`, `exposing ${theirs} king`, [ksAfter.king]),
      );
    }
  }

  if (isCheck && !isMate && !discCheck)
    themes.push(theme("check", "gives check", "giving check", [move.to]));

  // --- Quiet, positional ideas.
  if (isCastle) {
    themes.push(
      theme("castling", `castles ${mine} king to safety`, `castling ${mine} king to safety`, [
        move.to,
      ]),
    );
  }
  if (
    phase !== "endgame" &&
    (move.piece === "n" || move.piece === "b") &&
    MINOR_HOMES.has(move.from) &&
    rankOf(fromIdx) === (mover === "w" ? 0 : 7)
  ) {
    const p = pieceName(move.piece);
    themes.push(
      theme("development", `develops ${mine} ${p}`, `developing ${mine} ${p}`, [move.to]),
    );
  }
  const ownBackRankBefore = findBackRankWeakness(pos.board, mover);
  if (ownBackRankBefore && move.piece === "p" && !findBackRankWeakness(after.board, mover)) {
    themes.push(
      theme(
        "luft",
        `gives ${mine} king some breathing room`,
        `giving ${mine} king some breathing room`,
        [ownBackRankBefore.king],
      ),
    );
  }
  if (phase !== "endgame" && !isCastle && move.piece !== "k" && move.piece !== "q") {
    const now = new Set(centerSquaresControlledBy(after.board, move.to));
    const was = new Set(capturedType ? [] : centerSquaresControlledBy(pos.board, move.from));
    const gained = [...now].filter((s) => !was.has(s));
    if (move.piece === "p" && CENTER.includes(move.to)) {
      themes.push(
        theme("center", "stakes a claim in the center", "staking a claim in the center", [
          move.to,
          ...gained,
        ]),
      );
    } else if (gained.length > 0) {
      const sq = joinList(gained.slice(0, 2));
      themes.push(theme("center", `controls ${sq}`, `controlling ${sq}`, gained));
    }
  }
  if (move.piece === "r" && fileOf(fromIdx) !== fileOf(toIdx)) {
    const f = fileOf(toIdx);
    let own = false;
    let theirPawn = false;
    for (let r = 0; r < 8; r++) {
      const p = after.board[r * 8 + f];
      if (p?.type === "p") {
        if (p.color === mover) own = true;
        else theirPawn = true;
      }
    }
    if (!own) {
      const kind = theirPawn ? "half-open" : "open";
      const fl = fileName(move.to);
      themes.push(
        theme(
          "open-file",
          `puts ${mine} rook on the ${kind} ${fl}`,
          `putting ${mine} rook on the ${kind} ${fl}`,
          [move.to],
        ),
      );
    }
  }
  if (move.piece === "p" && !move.promotion && isPassedPawn(after.board, move.to)) {
    const rel = mover === "w" ? rankOf(toIdx) + 1 : 8 - rankOf(toIdx);
    if (rel >= 5) {
      themes.push(
        theme("passed-pawn", `pushes ${mine} passed pawn`, `pushing ${mine} passed pawn`, [
          move.to,
        ]),
      );
    }
  }

  // --- Winning sequences the engine sees beyond the first move.
  if (opts.continuation && opts.continuation.length > 0 && !isMate && !opts.mateIn) {
    const swing = pvMaterialSwing(pos, [uci, ...opts.continuation], mover);
    const alreadyCounted = Math.max(0, materialGain);
    const sacIdx = themes.findIndex((t) => t.id === "sacrifice");
    if (sacIdx >= 0 && swing >= 1) {
      // A sacrifice that pays off: describe it as one idea, not two.
      const lost = themes[sacIdx]!.verb.replace(/^sacrifices /, "");
      const what = materialWords(swing);
      themes.splice(
        sacIdx,
        1,
        theme(
          "combination",
          `sacrifices ${lost} and comes out ${what} ahead`,
          `sacrificing ${lost} to come out ${what} ahead`,
          [move.to],
        ),
      );
    } else if (
      swing >= 2 &&
      swing > alreadyCounted &&
      !themes.some((t) => t.id === "wins-material" || t.id === "fork")
    ) {
      const what = materialWords(swing);
      themes.push(
        theme(
          "combination",
          `starts a sequence that wins ${what}`,
          `starting a sequence that wins ${what}`,
        ),
      );
    }
  }

  themes.sort((a, b) => THEME_PRIORITY.indexOf(a.id) - THEME_PRIORITY.indexOf(b.id));

  return {
    uci,
    san: move.san,
    color: mover,
    piece: move.piece,
    from: move.from,
    to: move.to,
    ...(capturedType ? { captured: capturedType } : {}),
    ...(move.promotion ? { promotion: move.promotion } : {}),
    before: pos,
    after,
    isCheck,
    isMate,
    isCastle,
    materialGain,
    themes,
  };
}

/** Does the piece that just moved (on `toIdx`) itself attack the enemy king? */
function isMovedPieceChecking(after: Position, toIdx: number): boolean {
  const piece = after.board[toIdx];
  if (!piece) return false;
  const king = findKing(after.board, opposite(piece.color));
  return king >= 0 && attacksFrom(after.board, toIdx).includes(king);
}

/** Convenience: analyse from a FEN. */
export function analyzeMoveFen(
  fen: string,
  uci: string,
  opts?: AnalyzeMoveOptions,
): MoveInsight | null {
  return analyzeMove(fromFen(fen), uci, opts);
}
