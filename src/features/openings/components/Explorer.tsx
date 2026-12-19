import { useCallback, useEffect, useMemo, useState } from "react";
import { Board, type BoardArrow, type BoardMove, type Color } from "@/components/board";
import { Button } from "@/components/ui";
import { bookContinuations, lookupOpening } from "../book";
import { boardMoveToSan, moveNumberLabel, replay, sanToSquares } from "../chess";
import type { StudyOpening } from "../types";
import { MoveList } from "./MoveList";

export interface ExplorerProps {
  /** Omit for the free explorer (any moves, book recognition only). */
  opening?: StudyOpening;
}

function firstDifference(path: readonly string[], line: readonly string[]): number | undefined {
  for (let i = 0; i < path.length; i++) {
    if (i >= line.length || path[i] !== line[i]) return i;
  }
  return undefined;
}

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
}

export function Explorer({ opening }: ExplorerProps) {
  const lines = opening?.lines ?? [];
  const [lineIdx, setLineIdx] = useState<number | null>(opening ? 0 : null);
  const line = lineIdx === null ? null : (lines[lineIdx] ?? null);
  const [path, setPath] = useState<string[]>(() => line?.moves ?? []);
  const [cursor, setCursor] = useState(0);
  const [orientation, setOrientation] = useState<Color>(opening?.side ?? "w");
  const [showNext, setShowNext] = useState(true);

  const { fens, moves } = useMemo(() => replay(path), [path]);
  const safeCursor = Math.min(cursor, fens.length - 1);
  const fen = fens[safeCursor];
  const shown = useMemo(() => path.slice(0, safeCursor), [path, safeCursor]);

  const divergeAt = line ? firstDifference(path, line.moves) : undefined;
  const onLine = !!line && (divergeAt === undefined || safeCursor <= divergeAt);
  const comment = onLine && safeCursor > 0 ? line.comments[safeCursor - 1] : undefined;
  const nextLineMove = onLine && safeCursor < line.moves.length ? line.moves[safeCursor] : undefined;
  const lineFinished = onLine && safeCursor === line.moves.length;

  const match = useMemo(() => lookupOpening(shown), [shown]);
  const continuations = useMemo(() => bookContinuations(shown), [shown]);

  const arrows = useMemo<BoardArrow[]>(() => {
    if (!showNext || !nextLineMove) return [];
    const sq = sanToSquares(fen, nextLineMove);
    return sq ? [{ ...sq, color: "blue" }] : [];
  }, [showNext, nextLineMove, fen]);

  const lastMove = safeCursor > 0 ? moves[safeCursor - 1] : null;

  const play = useCallback(
    (san: string) => {
      if (path[safeCursor] === san) {
        setCursor(safeCursor + 1);
        return;
      }
      setPath([...path.slice(0, safeCursor), san]);
      setCursor(safeCursor + 1);
    },
    [path, safeCursor],
  );

  const onMove = (m: BoardMove) => {
    const san = boardMoveToSan(fen, m);
    if (!san) return false;
    play(san);
  };

  const selectLine = (i: number) => {
    setLineIdx(i);
    setPath(lines[i].moves);
    setCursor(0);
  };

  const backToLine = () => {
    if (!line) return;
    setPath(line.moves);
    setCursor(Math.min(safeCursor, divergeAt ?? safeCursor));
  };

  const reset = () => {
    setPath(line?.moves ?? []);
    setCursor(0);
  };

  const total = path.length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The board uses arrow keys for its own square navigation; leave those alone.
      if (e.defaultPrevented || isTypingTarget(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('[role="grid"]')) return;
      let handled = true;
      if (e.key === "ArrowLeft") setCursor((c) => Math.max(0, Math.min(c, total) - 1));
      else if (e.key === "ArrowRight") setCursor((c) => Math.min(total, c + 1));
      else if (e.key === "Home") setCursor(0);
      else if (e.key === "End") setCursor(total);
      else handled = false;
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total]);

  const lastSan = safeCursor > 0 ? path[safeCursor - 1] : null;

  return (
    <div className="op-study">
      <div className="op-board-col">
        <div className="op-board-frame">
          <Board
            fen={fen}
            orientation={orientation}
            movable="both"
            onMove={onMove}
            lastMove={lastMove}
            arrows={arrows}
            ariaLabel={
              lastSan ? `Board after ${moveNumberLabel(safeCursor - 1)} ${lastSan}` : "Board at the starting position"
            }
          />
        </div>
        <div className="op-nav" role="toolbar" aria-label="Move navigation">
          <Button size="sm" variant="ghost" onClick={() => setCursor(0)} disabled={safeCursor === 0} aria-label="First move">
            «
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setCursor(safeCursor - 1)}
            disabled={safeCursor === 0}
            aria-label="Previous move"
          >
            ‹
          </Button>
          <span className="op-nav__pos mono" aria-live="polite">
            {safeCursor === 0 ? "Start" : `${moveNumberLabel(safeCursor - 1)} ${lastSan}`}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setCursor(safeCursor + 1)}
            disabled={safeCursor >= total}
            aria-label="Next move"
          >
            ›
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setCursor(total)}
            disabled={safeCursor >= total}
            aria-label="Last move"
          >
            »
          </Button>
          <span className="op-nav__spacer" />
          <Button size="sm" variant="ghost" onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}>
            Flip
          </Button>
        </div>
        <p className="op-hint-text">Tip: use ← → to step through moves, or play any move on the board.</p>
      </div>

      <div className="op-panel">
        {opening && (
          <div className="op-panel__section">
            <h2 className="op-panel__title">Lines</h2>
            <div className="op-line-tabs" role="radiogroup" aria-label="Choose a line">
              {lines.map((l, i) => (
                <button
                  key={l.key}
                  type="button"
                  role="radio"
                  aria-checked={i === lineIdx}
                  className="op-line-tab"
                  onClick={() => selectLine(i)}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="op-now" aria-live="polite">
          <span className="op-now__label">{shown.length === 0 ? "Position" : match ? "You are in" : "Position"}</span>
          {shown.length === 0 ? (
            <strong className="op-now__name">Starting position</strong>
          ) : match ? (
            <>
              <strong className="op-now__name">{match.name}</strong>
              <span className="op-now__eco mono">
                {match.eco}
                {match.plies < shown.length && <> · out of book after {match.plies} plies</>}
              </span>
            </>
          ) : (
            <strong className="op-now__name">Uncharted territory</strong>
          )}
        </div>

        {line && !onLine && (
          <div className="op-callout op-callout--info">
            <span>You have left the “{line.name}” line.</span>
            <Button size="sm" variant="secondary" onClick={backToLine}>
              Back to the line
            </Button>
          </div>
        )}

        <div className="op-panel__section">
          <div className="op-panel__row">
            <h2 className="op-panel__title">Moves</h2>
            {line && (
              <label className="op-toggle">
                <input type="checkbox" checked={showNext} onChange={(e) => setShowNext(e.target.checked)} />
                Show next move
              </label>
            )}
          </div>
          <MoveList
            moves={path}
            cursor={safeCursor}
            onSelect={setCursor}
            divergeAt={divergeAt}
            commented={line?.comments}
            emptyLabel="Make a move on the board to begin."
          />
        </div>

        <div className="op-note" aria-live="polite">
          {comment ? (
            <>
              <span className="op-note__label">Coach’s note</span>
              <p>{comment}</p>
            </>
          ) : lineFinished ? (
            <>
              <span className="op-note__label">End of line</span>
              <p>That’s the end of this line. Try it from memory in Drill mode.</p>
            </>
          ) : (
            <p className="op-note__muted">
              {line && onLine && safeCursor === 0
                ? "Step forward to walk through the line. Notes appear on key moves."
                : "No note for this move."}
            </p>
          )}
        </div>

        <div className="op-panel__section">
          <h2 className="op-panel__title">Book moves here</h2>
          {continuations.length === 0 ? (
            <p className="op-muted">
              {shown.length > 0 ? "No more book moves from this position." : "Play a first move to see continuations."}
            </p>
          ) : (
            <ul className="op-chips">
              {continuations.slice(0, 12).map((c) => (
                <li key={c.san}>
                  <button
                    type="button"
                    className={`op-chip${c.san === nextLineMove ? " is-line" : ""}`}
                    onClick={() => play(c.san)}
                    title={c.opening ? `${c.opening.eco} · ${c.opening.name}` : undefined}
                  >
                    <span className="mono">{c.san}</span>
                    {c.opening && <span className="op-chip__name">{shortName(c.opening.name)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {shown.length > 0 && (
            <Button size="sm" variant="ghost" onClick={reset} className="op-reset">
              Reset board
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** "Sicilian Defense: Najdorf Variation, English Attack" → "English Attack". */
function shortName(name: string): string {
  const variation = name.split(": ")[1];
  if (!variation) return name;
  const parts = variation.split(", ");
  return parts[parts.length - 1];
}
