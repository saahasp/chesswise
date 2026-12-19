/**
 * Promotion chooser rendered over the board, stacked in the promotion square's column
 * from the edge inward (queen nearest the edge). Escape or clicking the backdrop cancels.
 */
import { useEffect, useRef } from "react";
import type { BoardMove, Color, Square } from "./types";
import { Piece } from "./pieces";
import { PIECE_NAMES, pieceLabel, squareToXY } from "./geometry";

type Promo = NonNullable<BoardMove["promotion"]>;
const CHOICES: Promo[] = ["q", "r", "b", "n"];

export interface PromotionPickerProps {
  square: Square;
  color: Color;
  orientation: Color;
  onPick: (piece: Promo) => void;
  onCancel: () => void;
}

export function PromotionPicker({ square, color, orientation, onPick, onCancel }: PromotionPickerProps) {
  const firstRef = useRef<HTMLButtonElement>(null);
  const { x, y } = squareToXY(square, orientation);
  const fromTop = y === 0;

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const buttons = Array.from(
        e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-promo]"),
      );
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (i < 0) return;
      e.preventDefault();
      const step = (e.key === "ArrowDown") === fromTop ? 1 : -1;
      buttons[(i + step + buttons.length) % buttons.length]?.focus();
    }
  };

  return (
    <div
      className="cw-board__promo"
      role="dialog"
      aria-modal="true"
      aria-label="Choose promotion piece"
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onCancel();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      {CHOICES.map((p, i) => {
        const row = fromTop ? i : 7 - i;
        return (
          <button
            key={p}
            ref={i === 0 ? firstRef : undefined}
            type="button"
            data-promo={p}
            className="cw-board__promo-choice"
            style={{ left: `${x * 12.5}%`, top: `${row * 12.5}%` }}
            aria-label={`Promote to ${PIECE_NAMES[p]}`}
            title={pieceLabel(color, p)}
            onClick={() => onPick(p)}
          >
            <Piece color={color} type={p} />
          </button>
        );
      })}
    </div>
  );
}
