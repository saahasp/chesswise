/**
 * Plain-English helpers: naming pieces/squares/sides and choosing varied phrasing
 * deterministically (same position → same wording, different positions → variety).
 */
import type { Color, PieceSymbol, Square } from "./board";

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

export function pieceName(type: PieceSymbol, plural = false): string {
  const name = PIECE_NAMES[type];
  return plural ? `${name}s` : name;
}

export function colorName(color: Color): "White" | "Black" {
  return color === "w" ? "White" : "Black";
}

/**
 * Possessive for a piece owner relative to the listener: the listener's own pieces are
 * "your", anything else is "the" (or the colour name when `named` is set).
 */
export function owner(color: Color, listener: Color, named = false): string {
  if (color === listener) return "your";
  return named ? `${colorName(color)}'s` : "the";
}

/** "your knight on f3", "the bishop on b4", "Black's queen on d8" */
export function describePiece(
  type: PieceSymbol,
  color: Color,
  square: Square,
  listener: Color,
  opts: { named?: boolean; withSquare?: boolean } = {},
): string {
  const who = owner(color, listener, opts.named);
  const base = `${who} ${pieceName(type)}`;
  return opts.withSquare === false ? base : `${base} on ${square}`;
}

/** "a knight", "an ..." (no piece names start with a vowel, but keep this general). */
export function withArticle(word: string): string {
  return /^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`;
}

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
];

export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

/** "a pawn", "two pawns", "a rook" */
export function countedPiece(type: PieceSymbol, n: number): string {
  if (n === 1) return withArticle(pieceName(type));
  return `${numberWord(n)} ${pieceName(type, true)}`;
}

/** Oxford-free English list: "a", "a and b", "a, b and c". */
export function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function capitalize(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

/** Ensure the sentence ends with terminal punctuation. */
export function sentence(s: string): string {
  const t = capitalize(s.trim());
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** SAN with move-number style prefix for Black: "Nf3" / "...e6". */
export function sanFor(san: string, color: Color): string {
  return color === "b" ? `...${san}` : san;
}

/** Format a SAN line with move numbers: "12. Qh5+ Kf8 13. Qf7#" */
export function formatLine(sans: readonly string[], startColor: Color, startMove: number): string {
  const parts: string[] = [];
  let color = startColor;
  let num = startMove;
  sans.forEach((san, i) => {
    if (color === "w") parts.push(`${num}. ${san}`);
    else parts.push(i === 0 ? `${num}...${san}` : san);
    if (color === "b") num++;
    color = color === "w" ? "b" : "w";
  });
  return parts.join(" ");
}

/** FNV-1a 32-bit hash: stable, fast, good enough for picking phrasings. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministically pick one of `options` based on `key`. */
export function pick<T>(options: readonly T[], key: string): T {
  if (options.length === 0) throw new Error("pick() needs at least one option");
  return options[hashString(key) % options.length]!;
}

/** Replace {name} placeholders. Unknown placeholders are left as-is. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** "the e-file" */
export function fileName(square: Square): string {
  return `${square[0]}-file`;
}
