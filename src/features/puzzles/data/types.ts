/**
 * Puzzle data model.
 *
 * MOVE CONVENTION (same as the Lichess puzzle database):
 *   - `fen` is the position BEFORE the opponent's last move.
 *   - `moves[0]` is that opponent "setup" move. The trainer animates it, after which the
 *     player is to move. The player therefore plays the side that is NOT to move in `fen`.
 *   - `moves[1]`, `moves[3]`, … are the player's moves; `moves[2]`, `moves[4]`, … are the
 *     opponent's forced/best replies, auto-played by the trainer.
 *   - All moves are UCI (`e2e4`, promotion as `e7e8q`).
 */
export const PUZZLE_THEMES = [
  "mate",
  "mateIn1",
  "mateIn2",
  "mateIn3",
  "mateIn4",
  "backRank",
  "smotheredMate",
  "fork",
  "pin",
  "skewer",
  "discoveredAttack",
  "doubleCheck",
  "hangingPiece",
  "sacrifice",
  "deflection",
  "attraction",
  "clearance",
  "interference",
  "intermezzo",
  "xRayAttack",
  "quietMove",
  "defensiveMove",
  "zugzwang",
  "promotion",
  "advancedPawn",
  "kingsideAttack",
  "queensideAttack",
  "exposedKing",
  "opening",
  "middlegame",
  "endgame",
  "rookEndgame",
  "pawnEndgame",
  "queenEndgame",
  "crushing",
  "advantage",
  "oneMove",
  "short",
  "long",
  "veryLong",
] as const;

export type PuzzleTheme = (typeof PUZZLE_THEMES)[number];

export interface Puzzle {
  /** Stable id (Lichess puzzle id where applicable). */
  id: string;
  /** Position before the opponent's setup move. */
  fen: string;
  /** UCI moves: [opponentSetup, player, opponent, player, …]. Always even length ≥ 2. */
  moves: string[];
  /** Glicko-style difficulty rating. */
  rating: number;
  themes: PuzzleTheme[];
  title?: string;
}

export interface ThemeInfo {
  label: string;
  /** Short coaching nudge used as the first hint when the engine is unavailable. */
  hint: string;
  group: "mates" | "tactics" | "strategy" | "phases" | "length";
}

export const THEME_INFO: Record<PuzzleTheme, ThemeInfo> = {
  mate: { label: "Checkmate", hint: "There is a forced checkmate here. Start with checks.", group: "mates" },
  mateIn1: { label: "Mate in 1", hint: "One move ends the game. Which checks are available?", group: "mates" },
  mateIn2: { label: "Mate in 2", hint: "Checkmate in two. A forcing first move leaves the king no escape.", group: "mates" },
  mateIn3: { label: "Mate in 3", hint: "Checkmate in three. Look at every check and keep the king boxed in.", group: "mates" },
  mateIn4: { label: "Mate in 4+", hint: "A long forced mate. Each move should be a check or a killer threat.", group: "mates" },
  backRank: { label: "Back rank", hint: "The enemy king is stuck behind its own pawns. Look at the back rank.", group: "mates" },
  smotheredMate: { label: "Smothered mate", hint: "The king is boxed in by its own pieces. A knight check could be fatal.", group: "mates" },
  fork: { label: "Fork", hint: "Find one piece that can hit two targets at the same time.", group: "tactics" },
  pin: { label: "Pin", hint: "Something can't move without exposing a more valuable piece behind it.", group: "tactics" },
  skewer: { label: "Skewer", hint: "Attack a valuable piece that has something less valuable lined up behind it.", group: "tactics" },
  discoveredAttack: { label: "Discovered attack", hint: "Move one piece out of the way to unleash the one behind it.", group: "tactics" },
  doubleCheck: { label: "Double check", hint: "Two pieces can give check at once. Only the king can respond.", group: "tactics" },
  hangingPiece: { label: "Hanging piece", hint: "Something is left undefended. Count the attackers and defenders.", group: "tactics" },
  sacrifice: { label: "Sacrifice", hint: "Giving up material may be the strongest move here.", group: "tactics" },
  deflection: { label: "Deflection", hint: "Lure a defender away from the job it is doing.", group: "tactics" },
  attraction: { label: "Attraction", hint: "Drag an enemy piece, often the king, onto a bad square.", group: "tactics" },
  clearance: { label: "Clearance", hint: "Clear a square or line so another piece can use it.", group: "tactics" },
  interference: { label: "Interference", hint: "Put a piece between two enemy pieces that defend each other.", group: "tactics" },
  intermezzo: { label: "In-between move", hint: "Before the obvious recapture, is there a stronger move first?", group: "tactics" },
  xRayAttack: { label: "X-ray", hint: "A piece can attack or defend straight through another piece.", group: "tactics" },
  quietMove: { label: "Quiet move", hint: "The strongest move is not a check or a capture.", group: "strategy" },
  defensiveMove: { label: "Defensive move", hint: "Handle the threat first. Find the move that holds everything together.", group: "strategy" },
  zugzwang: { label: "Zugzwang", hint: "Your opponent would love to pass. Make a move that leaves them only bad ones.", group: "strategy" },
  promotion: { label: "Promotion", hint: "A pawn is close to becoming a queen. Clear its path.", group: "strategy" },
  advancedPawn: { label: "Advanced pawn", hint: "A far-advanced pawn is the key piece in this position.", group: "strategy" },
  kingsideAttack: { label: "Kingside attack", hint: "The enemy king's shelter is weak. Go after it.", group: "strategy" },
  queensideAttack: { label: "Queenside attack", hint: "The action is on the queenside.", group: "strategy" },
  exposedKing: { label: "Exposed king", hint: "The enemy king has few defenders around it. Use forcing moves.", group: "strategy" },
  opening: { label: "Opening", hint: "Early in the game. Look for loose pieces and an exposed king.", group: "phases" },
  middlegame: { label: "Middlegame", hint: "Look for forcing moves: checks, captures and threats.", group: "phases" },
  endgame: { label: "Endgame", hint: "In the endgame, an active king and passed pawns matter most.", group: "phases" },
  rookEndgame: { label: "Rook endgame", hint: "Rooks belong active and behind passed pawns.", group: "phases" },
  pawnEndgame: { label: "Pawn endgame", hint: "Count tempi carefully. Opposition and outside passers decide these.", group: "phases" },
  queenEndgame: { label: "Queen endgame", hint: "Look for checks that pick up a piece or force a queen trade.", group: "phases" },
  crushing: { label: "Crushing", hint: "There is a move that wins decisively.", group: "length" },
  advantage: { label: "Advantage", hint: "One move gives you a clear advantage. Look for it.", group: "length" },
  oneMove: { label: "One-mover", hint: "One precise move solves this.", group: "length" },
  short: { label: "Short", hint: "A short, forcing sequence wins.", group: "length" },
  long: { label: "Long", hint: "This takes a few accurate moves. Start with the most forcing one.", group: "length" },
  veryLong: { label: "Very long", hint: "A long combination. Calculate carefully and start with forcing moves.", group: "length" },
};

/** Themes the hint system prefers (most specific first). */
export const HINT_PRIORITY: PuzzleTheme[] = [
  "smotheredMate",
  "backRank",
  "mateIn1",
  "mateIn2",
  "mateIn3",
  "mateIn4",
  "doubleCheck",
  "fork",
  "skewer",
  "pin",
  "discoveredAttack",
  "deflection",
  "attraction",
  "interference",
  "clearance",
  "intermezzo",
  "xRayAttack",
  "hangingPiece",
  "zugzwang",
  "promotion",
  "sacrifice",
  "quietMove",
  "defensiveMove",
  "advancedPawn",
  "exposedKing",
  "kingsideAttack",
  "queensideAttack",
  "pawnEndgame",
  "rookEndgame",
  "queenEndgame",
  "endgame",
  "crushing",
  "advantage",
];
