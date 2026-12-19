import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { FIRST_MOVE_GROUPS, STUDY_OPENINGS } from "./data/studySet";
import { parseLine } from "./lines";
import { lookupOpening, normalizeSan } from "./book";

const allLines = STUDY_OPENINGS.flatMap((o) => o.lines.map((l) => [`${o.name} — ${l.name}`, o, l] as const));

describe("study set", () => {
  it("has about 25 openings with unique ids", () => {
    expect(STUDY_OPENINGS.length).toBeGreaterThanOrEqual(25);
    expect(new Set(STUDY_OPENINGS.map((o) => o.id)).size).toBe(STUDY_OPENINGS.length);
  });

  it.each(STUDY_OPENINGS.map((o) => [o.name, o] as const))("%s is fully described", (_n, o) => {
    expect(o.eco).toMatch(/^[A-E]\d\d$/);
    expect(o.summary.length).toBeGreaterThan(60);
    expect(o.plans.length).toBeGreaterThanOrEqual(2);
    expect(o.structure.length).toBeGreaterThan(20);
    expect(o.lines.length).toBeGreaterThanOrEqual(2);
    expect(o.lines.length).toBeLessThanOrEqual(4);
    expect(FIRST_MOVE_GROUPS.map((g) => g.move)).toContain(o.firstMove);
  });

  it.each(allLines)("%s plays legally in canonical SAN", (_n, _o, line) => {
    const chess = new Chess();
    expect(line.moves.length).toBeGreaterThanOrEqual(4);
    expect(line.comments.length).toBe(line.moves.length);
    for (const san of line.moves) {
      const move = chess.move(san, { strict: true });
      expect(normalizeSan(move.san)).toBe(normalizeSan(san));
    }
  });

  it.each(allLines)("%s gives the learner moves to play", (_n, o, line) => {
    // The learner must make at least one move in every line.
    const learnerPlies = line.moves.filter((_, i) => (i % 2 === 0 ? "w" : "b") === o.side).length;
    expect(learnerPlies).toBeGreaterThan(0);
  });

  it.each(STUDY_OPENINGS.map((o) => [o.name, o] as const))("%s has no line that is a prefix of another", (_n, o) => {
    for (const a of o.lines) {
      for (const b of o.lines) {
        if (a === b) continue;
        const isPrefix = a.moves.length <= b.moves.length && a.moves.every((m, i) => b.moves[i] === m);
        expect(isPrefix, `${a.name} is a prefix of ${b.name}`).toBe(false);
      }
    }
  });

  it("every main line is recognised by the book", () => {
    for (const o of STUDY_OPENINGS) {
      const match = lookupOpening(o.lines[0].moves);
      expect(match, o.name).not.toBeNull();
      expect(match!.plies, o.name).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("parseLine", () => {
  it("attaches comments to the preceding move and ignores move numbers", () => {
    const { moves, comments } = parseLine("1.e4 e5 2.Nf3 {Attacks e5.} {Develops.} Nc6 2... a6");
    expect(moves).toEqual(["e4", "e5", "Nf3", "Nc6", "a6"]);
    expect(comments).toEqual([undefined, undefined, "Attacks e5. Develops.", undefined, undefined]);
  });

  it("ignores a leading comment", () => {
    expect(parseLine("{intro} d4").moves).toEqual(["d4"]);
  });
});
