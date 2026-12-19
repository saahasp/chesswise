import type { HistoryEntry } from "../persistence";

interface Props {
  entries: HistoryEntry[];
  currentId?: string;
  onSelect: (id: string) => void;
}

export function HistoryList({ entries, currentId, onSelect }: Props) {
  if (entries.length === 0) {
    return <p className="pz-muted pz-small">Solved puzzles will show up here. Click one to replay it.</p>;
  }
  return (
    <ol className="pz-history" aria-label="Recent puzzles">
      {entries.map((e, i) => (
        <li key={`${e.id}-${e.at}-${i}`}>
          <button
            type="button"
            className={`pz-history__item pz-history__item--${e.result}`}
            aria-current={e.id === currentId ? "true" : undefined}
            onClick={() => onSelect(e.id)}
            title={`Replay puzzle ${e.id} (unrated)`}
          >
            <span className="pz-history__mark" aria-hidden="true">
              {e.result === "solved" ? "✓" : "✗"}
            </span>
            <span className="pz-sr">{e.result === "solved" ? "Solved" : "Missed"}</span>
            <span className="pz-history__rating">{e.rating}</span>
            {e.delta != null && (
              <span className={`pz-history__delta ${e.delta >= 0 ? "is-up" : "is-down"}`}>
                {e.delta >= 0 ? `+${e.delta}` : `−${Math.abs(e.delta)}`}
              </span>
            )}
          </button>
        </li>
      ))}
    </ol>
  );
}
