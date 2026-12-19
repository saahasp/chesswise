import type { ReactNode } from "react";
import type { MoveQuality } from "@/engine";
import type { Hint } from "@/features/coach";
import { Button } from "@/components/ui";
import type { FeedbackEntry } from "../hooks/useCoachSession";

const QUALITY_LABEL: Record<MoveQuality, string> = {
  brilliant: "Brilliant",
  best: "Best move",
  excellent: "Excellent",
  good: "Good",
  book: "Book move",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

const HINT_LABEL: Record<Hint["level"], string> = {
  1: "The idea",
  2: "Which piece",
  3: "Where to",
  4: "The move",
};

export function CoachPanel({
  feedback,
  lastSan,
  hints,
  canReveal,
  hintsReady,
  onHint,
  hintAvailable,
  idleText,
}: {
  feedback: FeedbackEntry | null;
  lastSan: string | null;
  hints: Hint[];
  canReveal: boolean;
  hintsReady: boolean;
  onHint: () => void;
  /** It's the player's turn on the live board. */
  hintAvailable: boolean;
  idleText: string;
}) {
  let bubble: ReactNode;
  if (feedback?.status === "ready") {
    const { explanation: ex } = feedback;
    const q = ex.classification.quality;
    bubble = (
      <>
        <div className="play-coach__title">
          <span className="play-quality" data-quality={q}>
            {QUALITY_LABEL[q]}
          </span>
          <span className="play-coach__san">{ex.san}</span>
        </div>
        <p>{ex.summary}</p>
        {ex.better && <p className="play-coach__better">{ex.better}</p>}
        {ex.themes.length > 0 && (
          <ul className="play-coach__themes" aria-label="Themes">
            {ex.themes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </>
    );
  } else if (feedback?.status === "pending") {
    bubble = (
      <p className="play-coach__thinking">
        <span className="play-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        Looking at {lastSan ?? "your move"}…
      </p>
    );
  } else if (feedback?.status === "error") {
    bubble = <p className="play-muted">I couldn't analyse that move — the engine may still be loading.</p>;
  } else {
    bubble = <p>{idleText}</p>;
  }

  return (
    <section className="play-coach" aria-label="Coach">
      <div className="play-coach__row">
        <span className="play-coach__avatar" aria-hidden="true">
          ♞
        </span>
        <div className="play-coach__bubble" aria-live="polite">
          {bubble}
        </div>
      </div>

      {hints.length > 0 && (
        <ol className="play-hints" aria-label="Hints">
          {hints.map((h) => (
            <li key={h.level} className="play-hint">
              <span className="play-hint__level">{HINT_LABEL[h.level]}</span>
              <span>{h.text}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="play-coach__actions">
        <Button
          variant="secondary"
          size="sm"
          onClick={onHint}
          disabled={!hintAvailable || !hintsReady || !canReveal}
          aria-keyshortcuts="h"
          title="Hint (H)"
        >
          {!hintAvailable
            ? "Hints on your turn"
            : !hintsReady
              ? "Preparing hints…"
              : hints.length === 0
                ? "Need a hint?"
                : canReveal
                  ? "Another hint"
                  : "That's every hint"}
        </Button>
        <span className="play-muted play-kbd-tip">
          <kbd>H</kbd> hint
        </span>
      </div>
    </section>
  );
}
