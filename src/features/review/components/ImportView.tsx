import { useId, useRef, useState, type DragEvent } from "react";
import { Badge, Button, Card } from "@/components/ui";
import { getBotLevel } from "@/engine";
import { useProgress } from "@/lib/useProgress";
import type { GameRecord } from "@/lib/progress";
import type { LoadedGame } from "../lib/navigation";
import { emptyBoardGame, loadFromRecord, loadFromText } from "../lib/load";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const SAMPLE = `[Event "London"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5
8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8
15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6
21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`;

const RESULT_BADGE: Record<GameRecord["result"], { label: string; tone: "success" | "danger" | "neutral" }> = {
  "1-0": { label: "1-0", tone: "neutral" },
  "0-1": { label: "0-1", tone: "neutral" },
  "1/2-1/2": { label: "½-½", tone: "neutral" },
  "*": { label: "unfinished", tone: "neutral" },
};

function outcomeFor(g: GameRecord): { label: string; tone: "success" | "danger" | "neutral" } {
  if (g.result === "*") return RESULT_BADGE["*"];
  if (g.result === "1/2-1/2") return { label: "Draw", tone: "neutral" };
  const won = (g.result === "1-0") === (g.playerColor === "w");
  return won ? { label: "Win", tone: "success" } : { label: "Loss", tone: "danger" };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function botName(id: number): string {
  try {
    const level = getBotLevel(id);
    return level ? `${level.name} (${level.elo})` : `Level ${id}`;
  } catch {
    return `Level ${id}`;
  }
}

/** Choose what to review: paste / upload / recent game / empty board. */
export function ImportView({ onLoad, initialError }: { onLoad: (game: LoadedGame) => void; initialError?: string | null }) {
  const progress = useProgress();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  const submit = (value: string) => {
    const r = loadFromText(value, "pgn");
    if (r.ok) onLoad(r.game);
    else setError(r.error);
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("That file is larger than 2 MB — export a single game and try again.");
      return;
    }
    try {
      const content = await file.text();
      setText(content);
      setError(null);
      submit(content);
    } catch {
      setError("Couldn't read that file.");
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void readFile(e.dataTransfer.files[0]);
  };

  return (
    <div className="rv-import">
      <header className="rv-import__hero">
        <p className="rv-eyebrow">Game review</p>
        <h1>See every turning point of your game.</h1>
        <p className="rv-lead">
          Paste a PGN or FEN, drop in a <code>.pgn</code> file, or pick a recent game. Stockfish runs right here in your
          browser — nothing is uploaded.
        </p>
      </header>

      <div className="rv-import__grid">
        <Card className="rv-import__card">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(text);
            }}
          >
            <label htmlFor={inputId} className="rv-panel-title">
              Paste PGN or FEN
            </label>
            <div
              className={`rv-drop ${dragging ? "rv-drop--active" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <textarea
                id={inputId}
                className="rv-textarea mono"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={'[White "You"]\n[Black "Pawnly"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 …\n\n— or a FEN, or drop a .pgn file here'}
                rows={10}
                spellCheck={false}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
              />
            </div>
            {error && (
              <p id={errorId} className="rv-error" role="alert">
                {error}
              </p>
            )}
            <div className="rv-import__actions">
              <Button type="submit" variant="primary" disabled={!text.trim()}>
                Review game
              </Button>
              <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
                Upload .pgn
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".pgn,.txt,application/x-chess-pgn,text/plain"
                className="visually-hidden"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  void readFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setText(SAMPLE);
                  setError(null);
                }}
              >
                Try a famous game
              </Button>
            </div>
          </form>
        </Card>

        <div className="rv-import__side">
          <Card className="rv-import__card">
            <h2 className="rv-panel-title">Recent games</h2>
            {progress.games.length === 0 ? (
              <p className="rv-muted">Games you play against the coach-bots show up here, ready to review.</p>
            ) : (
              <ul className="rv-recent">
                {progress.games.slice(0, 8).map((g) => {
                  const outcome = outcomeFor(g);
                  return (
                    <li key={g.id}>
                      <button
                        type="button"
                        className="rv-recent__item"
                        onClick={() => {
                          const r = loadFromRecord(g);
                          if (r.ok) onLoad(r.game);
                          else setError(r.error);
                        }}
                      >
                        <span className={`rv-player__swatch rv-player__swatch--${g.playerColor}`} aria-hidden="true" />
                        <span className="rv-recent__main">
                          <span className="rv-recent__vs">vs {botName(g.botLevel)}</span>
                          <span className="rv-recent__date">{formatDate(g.date)}</span>
                        </span>
                        {g.accuracy != null && <span className="rv-recent__acc mono">{g.accuracy.toFixed(0)}%</span>}
                        <Badge tone={outcome.tone}>{outcome.label}</Badge>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card className="rv-import__card rv-import__board">
            <h2 className="rv-panel-title">Analysis board</h2>
            <p className="rv-muted">Start from the opening position and explore any idea with the engine beside you.</p>
            <Button variant="secondary" onClick={() => onLoad(emptyBoardGame())}>
              Open empty board
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
