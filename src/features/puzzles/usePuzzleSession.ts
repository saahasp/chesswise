import { useCallback, useEffect, useReducer } from "react";
import type { Puzzle } from "./data/types";
import { createSession, sessionReducer, type SessionAction, type SessionState } from "./logic/session";

export interface SessionTiming {
  /** Pause before the opponent's setup move is played. */
  setupDelay?: number;
  /** Pause before the opponent answers a correct move. */
  replyDelay?: number;
  /** Interval between moves while the solution is played back. */
  revealDelay?: number;
  /** How long the green/red feedback flash stays on the board. */
  feedbackMs?: number;
}

const DEFAULTS: Required<SessionTiming> = { setupDelay: 650, replyDelay: 450, revealDelay: 750, feedbackMs: 900 };

/**
 * Drives a puzzle session: wraps the pure reducer with the timers that animate the
 * opponent's moves and clear feedback. `act` dispatches an action and synchronously returns
 * the resulting state so callers can react to outcomes inside the same event handler.
 */
export function usePuzzleSession(initial: Puzzle, timing: SessionTiming = {}) {
  const { setupDelay, replyDelay, revealDelay, feedbackMs } = { ...DEFAULTS, ...timing };
  const [state, dispatch] = useReducer(sessionReducer, initial, createSession);

  useEffect(() => {
    const delay =
      state.status === "setup"
        ? setupDelay
        : state.status === "opponent"
          ? replyDelay
          : state.status === "revealing"
            ? revealDelay
            : null;
    if (delay == null) return;
    const type = state.status === "setup" ? "setupDone" : state.status === "opponent" ? "opponentReply" : "revealStep";
    const t = window.setTimeout(() => dispatch({ type }), delay);
    return () => window.clearTimeout(t);
  }, [state.status, state.ply, state.puzzle, setupDelay, replyDelay, revealDelay]);

  const feedbackSeq = state.feedback?.seq;
  useEffect(() => {
    if (feedbackSeq == null) return;
    const t = window.setTimeout(() => dispatch({ type: "clearFeedback" }), feedbackMs);
    return () => window.clearTimeout(t);
  }, [feedbackSeq, feedbackMs]);

  const act = useCallback(
    (current: SessionState, action: SessionAction): SessionState => {
      const next = sessionReducer(current, action);
      dispatch(action);
      return next;
    },
    [dispatch],
  );

  return { state, act } as const;
}
