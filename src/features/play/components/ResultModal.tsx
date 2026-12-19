import { useEffect, useRef } from "react";
import { Button } from "@/components/ui";

export function ResultModal({
  title,
  detail,
  outcome,
  accuracy,
  onClose,
  onReview,
  onRematch,
  onNewGame,
}: {
  title: string;
  detail: string;
  outcome: "win" | "loss" | "draw";
  accuracy?: number;
  onClose: () => void;
  onReview: () => void;
  onRematch: () => void;
  onNewGame: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previously = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLButtonElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled)");
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      previously?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="play-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        className="play-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="play-result-title"
        aria-describedby="play-result-detail"
        data-outcome={outcome}
      >
        <div className="play-modal__crest" aria-hidden="true">
          {outcome === "win" ? "♔" : outcome === "draw" ? "½" : "♚"}
        </div>
        <h2 id="play-result-title">{title}</h2>
        <p id="play-result-detail" className="play-muted">
          {detail}
        </p>
        {accuracy !== undefined && (
          <p className="play-modal__accuracy">
            <span>Your accuracy</span>
            <strong>{accuracy.toFixed(1)}%</strong>
          </p>
        )}
        <div className="play-modal__actions">
          <Button data-autofocus variant="primary" onClick={onReview}>
            Review this game
          </Button>
          <Button variant="secondary" onClick={onRematch}>
            Rematch
          </Button>
          <Button variant="ghost" onClick={onNewGame}>
            New opponent
          </Button>
        </div>
        <button type="button" className="play-modal__close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
    </div>
  );
}
