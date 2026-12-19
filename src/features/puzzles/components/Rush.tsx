import { useCallback, useEffect, useRef, useState } from "react";
import { Board } from "@/components/board";
import { Button } from "@/components/ui";
import { usePersistentState } from "@/lib/usePersistentState";
import { PUZZLES } from "../data/puzzles";
import type { Puzzle } from "../data/types";
import { pickRushPuzzle } from "../logic/selection";
import { KEYS } from "../persistence";
import { usePuzzleSession } from "../usePuzzleSession";
import { StatusPanel } from "./StatusPanel";
import { TrainerBoard } from "./TrainerBoard";

export const RUSH_DURATION_MS = 3 * 60 * 1000;
export const RUSH_STRIKES = 3;
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const FAST = { setupDelay: 320, replyDelay: 260, feedbackMs: 500 };

interface RushResult {
  id: string;
  rating: number;
  solved: boolean;
}

interface RunSummary {
  score: number;
  results: RushResult[];
  reason: "time" | "strikes" | "exhausted" | "quit";
  newBest: boolean;
}

function formatClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function RushRun({ first, onFinish }: { first: Puzzle; onFinish: (score: number, results: RushResult[], reason: RunSummary["reason"]) => void }) {
  const { state: session, act } = usePuzzleSession(first, FAST);
  const [endsAt] = useState(() => Date.now() + RUSH_DURATION_MS);
  const [now, setNow] = useState(() => Date.now());
  const [results, setResults] = useState<RushResult[]>([]);
  const [locked, setLocked] = useState(false);
  const advanceRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const resultsRef = useRef<RushResult[]>([]);

  const strikes = results.filter((r) => !r.solved).length;
  const score = results.length - strikes;
  const remaining = endsAt - now;

  const finish = useCallback(
    (res: RushResult[], reason: RunSummary["reason"]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (advanceRef.current) window.clearTimeout(advanceRef.current);
      onFinish(res.filter((r) => r.solved).length, res, reason);
    },
    [onFinish],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= endsAt) finish(resultsRef.current, "time");
    }, 200);
    return () => window.clearInterval(id);
  }, [endsAt, finish]);

  useEffect(
    () => () => {
      if (advanceRef.current) window.clearTimeout(advanceRef.current);
    },
    [],
  );

  const onMove = (uci: string) => {
    if (locked) return false;
    const next = act(session, { type: "move", uci });
    const wrong = next.feedback?.kind === "wrong" && next.mistakes > session.mistakes;
    if (!wrong && next.status !== "solved") return next.fen !== session.fen;

    const res = [...results, { id: session.puzzle.id, rating: session.puzzle.rating, solved: !wrong }];
    resultsRef.current = res;
    setResults(res);
    setLocked(true);
    const misses = res.filter((r) => !r.solved).length;
    if (misses >= RUSH_STRIKES) {
      advanceRef.current = window.setTimeout(() => finish(res, "strikes"), 600);
      return !wrong;
    }
    const upcoming = pickRushPuzzle(
      PUZZLES,
      res.length,
      res.map((r) => r.id),
    );
    advanceRef.current = window.setTimeout(
      () => {
        if (!upcoming) return finish(res, "exhausted");
        setLocked(false);
        act(next, { type: "load", puzzle: upcoming });
      },
      wrong ? 650 : 380,
    );
    return !wrong;
  };

  const lowTime = remaining < 20_000;
  return (
    <div className="pz-layout">
      <div className="pz-main">
        <TrainerBoard session={session} onMove={onMove} />
      </div>
      <aside className="pz-side">
        <section className="pz-rush-hud" aria-label="Puzzle Rush">
          <div className={`pz-clock ${lowTime ? "is-low" : ""}`} role="timer" aria-label={`${formatClock(remaining)} left`}>
            {formatClock(remaining)}
          </div>
          <div className="pz-rush-hud__score">
            <span className="pz-eyebrow">Score</span>
            <span className="pz-rush-hud__value" aria-live="polite">
              {score}
            </span>
          </div>
          <div className="pz-strikes" aria-label={`${strikes} of ${RUSH_STRIKES} strikes`}>
            {Array.from({ length: RUSH_STRIKES }, (_, i) => (
              <span key={i} className={`pz-strike ${i < strikes ? "is-hit" : ""}`} aria-hidden="true">
                ✗
              </span>
            ))}
          </div>
        </section>
        <StatusPanel session={session} />
        <RushTrail results={results} />
        <div className="pz-actions">
          <Button variant="ghost" onClick={() => finish(results, "quit")}>
            End run
          </Button>
        </div>
      </aside>
    </div>
  );
}

function RushTrail({ results }: { results: RushResult[] }) {
  if (results.length === 0) return <p className="pz-muted pz-small">Puzzles start easy and get harder with every one you solve.</p>;
  return (
    <ol className="pz-trail" aria-label="Run so far">
      {results.map((r, i) => (
        <li key={`${r.id}-${i}`} className={`pz-trail__item ${r.solved ? "is-solved" : "is-missed"}`} title={`${r.rating}`}>
          <span aria-hidden="true">{r.solved ? "✓" : "✗"}</span>
          <span className="pz-sr">
            {r.solved ? "Solved" : "Missed"} puzzle rated {r.rating}
          </span>
        </li>
      ))}
    </ol>
  );
}

const REASONS: Record<RunSummary["reason"], string> = {
  time: "Time's up!",
  strikes: "Three strikes.",
  exhausted: "You cleared every puzzle we have!",
  quit: "Run ended.",
};

export function Rush() {
  const [best, setBest] = usePersistentState<number>(KEYS.rushBest, 0);
  const [run, setRun] = useState<{ key: number; first: Puzzle } | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);

  const start = () => {
    const first = pickRushPuzzle(PUZZLES, 0, []);
    if (!first) return;
    setSummary(null);
    setRun((r) => ({ key: (r?.key ?? 0) + 1, first }));
  };

  const onFinish = useCallback(
    (score: number, results: RushResult[], reason: RunSummary["reason"]) => {
      const newBest = score > best;
      if (newBest) setBest(score);
      setSummary({ score, results, reason, newBest });
      setRun(null);
    },
    [best, setBest],
  );

  if (run) return <RushRun key={run.key} first={run.first} onFinish={onFinish} />;

  const hardest = summary?.results.filter((r) => r.solved).reduce((m, r) => Math.max(m, r.rating), 0) ?? 0;

  return (
    <div className="pz-layout">
      <div className="pz-main">
        <div className="pz-board pz-board--idle">
          <Board fen={START_FEN} movable="none" ariaLabel="Puzzle Rush start screen" />
        </div>
      </div>
      <aside className="pz-side">
        <section className="pz-rush-intro">
          {summary ? (
            <>
              <span className="pz-eyebrow">{REASONS[summary.reason]}</span>
              <p className="pz-rush-intro__score">
                {summary.score}
                <span>{summary.score === 1 ? "puzzle" : "puzzles"}</span>
              </p>
              {summary.newBest ? (
                <p className="pz-rush-intro__best is-new">New personal best!</p>
              ) : (
                <p className="pz-rush-intro__best">Personal best: {best}</p>
              )}
              {hardest > 0 && <p className="pz-muted pz-small">Hardest solved: {hardest}</p>}
              <RushTrail results={summary.results} />
            </>
          ) : (
            <>
              <span className="pz-eyebrow">Puzzle Rush</span>
              <h2 className="pz-rush-intro__title">Three minutes. Three strikes.</h2>
              <p className="pz-muted">
                Solve as many puzzles as you can. They start easy and get harder with every solve. A wrong move costs a strike and
                moves you on. No hints, and your rating isn&apos;t affected.
              </p>
              <p className="pz-rush-intro__best">Personal best: {best}</p>
            </>
          )}
          <Button variant="primary" size="lg" onClick={start} className="pz-rush-intro__go">
            {summary ? "Play again" : "Start rush"}
          </Button>
        </section>
      </aside>
    </div>
  );
}
