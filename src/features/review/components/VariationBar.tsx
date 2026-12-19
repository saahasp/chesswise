import { Button } from "@/components/ui";
import type { Variation } from "../lib/navigation";

/** Shows the side line being explored, with a way back to the game. */
export function VariationBar({
  variation,
  onSelect,
  onExit,
}: {
  variation: Variation;
  onSelect: (cursor: number) => void;
  onExit: () => void;
}) {
  return (
    <div className="rv-variation" role="region" aria-label="Variation">
      <span className="rv-variation__tag">Variation</span>
      <ol className="rv-variation__moves">
        {variation.moves.map((m, i) => (
          <li key={i}>
            <button
              type="button"
              className={`rv-variation__move ${variation.cursor === i + 1 ? "rv-variation__move--active" : ""}`}
              aria-current={variation.cursor === i + 1 ? "true" : undefined}
              onClick={() => onSelect(i + 1)}
            >
              {(m.color === "w" || i === 0) && (
                <span className="rv-line__num">{m.color === "w" ? `${m.moveNumber}.` : `${m.moveNumber}…`}</span>
              )}
              {m.san}
            </button>
          </li>
        ))}
      </ol>
      <Button size="sm" variant="primary" onClick={onExit}>
        Back to game
      </Button>
    </div>
  );
}
