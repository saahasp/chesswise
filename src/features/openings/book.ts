/**
 * Opening book: recognises named openings from a list of SAN moves.
 *
 * Public API (also used by the Play and Review pages):
 *   - lookupOpening(sanMoves)            → deepest named opening matching the moves, or null
 *   - isBookMove(sanMovesBefore, san)     → whether `san` keeps the game inside the book
 *   - bookContinuations(sanMoves)         → known next moves from a position (for the explorer)
 *
 * Lookup walks a move trie built once at module load (cheap: string splitting only). If the
 * exact move order is not in the book, it falls back to a position index (built lazily on first
 * use with chess.js) so that transpositions — e.g. 1.c4 Nf6 2.Nc3 e6 3.d4 Bb4 — are still named.
 */
import { Chess } from "chess.js";
import { BOOK_DATA } from "./data/book.data";

export interface OpeningMatch {
  eco: string;
  name: string;
  /** How many plies of the input sequence the match covers. */
  plies: number;
}

export interface BookEntry {
  eco: string;
  name: string;
  moves: string[];
}

export interface BookContinuation {
  san: string;
  /** Present when the position after this move has its own name in the book. */
  opening?: { eco: string; name: string };
}

interface TrieNode {
  children: Map<string, TrieNode>;
  entry?: BookEntry;
}

/** Strip check/mate marks and annotation glyphs; accept 0-0 for O-O. */
export function normalizeSan(san: string): string {
  return san
    .trim()
    .replace(/[+#?!]+$/g, "")
    .replace(/^0-0-0$/, "O-O-O")
    .replace(/^0-0$/, "O-O");
}

function parseBook(raw: string): BookEntry[] {
  const out: BookEntry[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [eco, name, moves] = trimmed.split("|");
    if (!eco || !name || !moves) continue;
    out.push({ eco, name, moves: moves.trim().split(/\s+/).map(normalizeSan) });
  }
  return out;
}

export const BOOK_ENTRIES: readonly BookEntry[] = parseBook(BOOK_DATA);

const ROOT: TrieNode = { children: new Map() };
let maxPlies = 0;
for (const entry of BOOK_ENTRIES) {
  let node = ROOT;
  for (const san of entry.moves) {
    let next = node.children.get(san);
    if (!next) {
      next = { children: new Map() };
      node.children.set(san, next);
    }
    node = next;
  }
  // First definition wins so the data file reads top-down without surprises.
  node.entry ??= entry;
  maxPlies = Math.max(maxPlies, entry.moves.length);
}

/** Deepest ply count any book line reaches. Nothing beyond this can be "book". */
export const BOOK_MAX_PLIES = maxPlies;

function walk(sanMoves: readonly string[]): TrieNode | null {
  let node: TrieNode | undefined = ROOT;
  for (const san of sanMoves) {
    node = node.children.get(normalizeSan(san));
    if (!node) return null;
  }
  return node;
}

/* ---------------- position index (lazy) ---------------- */

/** Placement + side to move + castling rights; ignores move counters and en passant. */
function positionKey(fen: string): string {
  return fen.split(" ").slice(0, 3).join(" ");
}

interface PositionIndex {
  named: Map<string, BookEntry>;
  all: Set<string>;
}
let positionIndex: PositionIndex | null = null;

function getPositionIndex(): PositionIndex {
  if (positionIndex) return positionIndex;
  const named = new Map<string, BookEntry>();
  const all = new Set<string>();
  const chess = new Chess();
  for (const entry of BOOK_ENTRIES) {
    chess.reset();
    let ok = true;
    for (const san of entry.moves) {
      try {
        chess.move(san);
      } catch {
        ok = false;
        break;
      }
      all.add(positionKey(chess.fen()));
    }
    if (ok) {
      const key = positionKey(chess.fen());
      if (!named.has(key)) named.set(key, entry);
    }
  }
  positionIndex = { named, all };
  return positionIndex;
}

/** Replay moves, returning position keys after each ply (stops at the first illegal move). */
function replayKeys(sanMoves: readonly string[], limit: number): string[] {
  const chess = new Chess();
  const keys: string[] = [];
  for (let i = 0; i < sanMoves.length && i < limit; i++) {
    try {
      chess.move(normalizeSan(sanMoves[i]));
    } catch {
      break;
    }
    keys.push(positionKey(chess.fen()));
  }
  return keys;
}

/* ---------------- public API ---------------- */

/**
 * Name the opening for a move sequence: the deepest named position reached by the moves.
 * Exact move-order matches are preferred; transpositions are recognised via the position index.
 */
export function lookupOpening(sanMoves: string[]): OpeningMatch | null {
  let best: OpeningMatch | null = null;

  let node: TrieNode | undefined = ROOT;
  for (let i = 0; i < sanMoves.length; i++) {
    node = node.children.get(normalizeSan(sanMoves[i]));
    if (!node) break;
    if (node.entry) best = { eco: node.entry.eco, name: node.entry.name, plies: i + 1 };
  }

  // Only worth replaying if the move-order walk fell short of what the moves could reach.
  const reachable = Math.min(sanMoves.length, BOOK_MAX_PLIES);
  if (!best || best.plies < reachable) {
    const { named } = getPositionIndex();
    const keys = replayKeys(sanMoves, BOOK_MAX_PLIES);
    for (let i = keys.length - 1; i >= 0; i--) {
      if (best && i + 1 <= best.plies) break;
      const entry = named.get(keys[i]);
      if (entry) {
        best = { eco: entry.eco, name: entry.name, plies: i + 1 };
        break;
      }
    }
  }
  return best;
}

/** True if playing `san` after `sanMovesBefore` reaches a position that appears in the book. */
export function isBookMove(sanMovesBefore: string[], san: string): boolean {
  const seq = [...sanMovesBefore, san];
  if (walk(seq)) return true;
  if (seq.length > BOOK_MAX_PLIES) return false;
  const keys = replayKeys(seq, BOOK_MAX_PLIES);
  if (keys.length !== seq.length) return false;
  return getPositionIndex().all.has(keys[keys.length - 1]);
}

/** Book moves that continue the given (exact) move order, most-branching lines first. */
export function bookContinuations(sanMoves: string[]): BookContinuation[] {
  const node = walk(sanMoves);
  if (!node) return [];
  const size = (n: TrieNode): number => {
    let s = n.entry ? 1 : 0;
    for (const c of n.children.values()) s += size(c);
    return s;
  };
  return [...node.children.entries()]
    .map(([san, child]) => ({
      san,
      weight: size(child),
      opening: child.entry ? { eco: child.entry.eco, name: child.entry.name } : undefined,
    }))
    .sort((a, b) => b.weight - a.weight)
    .map(({ san, opening }) => (opening ? { san, opening } : { san }));
}
