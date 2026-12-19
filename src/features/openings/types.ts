import type { Color } from "@/components/board";

export type Difficulty = "beginner" | "intermediate" | "advanced";

/** Raw, authored form of a study line: SAN moves with optional `{comments}` after a move. */
export interface StudyLineSource {
  name: string;
  pgn: string;
}

export interface StudyOpeningSource {
  id: string;
  name: string;
  eco: string;
  /** The side the learner plays in this opening. */
  side: Color;
  difficulty: Difficulty;
  /** 2–3 sentences, plain English. */
  summary: string;
  plans: string[];
  structure: string;
  lines: StudyLineSource[];
}

export interface StudyLine {
  /** Stable key, `${openingId}/${index}` — used for spaced repetition. */
  key: string;
  name: string;
  moves: string[];
  /** comments[i] annotates moves[i]. */
  comments: (string | undefined)[];
}

export interface StudyOpening extends Omit<StudyOpeningSource, "lines"> {
  lines: StudyLine[];
  /** First move of the main line, e.g. "e4" — used to group the catalog. */
  firstMove: string;
}
