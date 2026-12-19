/**
 * Forgiving PGN / FEN / move-list parser for the review page.
 *
 * Accepts: full PGN (headers, comments, variations, NAGs, annotation glyphs, multiple games —
 * the first is used), bare move lists ("1.e4 e5 2.Nf3"), figurine notation, "0-0" castling,
 * and plain FEN strings. Comments and variations are stripped; only the main line is reviewed.
 */
import { Chess, validateFen } from "chess.js";
import { buildTimeline, IllegalMoveError, START_FEN, type Timeline } from "./timeline";

export type GameResult = "1-0" | "0-1" | "1/2-1/2" | "*";

export interface ParsedGame {
  kind: "pgn" | "fen";
  headers: Record<string, string>;
  result: GameResult;
  timeline: Timeline;
}

export type ParseOutcome = { ok: true; game: ParsedGame } | { ok: false; error: string };

const HEADER_RE = /^\s*\[\s*([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]\s*$/;
const RESULT_RE = /^(1-0|0-1|1\/2-1\/2|½-½|\*)$/;
const FIGURINES: Record<string, string> = {
  "♔": "K", "♕": "Q", "♖": "R", "♗": "B", "♘": "N", "♙": "",
  "♚": "K", "♛": "Q", "♜": "R", "♝": "B", "♞": "N", "♟": "",
};

/** Heuristic: does this text look like a FEN rather than a PGN? */
export function looksLikeFen(text: string): boolean {
  return /^\s*[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7}\s+[wb]\b/.test(text);
}

/** Completes a FEN that omits trailing fields (castling, ep, clocks). */
export function normalizeFen(raw: string): string {
  const parts = raw.trim().split(/\s+/);
  const defaults = ["", "w", "-", "-", "0", "1"];
  for (let i = parts.length; i < 6; i++) parts.push(defaults[i]);
  return parts.slice(0, 6).join(" ");
}

export function parseFen(raw: string): ParseOutcome {
  const fen = normalizeFen(raw);
  const v = validateFen(fen);
  if (!v.ok) return { ok: false, error: `That FEN isn't valid: ${friendlyFenError(v.error)}` };
  try {
    new Chess(fen);
  } catch (e) {
    return { ok: false, error: `That FEN isn't valid: ${friendlyFenError((e as Error).message)}` };
  }
  return {
    ok: true,
    game: { kind: "fen", headers: { FEN: fen, SetUp: "1" }, result: "*", timeline: buildTimeline(fen, []) },
  };
}

function friendlyFenError(msg: string | undefined): string {
  if (!msg) return "it could not be read.";
  const cleaned = msg.replace(/^Invalid FEN:\s*/i, "");
  return cleaned.charAt(0).toLowerCase() + cleaned.slice(1).replace(/\.?$/, ".");
}

/** Splits a (possibly multi-game) PGN and returns header lines + movetext of the first game. */
export function splitFirstGame(text: string): { headers: Record<string, string>; movetext: string } {
  const headers: Record<string, string> = {};
  const moveLines: string[] = [];
  let seenMoves = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("%")) continue; // PGN escape mechanism
    const h = HEADER_RE.exec(line);
    if (h) {
      if (seenMoves) break; // next game begins
      headers[h[1]] = h[2].replace(/\\(["\\])/g, "$1");
      continue;
    }
    if (line.trim()) seenMoves = true;
    moveLines.push(line);
  }
  return { headers, movetext: moveLines.join("\n") };
}

/** Removes comments, variations, NAGs and other non-move tokens. Returns SAN tokens + result. */
export function tokenizeMovetext(movetext: string): { sans: string[]; result: GameResult | null } {
  let out = "";
  let depth = 0;
  for (let i = 0; i < movetext.length; i++) {
    const ch = movetext[i];
    if (ch === "{") {
      const end = movetext.indexOf("}", i + 1);
      i = end === -1 ? movetext.length : end;
      out += " ";
      continue;
    }
    if (ch === ";") {
      const end = movetext.indexOf("\n", i + 1);
      i = end === -1 ? movetext.length : end;
      out += " ";
      continue;
    }
    if (ch === "(") {
      depth++;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      out += " ";
      continue;
    }
    if (depth === 0) out += ch;
  }

  let result: GameResult | null = null;
  const sans: string[] = [];
  const raw = out
    .replace(/\$\d+/g, " ")
    .replace(/[♔♕♖♗♘♙♚♛♜♝♞♟]/g, (c) => FIGURINES[c] ?? c)
    // detach move numbers glued to moves: "1.e4", "12...Nf6", "3…Bb5"
    .replace(/(\d+)\s*(\.{1,3}|…)/g, " $1$2 ")
    .split(/\s+/);

  for (let tok of raw) {
    if (!tok) continue;
    if (RESULT_RE.test(tok)) {
      result = tok === "½-½" ? "1/2-1/2" : (tok as GameResult);
      continue;
    }
    if (/^\d+(\.{1,3}|…)?$/.test(tok) || /^(\.{1,3}|…)$/.test(tok)) continue;
    tok = tok
      .replace(/[!?]+$/, "")
      .replace(/^0-0-0/, "O-O-O")
      .replace(/^0-0/, "O-O")
      .replace(/^o-o-o/, "O-O-O")
      .replace(/^o-o/, "O-O")
      .replace(/ep$|e\.p\.$/, "")
      .replace(/^([a-h](?:x[a-h])?[18])([QRBN])/, "$1=$2");
    if (!tok) continue;
    sans.push(tok);
  }
  return { sans, result };
}

/** Parses PGN text. */
export function parsePgn(text: string): ParseOutcome {
  const { headers, movetext } = splitFirstGame(text);
  const { sans, result: tokResult } = tokenizeMovetext(movetext);

  for (const s of sans) {
    if (s === "--" || s === "Z0" || s === "0000") {
      return { ok: false, error: "This PGN contains a null move (\"--\"), which can't be reviewed." };
    }
  }

  let startFen = START_FEN;
  if (headers.FEN) {
    const f = parseFen(headers.FEN);
    if (!f.ok) return { ok: false, error: `The PGN's [FEN] header is invalid. ${f.error}` };
    startFen = f.game.timeline.startFen;
  }

  if (sans.length === 0 && !headers.FEN) {
    return {
      ok: false,
      error: Object.keys(headers).length
        ? "Found PGN headers but no moves. Paste the full game, including the move list."
        : "Couldn't find any chess moves. Paste a PGN (e.g. “1. e4 e5 2. Nf3”) or a FEN.",
    };
  }

  let timeline: Timeline;
  try {
    timeline = buildTimeline(startFen, sans);
  } catch (e) {
    if (e instanceof IllegalMoveError) {
      const hint = e.ply === 0 && !headers.FEN ? " If the game starts from a custom position, include a [FEN] header." : "";
      return { ok: false, error: `Move ${e.message}${hint}` };
    }
    return { ok: false, error: "That PGN couldn't be read." };
  }

  const headerResult = headers.Result && RESULT_RE.test(headers.Result) ? (headers.Result as GameResult) : null;
  const result = headerResult ?? tokResult ?? "*";
  return { ok: true, game: { kind: "pgn", headers, result, timeline } };
}

/** Entry point: detects FEN vs PGN and parses accordingly. */
export function parseGameInput(input: string): ParseOutcome {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!text) return { ok: false, error: "Paste a PGN or FEN first." };
  if (text.length > 1_000_000) return { ok: false, error: "That file is too large to be a single game." };
  if (looksLikeFen(text) && !text.includes("\n")) return parseFen(text);
  if (looksLikeFen(text)) {
    // A FEN followed by moves — treat as a PGN starting from that position.
    const [first, ...rest] = text.split("\n");
    return parsePgn(`[FEN "${normalizeFen(first)}"]\n\n${rest.join("\n")}`);
  }
  return parsePgn(text);
}

/** Reconstructs a clean PGN (headers + main line) for copying. */
export function toPgn(game: Pick<ParsedGame, "headers" | "result" | "timeline">): string {
  const chess = new Chess(game.timeline.startFen);
  for (const [k, v] of Object.entries(game.headers)) chess.setHeader(k, v);
  if (game.timeline.startFen !== START_FEN) {
    chess.setHeader("SetUp", "1");
    chess.setHeader("FEN", game.timeline.startFen);
  }
  for (const m of game.timeline.moves) chess.move(m.san);
  chess.setHeader("Result", game.result);
  return chess.pgn({ maxWidth: 80 });
}
