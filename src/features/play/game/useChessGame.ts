import { useCallback, useEffect, useMemo, useReducer } from "react";
import type { Color } from "@/components/board/types";
import { load, remove, save } from "@/lib/storage";
import {
  canUndo,
  createGame,
  fenAtPly,
  gameReducer,
  liveFen,
  replay,
  shownPly,
  START_FEN,
  turnOf,
} from "./gameReducer";
import type { GameAction, GameConfig, GameState } from "./types";

export const SAVED_GAME_KEY = "play:game";

type RootAction = GameAction | { type: "start"; config: GameConfig } | { type: "clear" };

export function rootReducer(state: GameState | null, action: RootAction): GameState | null {
  if (action.type === "start") return createGame(action.config);
  if (action.type === "clear") return null;
  return state ? gameReducer(state, action) : state;
}

/** Load and sanity-check a persisted game. Corrupt or foreign data is discarded. */
export function loadSavedGame(): GameState | null {
  const raw = load<GameState | null>(SAVED_GAME_KEY, null);
  if (!raw || raw.version !== 1 || !Array.isArray(raw.moves) || !raw.config) return null;
  try {
    const chess = replay(raw.moves);
    if (raw.moves.length && chess.fen() !== raw.moves[raw.moves.length - 1].fenAfter) return null;
    return { ...raw, viewPly: null };
  } catch {
    return null;
  }
}

export interface ChessGame {
  state: GameState | null;
  dispatch: (a: RootAction) => void;
  start: (config: GameConfig) => void;
  clear: () => void;
  /** Live position. */
  fen: string;
  /** Position currently on screen (may be in the past). */
  viewFen: string;
  ply: number;
  isLive: boolean;
  turn: Color;
  isPlayerTurn: boolean;
  isBotTurn: boolean;
  canUndo: boolean;
  lastMove: { from: string; to: string } | null;
}

export function useChessGame(): ChessGame {
  const [state, dispatch] = useReducer(rootReducer, null, loadSavedGame);

  useEffect(() => {
    if (state) save(SAVED_GAME_KEY, state);
    else remove(SAVED_GAME_KEY);
  }, [state]);

  const start = useCallback((config: GameConfig) => dispatch({ type: "start", config }), []);
  const clear = useCallback(() => dispatch({ type: "clear" }), []);

  const derived = useMemo(() => {
    if (!state) {
      const fen = START_FEN;
      return {
        fen,
        viewFen: fen,
        ply: 0,
        isLive: true,
        turn: "w" as Color,
        isPlayerTurn: false,
        isBotTurn: false,
        canUndo: false,
        lastMove: null,
      };
    }
    const ply = shownPly(state);
    const turn = turnOf(state);
    const playing = !state.result;
    const shownMove = ply > 0 ? state.moves[ply - 1] : null;
    return {
      fen: liveFen(state),
      viewFen: fenAtPly(state, ply),
      ply,
      isLive: state.viewPly === null,
      turn,
      isPlayerTurn: playing && turn === state.config.playerColor,
      isBotTurn: playing && turn !== state.config.playerColor,
      canUndo: canUndo(state),
      lastMove: shownMove ? { from: shownMove.from, to: shownMove.to } : null,
    };
  }, [state]);

  return { state, dispatch, start, clear, ...derived };
}
