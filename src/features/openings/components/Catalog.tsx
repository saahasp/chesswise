import { useDeferredValue, useMemo, useState } from "react";
import { Badge, Button, Segmented } from "@/components/ui";
import { useProgress } from "@/lib/useProgress";
import { FIRST_MOVE_GROUPS, STUDY_OPENINGS } from "../data/studySet";
import { lineStatus, useSrs, type SrsState } from "../srs";
import type { Difficulty, StudyOpening } from "../types";
import { useNow } from "../useNow";
import { BOOK_ENTRIES } from "../book";
import { formatMoves } from "./format";

type SideFilter = "all" | "w" | "b";
type LevelFilter = "all" | Difficulty;

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export interface CatalogProps {
  onOpen: (id: string, mode?: "explore" | "drill") => void;
  onOpenExplorer: () => void;
}

function matches(o: StudyOpening, q: string): boolean {
  if (!q) return true;
  const hay = `${o.name} ${o.eco} ${o.summary} ${o.lines.map((l) => l.name).join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

function dueCount(o: StudyOpening, srs: SrsState, now: number): number {
  return o.lines.filter((l) => lineStatus(srs[l.key], now) === "due").length;
}

export function Catalog({ onOpen, onOpenExplorer }: CatalogProps) {
  const [query, setQuery] = useState("");
  const [side, setSide] = useState<SideFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const deferredQuery = useDeferredValue(query.trim());
  const progress = useProgress();
  const srs = useSrs();
  const now = useNow();

  const filtered = useMemo(
    () =>
      STUDY_OPENINGS.filter(
        (o) => (side === "all" || o.side === side) && (level === "all" || o.difficulty === level) && matches(o, deferredQuery),
      ),
    [side, level, deferredQuery],
  );

  const totalDue = useMemo(() => STUDY_OPENINGS.reduce((n, o) => n + dueCount(o, srs, now), 0), [srs, now]);
  const firstDue = useMemo(() => STUDY_OPENINGS.find((o) => dueCount(o, srs, now) > 0), [srs, now]);
  const hasFilters = side !== "all" || level !== "all" || query !== "";

  return (
    <div className="op-catalog">
      <header className="op-hero">
        <div className="op-hero__text">
          <p className="op-eyebrow">Opening study hall</p>
          <h1>Learn openings by playing them</h1>
          <p className="op-hero__lede">
            Pick an opening, read what it is really about, step through the main lines — then drill them until the moves
            come naturally. Lines you stumble on come back sooner.
          </p>
        </div>
        <div className="op-hero__aside">
          {totalDue > 0 && firstDue ? (
            <div className="op-review-callout" role="status">
              <strong>
                {totalDue} line{totalDue === 1 ? "" : "s"} due for review
              </strong>
              <span>Short sessions, often, beat long ones.</span>
              <Button variant="primary" size="sm" onClick={() => onOpen(firstDue.id, "drill")}>
                Review {firstDue.name}
              </Button>
            </div>
          ) : (
            <div className="op-review-callout">
              <strong>Free explorer</strong>
              <span>Play any moves and see which of {BOOK_ENTRIES.length} named openings you are in.</span>
              <Button variant="secondary" size="sm" onClick={onOpenExplorer}>
                Open the explorer
              </Button>
            </div>
          )}
        </div>
      </header>

      <div className="op-filters" role="search">
        <label className="op-search">
          <span className="visually-hidden">Search openings</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16">
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            placeholder="Search by name, ECO code or idea…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Segmented<SideFilter>
          ariaLabel="Filter by side"
          value={side}
          onChange={setSide}
          options={[
            { value: "all", label: "Both sides" },
            { value: "w", label: "As White" },
            { value: "b", label: "As Black" },
          ]}
        />
        <Segmented<LevelFilter>
          ariaLabel="Filter by difficulty"
          value={level}
          onChange={setLevel}
          options={[
            { value: "all", label: "All levels" },
            { value: "beginner", label: "Beginner" },
            { value: "intermediate", label: "Intermediate" },
            { value: "advanced", label: "Advanced" },
          ]}
        />
      </div>

      <div className="op-count-row">
        <p className="op-count" aria-live="polite">
          {filtered.length === STUDY_OPENINGS.length
            ? `${filtered.length} openings`
            : `${filtered.length} of ${STUDY_OPENINGS.length} openings`}
        </p>
        {totalDue > 0 && (
          <Button variant="ghost" size="sm" onClick={onOpenExplorer}>
            Free explorer →
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="op-empty">
          <p>No openings match those filters.</p>
          {hasFilters && (
            <Button
              variant="ghost"
              onClick={() => {
                setQuery("");
                setSide("all");
                setLevel("all");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        FIRST_MOVE_GROUPS.map((group) => {
          const items = filtered.filter((o) => o.firstMove === group.move);
          if (items.length === 0) return null;
          return (
            <section key={group.move} className="op-group" aria-labelledby={`op-group-${group.move}`}>
              <div className="op-group__head">
                <h2 id={`op-group-${group.move}`}>
                  <span className="op-group__move">{group.label}</span>
                </h2>
                <p>{group.blurb}</p>
              </div>
              <ul className="op-grid">
                {items.map((o) => (
                  <li key={o.id}>
                    <OpeningCard
                      opening={o}
                      drilled={progress.openingsDrilled[o.id] ?? 0}
                      due={dueCount(o, srs, now)}
                      onOpen={onOpen}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      <p className="op-attribution">
        Opening names and ECO codes follow the public-domain{" "}
        <a href="https://github.com/lichess-org/chess-openings" target="_blank" rel="noreferrer">
          lichess chess-openings
        </a>{" "}
        dataset (CC0).
      </p>
    </div>
  );
}

function OpeningCard({
  opening: o,
  drilled,
  due,
  onOpen,
}: {
  opening: StudyOpening;
  drilled: number;
  due: number;
  onOpen: CatalogProps["onOpen"];
}) {
  const titleId = `op-card-${o.id}`;
  return (
    <article className="op-card" aria-labelledby={titleId}>
      <div className="op-card__top">
        <span className={`op-side op-side--${o.side}`} aria-label={o.side === "w" ? "Play as White" : "Play as Black"}>
          <span aria-hidden="true" className="op-side__dot" />
          {o.side === "w" ? "White" : "Black"}
        </span>
        <span className="op-card__eco mono">{o.eco}</span>
      </div>
      <h3 id={titleId} className="op-card__title">
        <button type="button" className="op-card__link" onClick={() => onOpen(o.id)}>
          {o.name}
        </button>
      </h3>
      <p className="op-card__moves mono">{formatMoves(o.lines[0].moves.slice(0, 6))}</p>
      <p className="op-card__summary">{o.summary.split(". ")[0].replace(/\.$/, "")}.</p>
      <div className="op-card__foot">
        <Badge tone={o.difficulty === "beginner" ? "success" : o.difficulty === "intermediate" ? "accent" : "warning"}>
          {DIFFICULTY_LABEL[o.difficulty]}
        </Badge>
        <span className="op-card__meta">
          {o.lines.length} lines
          {drilled > 0 && <> · drilled {drilled}×</>}
        </span>
        {due > 0 && (
          <Badge tone="danger" className="op-card__due">
            {due} due
          </Badge>
        )}
        <Button size="sm" variant="ghost" className="op-card__drill" onClick={() => onOpen(o.id, "drill")}>
          Drill
        </Button>
      </div>
    </article>
  );
}
