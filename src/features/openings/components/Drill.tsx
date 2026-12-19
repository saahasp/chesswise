import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Board,
  type BoardArrow,
  type BoardHighlight,
  type BoardMove,
  type Square,
} from "@/components/board";
import { Badge, Button } from "@/components/ui";
import { updateProgress } from "@/lib/progress";
import { useProgress } from "@/lib/useProgress";
import { boardMoveToSan, moveNumberLabel, replay, sanToSquares } from "../chess";
import {
  chooseLine,
  chooseOpponentMove,
  compatibleLines,
  isLineComplete,
  judgeLearnerMove,
  sideToMove,
  type DrillState,
} from "../drill";
import { dueLabel, lineStatus, recordLineResult, useSrs, type LineReview, type SrsState } from "../srs";
import type { StudyLine, StudyOpening } from "../types";
import { useNow } from "../useNow";
import { MoveList } from "./MoveList";

type Focus = number | "mix";

interface Session extends DrillState {
  focus: Focus;
  mistakes: number;
  hinted: boolean;
  showHint: boolean;
  wrong: { expected: string; tried: { from: Square; to: Square } } | null;
  done: { clean: boolean; review: LineReview; lineName: string } | null;
}

const TRAINER_DELAY_MS = 550;

function poolFor(opening: StudyOpening, focus: Focus): StudyLine[] {
  return focus === "mix" ? opening.lines : [opening.lines[focus]];
}

function startSession(opening: StudyOpening, focus: Focus, srs: SrsState): Session {
  const pool = poolFor(opening, focus);
  const target = chooseLine(
    pool,
    pool.map((_, i) => i),
    srs,
    Date.now(),
    Math.random,
  );
  return { focus, played: [], target, mistakes: 0, hinted: false, showHint: false, wrong: null, done: null };
}

const STATUS_LABEL = { new: "New", due: "Due", learning: "Learning", mastered: "Mastered" } as const;
const STATUS_TONE = { new: "accent", due: "danger", learning: "neutral", mastered: "success" } as const;

export function Drill({ opening }: { opening: StudyOpening }) {
  const srs = useSrs();
  const now = useNow();
  const progress = useProgress();
  const learner = opening.side;
  const [session, setSession] = useState<Session>(() => startSession(opening, "mix", srs));

  const pool = useMemo(() => poolFor(opening, session.focus), [opening, session.focus]);
  const line = pool[session.target];
  const { fens, moves } = useMemo(() => replay(session.played), [session.played]);
  const fen = fens[fens.length - 1];
  const ply = session.played.length;
  const playing = !session.done;
  const trainerTurn = playing && sideToMove(ply) !== learner;

  /** Commit a new session state; records results the moment a line is completed. */
  const commit = (next: Session) => {
    if (!next.done && isLineComplete(pool, next)) {
      const done = pool[next.target];
      const clean = next.mistakes === 0 && !next.hinted;
      const review = recordLineResult(done.key, clean);
      updateProgress((p) => ({
        ...p,
        openingsDrilled: { ...p.openingsDrilled, [opening.id]: (p.openingsDrilled[opening.id] ?? 0) + 1 },
      }));
      next = { ...next, done: { clean, review, lineName: done.name }, wrong: null, showHint: false };
    }
    setSession(next);
  };

  // The trainer replies after a short, human-feeling pause.
  useEffect(() => {
    if (!trainerTurn) return;
    const id = window.setTimeout(
      () => {
        const reply = chooseOpponentMove(pool, session, srs, Date.now(), Math.random);
        if (!reply) return;
        commit({ ...session, played: [...session.played, reply.san], target: reply.target });
      },
      ply === 0 ? 300 : TRAINER_DELAY_MS,
    );
    return () => window.clearTimeout(id);
    // `commit` is recreated each render but only closes over values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainerTurn, session, pool, srs]);

  const restart = (focus: Focus = session.focus) => setSession(startSession(opening, focus, srs));

  const onMove = (m: BoardMove) => {
    if (!playing || trainerTurn) return false;
    const san = boardMoveToSan(fen, m);
    if (!san) return false;
    const verdict = judgeLearnerMove(pool, session, san, srs, Date.now(), Math.random);
    if (!verdict.ok) {
      setSession({
        ...session,
        target: verdict.target,
        mistakes: session.mistakes + 1,
        wrong: { expected: verdict.expected, tried: { from: m.from, to: m.to } },
      });
      return false;
    }
    commit({ ...session, played: [...session.played, san], target: verdict.target, wrong: null, showHint: false });
  };

  const showHint = () => setSession({ ...session, hinted: true, showHint: true });

  const expected = playing && !trainerTurn ? line?.moves[ply] : undefined;
  const expectedSquares = expected ? sanToSquares(fen, expected) : null;

  const arrows = useMemo<BoardArrow[]>(() => {
    if (!expectedSquares) return [];
    if (session.wrong) return [{ ...expectedSquares, color: "green" }];
    if (session.showHint) return [{ ...expectedSquares, color: "yellow" }];
    return [];
  }, [expectedSquares, session.wrong, session.showHint]);

  const highlights = useMemo<BoardHighlight[]>(() => {
    if (!session.wrong) return [];
    return [
      { square: session.wrong.tried.from, kind: "bad" },
      { square: session.wrong.tried.to, kind: "bad" },
    ];
  }, [session.wrong]);

  const lastMove = moves.length > 0 ? moves[moves.length - 1] : null;
  const lastComment = ply > 0 && line ? line.comments[ply - 1] : undefined;
  const remaining = compatibleLines(pool, session.played).length;
  const drilled = progress.openingsDrilled[opening.id] ?? 0;
  const sideName = learner === "w" ? "White" : "Black";

  let status: ReactNode;
  if (session.done) {
    status = (
      <div className={`op-status op-status--${session.done.clean ? "success" : "warning"}`} role="status">
        <strong>{session.done.clean ? "Line complete — flawless!" : "Line complete"}</strong>
        <p>
          {session.done.clean
            ? `You played every move of “${session.done.lineName}” from memory. ${dueLabel(session.done.review, now)}.`
            : `You finished “${session.done.lineName}” with ${session.mistakes} correction${session.mistakes === 1 ? "" : "s"}${session.hinted ? " and a hint" : ""}. It will come back tomorrow for another look.`}
        </p>
        <div className="op-status__actions">
          <Button variant="primary" onClick={() => restart()}>
            {session.focus === "mix" ? "Next line" : "Drill again"}
          </Button>
          {session.focus !== "mix" && (
            <Button variant="secondary" onClick={() => restart("mix")}>
              Mix all lines
            </Button>
          )}
        </div>
      </div>
    );
  } else if (session.wrong) {
    status = (
      <div className="op-status op-status--gentle" role="status">
        <strong>Not quite — try again</strong>
        <p>
          In this line {sideName} plays <span className="mono op-san">{session.wrong.expected}</span> here. The green
          arrow shows it; play it to continue.
        </p>
      </div>
    );
  } else if (trainerTurn) {
    status = (
      <div className="op-status" role="status">
        <strong>{learner === "w" ? "Black" : "White"} is replying…</strong>
        <p>Watch the reply — you’ll need to answer it.</p>
      </div>
    );
  } else {
    status = (
      <div className="op-status op-status--turn" role="status">
        <strong>Your move as {sideName}</strong>
        <p>
          {ply === 0 || (ply === 1 && learner === "b")
            ? "Play the opening from memory. The trainer answers with moves from the book lines."
            : remaining > 1
              ? `${remaining} lines still possible from here.`
              : "Keep going — you’re on the line."}
        </p>
      </div>
    );
  }

  return (
    <div className="op-study">
      <div className="op-board-col">
        <div className={`op-board-frame${session.wrong ? " is-wrong" : ""}${session.done ? " is-done" : ""}`}>
          <Board
            fen={fen}
            orientation={learner}
            movable={playing && !trainerTurn ? learner : "none"}
            onMove={onMove}
            lastMove={lastMove}
            arrows={arrows}
            highlights={highlights}
            ariaLabel={`Drill board, you play ${sideName}`}
          />
        </div>
        <div className="op-nav">
          <Button
            size="sm"
            variant="ghost"
            onClick={showHint}
            disabled={!playing || trainerTurn || session.showHint || !!session.wrong}
          >
            Hint
          </Button>
          <Button size="sm" variant="ghost" onClick={() => restart()}>
            Restart
          </Button>
          <span className="op-nav__spacer" />
          <span className="op-muted op-nav__stat">
            {session.mistakes > 0 ? `${session.mistakes} correction${session.mistakes === 1 ? "" : "s"}` : "No mistakes yet"}
          </span>
        </div>
      </div>

      <div className="op-panel">
        {status}

        {lastComment && (
          <div className="op-note">
            <span className="op-note__label">
              {moveNumberLabel(ply - 1)} {session.played[ply - 1]}
            </span>
            <p>{lastComment}</p>
          </div>
        )}

        <div className="op-panel__section">
          <div className="op-panel__row">
            <h2 className="op-panel__title">Moves</h2>
            {line && <span className="op-muted">{session.done || ply > 2 ? line.name : "Line revealed after a few moves"}</span>}
          </div>
          <MoveList moves={session.played} cursor={ply} emptyLabel="The board is set. Your opponent is ready." />
        </div>

        <div className="op-panel__section">
          <div className="op-panel__row">
            <h2 className="op-panel__title">Practice</h2>
            <span className="op-muted">Drilled {drilled}×</span>
          </div>
          <ul className="op-drill-lines">
            <li>
              <button
                type="button"
                className="op-drill-line"
                aria-pressed={session.focus === "mix"}
                onClick={() => restart("mix")}
              >
                <span className="op-drill-line__name">Mix all lines</span>
                <span className="op-drill-line__meta">Due lines first, then new ones</span>
              </button>
            </li>
            {opening.lines.map((l, i) => {
              const review = srs[l.key];
              const st = lineStatus(review, now);
              return (
                <li key={l.key}>
                  <button
                    type="button"
                    className="op-drill-line"
                    aria-pressed={session.focus === i}
                    onClick={() => restart(i)}
                  >
                    <span className="op-drill-line__name">{l.name}</span>
                    <span className="op-drill-line__meta">
                      <Badge tone={STATUS_TONE[st]}>{STATUS_LABEL[st]}</Badge>
                      {st !== "new" && <span>{dueLabel(review, now)}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
