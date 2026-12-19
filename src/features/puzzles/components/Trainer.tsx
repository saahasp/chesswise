import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Badge, Button } from "@/components/ui";
import { getProgress } from "@/lib/progress";
import { useProgress } from "@/lib/useProgress";
import { PUZZLES, PUZZLES_BY_ID } from "../data/puzzles";
import { THEME_INFO, type Puzzle, type PuzzleTheme } from "../data/types";
import { pickNextPuzzle } from "../logic/selection";
import type { SessionState } from "../logic/session";
import { loadHistory, recordResult, type HistoryEntry } from "../persistence";
import { usePuzzleSession } from "../usePuzzleSession";
import { useHints } from "../useHints";
import { HistoryList } from "./HistoryList";
import { RatingCard } from "./RatingCard";
import { StatusPanel } from "./StatusPanel";
import { TrainerBoard } from "./TrainerBoard";

interface Props {
  /** Restrict puzzles to a theme (theme mode). Null = rated mix. */
  theme: PuzzleTheme | null;
  /** Rendered above the trainer (e.g. the theme picker). */
  header?: ReactNode;
}

const DISPLAY_THEMES_LIMIT = 4;

function choose(theme: PuzzleTheme | null, excludeId?: string): Puzzle {
  const p = getProgress();
  const recent = loadHistory()
    .slice(0, 20)
    .map((h) => h.id);
  return (
    pickNextPuzzle(PUZZLES, {
      rating: p.puzzleRating,
      solvedIds: p.solvedPuzzleIds,
      recentIds: recent,
      theme,
      excludeId,
    }) ?? PUZZLES[0]
  );
}

function isFinished(s: SessionState) {
  return s.status === "solved" || s.status === "revealed";
}

export function Trainer({ theme, header }: Props) {
  const progress = useProgress();
  const [initial] = useState(() => choose(theme));
  const { state: session, act } = usePuzzleSession(initial);
  const [rated, setRated] = useState(true);
  const [delta, setDelta] = useState<{ value: number; seq: number } | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const { hints, latest, exhausted, loading, requestHint } = useHints(session);

  const handleOutcome = useCallback(
    (next: SessionState) => {
      const { update, history: h } = recordResult(next.puzzle, next.outcome === "solved", rated);
      setHistory(h);
      if (update) setDelta((d) => ({ value: update.delta, seq: (d?.seq ?? 0) + 1 }));
    },
    [rated],
  );

  const dispatch = useCallback(
    (action: Parameters<typeof act>[1]) => {
      const next = act(session, action);
      if (session.outcome == null && next.outcome != null) handleOutcome(next);
      return next;
    },
    [act, session, handleOutcome],
  );

  const onMove = useCallback(
    (uci: string) => {
      const next = dispatch({ type: "move", uci });
      return next.fen !== session.fen;
    },
    [dispatch, session.fen],
  );

  const loadPuzzle = useCallback(
    (puzzle: Puzzle, asRated: boolean) => {
      setRated(asRated);
      setDelta(null);
      act(session, { type: "load", puzzle });
    },
    [act, session],
  );

  const next = useCallback(() => loadPuzzle(choose(theme, session.puzzle.id), true), [loadPuzzle, theme, session.puzzle.id]);

  const onHint = useCallback(() => {
    dispatch({ type: "hint" });
    void requestHint();
  }, [dispatch, requestHint]);

  const onReveal = useCallback(() => dispatch({ type: "reveal" }), [dispatch]);

  const finished = isFinished(session);
  const canAct = session.status === "player";

  // Keyboard shortcuts: N / → for next, H for hint, R to retry a finished puzzle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if ((k === "n" || k === "arrowright") && (finished || session.outcome === "failed")) {
        e.preventDefault();
        next();
      } else if (k === "h" && canAct && !exhausted) {
        e.preventDefault();
        onHint();
      } else if (k === "r" && finished) {
        e.preventDefault();
        act(session, { type: "retry" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finished, canAct, exhausted, next, onHint, act, session]);

  const replay = (id: string) => {
    const p = PUZZLES_BY_ID.get(id);
    if (p) loadPuzzle(p, false);
  };

  const shownThemes = session.puzzle.themes.filter((t) => THEME_INFO[t].group !== "length").slice(0, DISPLAY_THEMES_LIMIT);
  const showThemes = finished || theme != null;

  return (
    <>
      {header}
      <div className="pz-layout">
      <div className="pz-main">
        <TrainerBoard
          session={session}
          onMove={onMove}
          extraHighlights={canAct ? (latest?.highlights ?? []) : []}
          arrows={canAct ? (latest?.arrows ?? []) : []}
        />
      </div>

      <aside className="pz-side">
        <RatingCard
          rating={progress.puzzleRating}
          delta={delta}
          streak={progress.puzzleStreak}
          bestStreak={progress.bestPuzzleStreak}
          solved={progress.puzzlesSolved}
          attempted={progress.puzzlesAttempted}
        />

        <StatusPanel session={session} hints={hints} hintLoading={loading} />

        <div className="pz-actions">
          {!finished && (
            <>
              <Button onClick={onHint} disabled={!canAct || exhausted || loading} aria-keyshortcuts="H">
                {hints.length === 0 ? "Hint" : exhausted ? "No more hints" : "Another hint"}
              </Button>
              <Button variant="ghost" onClick={onReveal} disabled={session.status !== "player" && session.status !== "opponent"}>
                Show solution
              </Button>
            </>
          )}
          {finished && (
            <Button variant="ghost" onClick={() => act(session, { type: "retry" })} aria-keyshortcuts="R">
              Try again
            </Button>
          )}
          {(finished || session.outcome === "failed") && (
            <Button variant="primary" onClick={next} aria-keyshortcuts="N" className="pz-actions__next">
              Next puzzle →
            </Button>
          )}
        </div>
        <p className="pz-fineprint">
          {rated
            ? "Rated: only a clean first-try solve counts as a win. Hints, wrong moves and the solution count as a miss."
            : "Replay: this attempt is not rated."}
        </p>

        <section className="pz-meta" aria-label="About this puzzle">
          <div className="pz-meta__row">
            <span className="pz-eyebrow">Puzzle</span>
            <span className="pz-mono">{finished ? session.puzzle.rating : "?"}</span>
            {!rated && <Badge tone="warning">Unrated</Badge>}
          </div>
          {showThemes && shownThemes.length > 0 && (
            <div className="pz-meta__themes">
              {shownThemes.map((t) => (
                <Badge key={t} tone={t === theme ? "accent" : "neutral"}>
                  {THEME_INFO[t].label}
                </Badge>
              ))}
            </div>
          )}
          {finished && (
            <a
              className="pz-small pz-link"
              href={`https://lichess.org/training/${session.puzzle.id}`}
              target="_blank"
              rel="noreferrer noopener"
            >
              View on Lichess
            </a>
          )}
        </section>

        <section className="pz-panel" aria-labelledby="pz-history-title">
          <h3 id="pz-history-title" className="pz-panel__title">
            Recent puzzles
          </h3>
          <HistoryList entries={history} currentId={session.puzzle.id} onSelect={replay} />
        </section>
      </aside>
      </div>
    </>
  );
}
