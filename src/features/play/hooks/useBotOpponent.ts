import { useEffect, useRef, useState } from "react";
import { getEngine, type BotLevel } from "@/engine";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Drives the bot: whenever it's the bot's turn on the live position, ask the shared
 * engine for a move and play it after a small, human-feeling delay.
 */
export function useBotOpponent({
  fen,
  active,
  level,
  lowTime,
  onMove,
}: {
  /** Live FEN. */
  fen: string;
  /** True when it is the bot's turn and the game is in progress. */
  active: boolean;
  level: BotLevel | undefined;
  /** Bot is short on time: skip the cosmetic delay. */
  lowTime: boolean;
  /** Play the move; return false if it was rejected (e.g. illegal). */
  onMove: (uci: string) => boolean;
}): { thinking: boolean; error: string | null; retry: () => void } {
  const [failure, setFailure] = useState<{ fen: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const onMoveRef = useRef(onMove);
  const lowTimeRef = useRef(lowTime);
  useEffect(() => {
    onMoveRef.current = onMove;
    lowTimeRef.current = lowTime;
  });

  const failed = failure?.fen === fen;

  useEffect(() => {
    if (!active || !level || failed) return;
    let cancelled = false;
    const engine = getEngine();
    const started = performance.now();
    // Humans don't reply instantly; neither should a friendly bot.
    const target = lowTimeRef.current ? 0 : 450 + Math.random() * 650;

    (async () => {
      try {
        await engine.ready();
        if (cancelled) return;
        const uci = await engine.botMove(fen, level);
        const wait = target - (performance.now() - started);
        if (wait > 0) await sleep(wait);
        if (cancelled) return;
        if (!onMoveRef.current(uci)) setFailure({ fen, message: `The engine suggested an invalid move (${uci}).` });
      } catch (err) {
        if (cancelled) return;
        setFailure({ fen, message: err instanceof Error ? err.message : String(err) });
      }
    })();

    return () => {
      cancelled = true;
      engine.stop();
    };
  }, [active, fen, level, failed, attempt]);

  return {
    thinking: active && !!level && !failed,
    error: failed ? failure.message : null,
    retry: () => {
      setFailure(null);
      setAttempt((a) => a + 1);
    },
  };
}
