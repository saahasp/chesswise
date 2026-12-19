import { useEffect } from "react";
import { Segmented } from "@/components/ui";
import { usePersistentState } from "@/lib/usePersistentState";
import { useProgress } from "@/lib/useProgress";
import { PUZZLES } from "./data/puzzles";
import type { PuzzleTheme } from "./data/types";
import { KEYS } from "./persistence";
import { Rush } from "./components/Rush";
import { ThemePicker } from "./components/ThemePicker";
import { availableThemes } from "./logic/selection";
import { Trainer } from "./components/Trainer";
import "./puzzles.css";

type Mode = "rated" | "themes" | "rush";

const MODES: { value: Mode; label: string }[] = [
  { value: "rated", label: "Rated" },
  { value: "themes", label: "By theme" },
  { value: "rush", label: "Puzzle Rush" },
];

const SUBTITLES: Record<Mode, string> = {
  rated: "Puzzles picked around your rating. Solve on the first try to climb.",
  themes: "Drill one motif until you spot it instantly.",
  rush: "Race the clock. Three minutes, three strikes.",
};

function isMode(v: unknown): v is Mode {
  return v === "rated" || v === "themes" || v === "rush";
}

export default function PuzzlesPage() {
  const [storedMode, setMode] = usePersistentState<Mode>(KEYS.mode, "rated");
  const mode: Mode = isMode(storedMode) ? storedMode : "rated";
  const themes = availableThemes(PUZZLES);
  const [storedTheme, setTheme] = usePersistentState<PuzzleTheme>(KEYS.theme, "fork");
  const theme = themes.includes(storedTheme) ? storedTheme : (themes[0] ?? "fork");
  const progress = useProgress();

  useEffect(() => {
    document.title = "Puzzles · ChessWise";
  }, []);

  return (
    <div className="pz-page">
      <header className="pz-header">
        <div>
          <p className="pz-eyebrow">Tactics trainer · {PUZZLES.length} verified puzzles</p>
          <h1 className="pz-title">Puzzles</h1>
          <p className="pz-subtitle">{SUBTITLES[mode]}</p>
        </div>
        <Segmented<Mode> value={mode} options={MODES} onChange={setMode} ariaLabel="Puzzle mode" />
      </header>

      {mode === "rated" && <Trainer key="rated" theme={null} />}
      {mode === "themes" && (
        <Trainer
          key={`theme-${theme}`}
          theme={theme}
          header={<ThemePicker value={theme} onChange={setTheme} solvedIds={progress.solvedPuzzleIds} />}
        />
      )}
      {mode === "rush" && <Rush />}

      <footer className="pz-credit">
        Puzzles from the{" "}
        <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noreferrer noopener">
          Lichess puzzle database
        </a>{" "}
        (CC0), each re-checked with Stockfish.
      </footer>
    </div>
  );
}
