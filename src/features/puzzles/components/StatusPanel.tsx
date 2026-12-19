import type { Hint } from "@/features/coach";
import { playerMoveCount, playerMovesDone, type SessionState } from "../logic/session";

interface Props {
  session: SessionState;
  hints?: Hint[];
  hintLoading?: boolean;
}

function message(s: SessionState): { tone: "neutral" | "good" | "bad" | "info"; title: string; body: string } {
  const side = s.playerColor === "w" ? "White" : "Black";
  switch (s.status) {
    case "setup":
      return { tone: "neutral", title: "Your opponent moves…", body: `You play ${side}. Watch the move.` };
    case "player":
      if (s.feedback?.kind === "wrong") {
        return { tone: "bad", title: "Not the move", body: "That isn't it. Have another look." };
      }
      if (s.played.some((m) => m.by === "player")) {
        return { tone: "good", title: "Best move! Keep going", body: `${side} to move. What comes next?` };
      }
      return { tone: "info", title: `${side} to move`, body: "Find the best move." };
    case "opponent":
      return { tone: "good", title: "Best move!", body: "Your opponent is replying…" };
    case "solved":
      return s.outcome === "solved"
        ? { tone: "good", title: "Solved!", body: "Clean first-try solve." }
        : { tone: "good", title: "Solved, with help", body: "You found it in the end. It counts as a miss for rating." };
    case "revealing":
      return { tone: "neutral", title: "Solution", body: "Playing out the solution…" };
    case "revealed":
      return { tone: "neutral", title: "Solution shown", body: "Study the line below, then try the next puzzle." };
  }
}

/** Pips showing how many of the player's moves have been found. */
function Progress({ session }: { session: SessionState }) {
  const total = playerMoveCount(session.puzzle);
  const done = playerMovesDone(session);
  if (total <= 1) return null;
  return (
    <div className="pz-pips" role="img" aria-label={`${done} of ${total} moves found`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`pz-pip ${i < done ? "is-done" : ""}`} />
      ))}
    </div>
  );
}

function SolutionLine({ session }: { session: SessionState }) {
  const moves = session.played.slice(1); // the first move is the opponent's setup move
  if (moves.length === 0) return null;
  const [, stm, , , , full] = session.puzzle.fen.split(" ");
  const setupPly = (Math.max(1, Number(full) || 1) - 1) * 2 + (stm === "b" ? 1 : 0);
  return (
    <ol className="pz-line" aria-label="Moves played">
      {moves.map((m, i) => {
        const ply = setupPly + 1 + i;
        const white = ply % 2 === 0;
        const n = Math.floor(ply / 2) + 1;
        const label = white ? `${n}.` : i === 0 ? `${n}…` : null;
        return (
          <li key={`${m.uci}-${i}`} className={`pz-line__move pz-line__move--${m.by}`}>
            {label && <span className="pz-line__num">{label}</span>}
            {m.san}
          </li>
        );
      })}
    </ol>
  );
}

export function StatusPanel({ session, hints = [], hintLoading }: Props) {
  const m = message(session);
  return (
    <section className={`pz-status pz-status--${m.tone}`} aria-live="polite">
      <div className="pz-status__head">
        <span className={`pz-turn pz-turn--${session.playerColor}`} aria-hidden="true" />
        <div>
          <h2 className="pz-status__title">{m.title}</h2>
          <p className="pz-status__body">{m.body}</p>
        </div>
      </div>
      <Progress session={session} />
      {(hints.length > 0 || hintLoading) && session.status === "player" && (
        <ul className="pz-hints" aria-label="Hints">
          {hints.map((h) => (
            <li key={h.level} className="pz-hint">
              <span className="pz-hint__level">Hint {h.level}</span>
              {h.text}
            </li>
          ))}
          {hintLoading && <li className="pz-hint pz-hint--loading">The coach is thinking…</li>}
        </ul>
      )}
      <SolutionLine session={session} />
    </section>
  );
}
