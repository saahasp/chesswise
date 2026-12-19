import { Badge, Button, Segmented } from "@/components/ui";
import type { StudyOpening } from "../types";
import { Drill } from "./Drill";
import { Explorer } from "./Explorer";

export type StudyMode = "explore" | "drill";

export interface OpeningStudyProps {
  opening: StudyOpening;
  mode: StudyMode;
  onModeChange: (mode: StudyMode) => void;
  onBack: () => void;
}

const DIFFICULTY_TONE = { beginner: "success", intermediate: "accent", advanced: "warning" } as const;

export function OpeningStudy({ opening, mode, onModeChange, onBack }: OpeningStudyProps) {
  return (
    <div className="op-detail">
      <nav className="op-crumbs" aria-label="Breadcrumb">
        <Button variant="ghost" size="sm" onClick={onBack}>
          ← All openings
        </Button>
      </nav>

      <header className="op-detail__head">
        <div>
          <p className="op-eyebrow">
            <span className="mono">{opening.eco}</span> · You play {opening.side === "w" ? "White" : "Black"}
          </p>
          <h1 className="op-detail__title">{opening.name}</h1>
          <div className="op-detail__badges">
            <Badge tone={DIFFICULTY_TONE[opening.difficulty]}>
              {opening.difficulty[0].toUpperCase() + opening.difficulty.slice(1)}
            </Badge>
            <Badge>{opening.lines.length} lines</Badge>
          </div>
        </div>
        <Segmented<StudyMode>
          ariaLabel="Study mode"
          value={mode}
          onChange={onModeChange}
          options={[
            { value: "explore", label: "Explore" },
            { value: "drill", label: "Drill" },
          ]}
        />
      </header>

      <section className="op-brief" aria-label="About this opening">
        <p className="op-brief__summary">{opening.summary}</p>
        <div className="op-brief__cols">
          <div>
            <h2 className="op-panel__title">Key plans</h2>
            <ul className="op-plans">
              {opening.plans.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="op-panel__title">Pawn structure</h2>
            <p className="op-brief__structure">{opening.structure}</p>
          </div>
        </div>
      </section>

      {mode === "explore" ? <Explorer key={opening.id} opening={opening} /> : <Drill key={opening.id} opening={opening} />}
    </div>
  );
}
