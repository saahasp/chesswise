import type { Color } from "@/components/board/types";
import type { GameRecord } from "@/lib/progress";
import type { GameSource, LoadedGame } from "./navigation";
import { parseGameInput, type ParsedGame, type ParseOutcome } from "./pgn";
import { emptyTimeline } from "./timeline";

/** Small, stable string hash (FNV-1a) used for game ids. */
export function hashString(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Guess the reviewer's side: ChessWise games label the human "You". */
export function inferOrientation(headers: Record<string, string>): Color {
  if (headers.Black?.trim().toLowerCase() === "you") return "b";
  return "w";
}

export function toLoadedGame(
  parsed: ParsedGame,
  source: GameSource,
  opts: { orientation?: Color; recordId?: string } = {},
): LoadedGame {
  const { timeline } = parsed;
  return {
    id: hashString(`${source}|${timeline.startFen}|${timeline.moves.map((m) => m.uci).join(" ")}`),
    source,
    headers: parsed.headers,
    result: parsed.result,
    timeline,
    editable: parsed.kind === "fen" || timeline.moves.length === 0,
    orientation: opts.orientation ?? inferOrientation(parsed.headers),
    recordId: opts.recordId,
  };
}

export function emptyBoardGame(): LoadedGame {
  return {
    id: "board",
    source: "board",
    headers: {},
    result: "*",
    timeline: emptyTimeline(),
    editable: true,
    orientation: "w",
  };
}

export type LoadOutcome = { ok: true; game: LoadedGame } | { ok: false; error: string };

export function loadFromText(
  text: string,
  source: GameSource,
  opts: { orientation?: Color; recordId?: string } = {},
): LoadOutcome {
  const r: ParseOutcome = parseGameInput(text);
  return r.ok ? { ok: true, game: toLoadedGame(r.game, source, opts) } : r;
}

export function loadFromRecord(record: GameRecord): LoadOutcome {
  return loadFromText(record.pgn, "recent", { orientation: record.playerColor, recordId: record.id });
}

/**
 * Initial game from router state ({ pgn, fen, playerColor }) or `?fen=` / `?pgn=` search params.
 */
export function loadFromLocation(
  state: unknown,
  search: URLSearchParams,
  games: readonly GameRecord[],
): LoadOutcome | null {
  const s = (state && typeof state === "object" ? state : {}) as { pgn?: unknown; fen?: unknown; playerColor?: unknown };
  const color = s.playerColor === "w" || s.playerColor === "b" ? s.playerColor : undefined;
  if (typeof s.pgn === "string" && s.pgn.trim()) {
    const record = games.find((g) => g.pgn === s.pgn);
    return loadFromText(s.pgn, "play", { orientation: color ?? record?.playerColor, recordId: record?.id });
  }
  if (typeof s.fen === "string" && s.fen.trim()) return loadFromText(s.fen, "fen", { orientation: color });
  const fen = search.get("fen");
  if (fen) return loadFromText(fen, "fen");
  const pgn = search.get("pgn");
  if (pgn) return loadFromText(pgn, "pgn");
  return null;
}
