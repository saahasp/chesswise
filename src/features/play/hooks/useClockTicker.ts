import { useEffect } from "react";

/**
 * While `running`, calls `onTick(elapsedMs)` roughly every `intervalMs` with the real
 * elapsed wall-clock time since the previous tick (robust to throttled background tabs).
 */
export function useClockTicker(running: boolean, onTick: (elapsedMs: number) => void, intervalMs = 100) {
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      onTick(now - last);
      last = now;
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [running, onTick, intervalMs]);
}
