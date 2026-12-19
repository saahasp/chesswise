import type { StudyLine, StudyLineSource, StudyOpening, StudyOpeningSource } from "./types";

/**
 * Parse an authored line like `e4 e5 Nf3 {Attacks e5.} Nc6` into moves + per-move comments.
 * Move numbers ("1.", "1...") are tolerated and ignored.
 */
export function parseLine(pgn: string): { moves: string[]; comments: (string | undefined)[] } {
  const moves: string[] = [];
  const comments: (string | undefined)[] = [];
  const re = /\{([^}]*)\}|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pgn))) {
    if (m[1] !== undefined) {
      const text = m[1].trim();
      if (moves.length === 0 || !text) continue;
      const i = moves.length - 1;
      comments[i] = comments[i] ? `${comments[i]} ${text}` : text;
      continue;
    }
    const token = m[2].replace(/^\d+\.(\.\.)?/, "");
    if (!token) continue;
    moves.push(token);
    comments.push(undefined);
  }
  return { moves, comments };
}

export function buildLine(openingId: string, index: number, src: StudyLineSource): StudyLine {
  const { moves, comments } = parseLine(src.pgn);
  return { key: `${openingId}/${index}`, name: src.name, moves, comments };
}

export function buildOpening(src: StudyOpeningSource): StudyOpening {
  const lines = src.lines.map((l, i) => buildLine(src.id, i, l));
  return { ...src, lines, firstMove: lines[0]?.moves[0] ?? "" };
}
