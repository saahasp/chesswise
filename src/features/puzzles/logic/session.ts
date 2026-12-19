/**
 * Pure puzzle-session state machine. The page owns the timers (setup animation delay,
 * opponent reply delay, solution playback) and side effects (rating, persistence); this
 * reducer only decides what the board shows and what each action means.
 */
import type { Color } from "@/components/board/types";
import type { Puzzle } from "../data/types";
import { applyUci, opposite, sideToMove } from "./chess";

export type SessionStatus =
  /** Initial position shown; the opponent's setup move is about to be played. */
  | "setup"
  /** Player to move. */
  | "player"
  /** Player's correct move is on the board; opponent's reply is pending. */
  | "opponent"
  /** Puzzle finished by the player. */
  | "solved"
  /** Solution is being played out move by move. */
  | "revealing"
  /** Solution fully shown. */
  | "revealed";

export type Outcome = "solved" | "failed";

export interface PlayedMove {
  san: string;
  uci: string;
  by: "player" | "opponent";
}

export interface Feedback {
  kind: "correct" | "wrong";
  from: string;
  to: string;
  /** Monotonic counter so identical consecutive feedback still re-triggers animations. */
  seq: number;
}

export interface SessionState {
  puzzle: Puzzle;
  playerColor: Color;
  /** Index into puzzle.moves of the next move to be played. */
  ply: number;
  fen: string;
  lastMove: { from: string; to: string } | null;
  status: SessionStatus;
  played: PlayedMove[];
  feedback: Feedback | null;
  mistakes: number;
  hintsUsed: number;
  /**
   * The first decisive rated result, set once and never changed afterwards:
   * "failed" on the first wrong move / hint / reveal, "solved" on a clean solve.
   */
  outcome: Outcome | null;
}

export type SessionAction =
  | { type: "load"; puzzle: Puzzle }
  | { type: "setupDone" }
  | { type: "move"; uci: string }
  | { type: "opponentReply" }
  | { type: "hint" }
  | { type: "reveal" }
  | { type: "revealStep" }
  | { type: "retry" }
  | { type: "clearFeedback" };

export function createSession(puzzle: Puzzle): SessionState {
  return {
    puzzle,
    playerColor: opposite(sideToMove(puzzle.fen)),
    ply: 0,
    fen: puzzle.fen,
    lastMove: null,
    status: "setup",
    played: [],
    feedback: null,
    mistakes: 0,
    hintsUsed: 0,
    outcome: null,
  };
}

/** Expected next player move (UCI), or null if it isn't the player's turn. */
export function expectedMove(s: SessionState): string | null {
  return s.status === "player" ? (s.puzzle.moves[s.ply] ?? null) : null;
}

/** Number of player moves in the puzzle. */
export function playerMoveCount(p: Puzzle): number {
  return Math.floor(p.moves.length / 2);
}

/** Number of player moves already completed. */
export function playerMovesDone(s: SessionState): number {
  return s.played.filter((m) => m.by === "player").length;
}

function playScripted(s: SessionState, by: PlayedMove["by"]): SessionState {
  const uci = s.puzzle.moves[s.ply];
  const applied = uci ? applyUci(s.fen, uci) : null;
  if (!applied) return s;
  return {
    ...s,
    fen: applied.fen,
    lastMove: { from: applied.from, to: applied.to },
    ply: s.ply + 1,
    played: [...s.played, { san: applied.san, uci: applied.uci, by }],
  };
}

export function sessionReducer(s: SessionState, a: SessionAction): SessionState {
  switch (a.type) {
    case "load":
      return createSession(a.puzzle);

    case "setupDone":
      if (s.status !== "setup") return s;
      return { ...playScripted(s, "opponent"), status: "player" };

    case "move": {
      if (s.status !== "player") return s;
      const expected = s.puzzle.moves[s.ply];
      const applied = applyUci(s.fen, a.uci);
      if (!applied || !expected) return s;
      const seq = (s.feedback?.seq ?? 0) + 1;
      // Any checkmate is a full solution, even if it differs from the stored line.
      const correct = applied.uci === expected || applied.checkmate;
      if (!correct) {
        return {
          ...s,
          mistakes: s.mistakes + 1,
          outcome: s.outcome ?? "failed",
          feedback: { kind: "wrong", from: applied.from, to: applied.to, seq },
        };
      }
      const nextPly = s.ply + 1;
      const done = applied.checkmate || nextPly >= s.puzzle.moves.length;
      return {
        ...s,
        fen: applied.fen,
        lastMove: { from: applied.from, to: applied.to },
        ply: nextPly,
        played: [...s.played, { san: applied.san, uci: applied.uci, by: "player" }],
        status: done ? "solved" : "opponent",
        outcome: done ? (s.outcome ?? "solved") : s.outcome,
        feedback: { kind: "correct", from: applied.from, to: applied.to, seq },
      };
    }

    case "opponentReply": {
      if (s.status !== "opponent") return s;
      const next = playScripted(s, "opponent");
      return { ...next, status: next.ply >= s.puzzle.moves.length ? "solved" : "player" };
    }

    case "hint":
      if (s.status !== "player") return s;
      return { ...s, hintsUsed: s.hintsUsed + 1, outcome: s.outcome ?? "failed" };

    case "reveal":
      if (s.status !== "player" && s.status !== "opponent") return s;
      return { ...s, status: "revealing", outcome: s.outcome ?? "failed", feedback: null };

    case "revealStep": {
      if (s.status !== "revealing") return s;
      const by: PlayedMove["by"] = s.ply % 2 === 1 ? "player" : "opponent";
      const next = playScripted(s, by);
      if (next === s) return { ...s, status: "revealed" };
      return { ...next, status: next.ply >= s.puzzle.moves.length ? "revealed" : "revealing" };
    }

    case "retry": {
      // Replay from the start for practice. The original outcome is kept (already rated).
      const fresh = createSession(s.puzzle);
      return { ...fresh, outcome: s.outcome, mistakes: s.mistakes, hintsUsed: s.hintsUsed };
    }

    case "clearFeedback":
      return s.feedback ? { ...s, feedback: null } : s;
  }
}
