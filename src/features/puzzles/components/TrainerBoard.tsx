import { Board, type BoardArrow, type BoardHighlight, type BoardMove } from "@/components/board";
import type { SessionState } from "../logic/session";
import { toUci } from "../logic/chess";

interface Props {
  session: SessionState;
  onMove: (uci: string) => boolean;
  extraHighlights?: BoardHighlight[];
  arrows?: BoardArrow[];
}

/** Board wrapper that adds the green/red feedback flash around the puzzle board. */
export function TrainerBoard({ session, onMove, extraHighlights = [], arrows = [] }: Props) {
  const { feedback } = session;
  const highlights: BoardHighlight[] = [...extraHighlights];
  if (feedback) {
    const kind = feedback.kind === "correct" ? "good" : "bad";
    highlights.push({ square: feedback.from, kind }, { square: feedback.to, kind });
  }
  // Alternate between two identical animations so back-to-back feedback re-triggers the flash.
  const flash = feedback ? `pz-board--${feedback.kind} pz-board--flash-${feedback.seq % 2}` : "";
  const side = session.playerColor === "w" ? "White" : "Black";

  return (
    <div className={`pz-board ${flash}`}>
      <Board
        fen={session.fen}
        orientation={session.playerColor}
        movable={session.status === "player" ? session.playerColor : "none"}
        onMove={(m: BoardMove) => onMove(toUci(m))}
        lastMove={session.lastMove}
        highlights={highlights}
        arrows={arrows}
        ariaLabel={`Puzzle board. You play ${side}.`}
      />
    </div>
  );
}
