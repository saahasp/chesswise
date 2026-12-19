import { useMemo } from "react";
import { PUZZLES } from "../data/puzzles";
import { THEME_INFO, type PuzzleTheme, type ThemeInfo } from "../data/types";
import { availableThemes, themeCounts } from "../logic/selection";

const GROUPS: { id: ThemeInfo["group"]; label: string }[] = [
  { id: "mates", label: "Checkmates" },
  { id: "tactics", label: "Tactics" },
  { id: "strategy", label: "Ideas" },
  { id: "phases", label: "Game phase" },
];

interface Props {
  value: PuzzleTheme;
  onChange: (t: PuzzleTheme) => void;
  solvedIds: readonly string[];
}

export function ThemePicker({ value, onChange, solvedIds }: Props) {
  const { counts, solved, themes } = useMemo(() => {
    const solvedSet = new Set(solvedIds);
    return {
      counts: themeCounts(PUZZLES),
      solved: themeCounts(PUZZLES.filter((p) => solvedSet.has(p.id))),
      themes: availableThemes(PUZZLES),
    };
  }, [solvedIds]);

  return (
    <section className="pz-panel pz-themes" aria-labelledby="pz-themes-title">
      <h2 id="pz-themes-title" className="pz-panel__title">
        Choose a theme
      </h2>
      {GROUPS.map((g) => {
        const items = themes.filter((t) => THEME_INFO[t].group === g.id);
        if (items.length === 0) return null;
        return (
          <div key={g.id} className="pz-themes__group" role="radiogroup" aria-label={g.label}>
            <span className="pz-eyebrow">{g.label}</span>
            <div className="pz-themes__chips">
              {items.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={t === value}
                  className="pz-chip"
                  onClick={() => onChange(t)}
                  title={THEME_INFO[t].hint}
                >
                  {THEME_INFO[t].label}
                  <span className="pz-chip__count">
                    {solved.get(t) ?? 0}/{counts.get(t) ?? 0}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
