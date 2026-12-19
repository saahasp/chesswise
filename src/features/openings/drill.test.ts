import { describe, expect, it } from "vitest";
import { chooseLine, chooseOpponentMove, compatibleLines, isLineComplete, judgeLearnerMove, sideToMove } from "./drill";
import { buildOpening } from "./lines";
import type { SrsState } from "./srs";

const T0 = Date.UTC(2026, 0, 1);
const opening = buildOpening({
  id: "t",
  name: "Test",
  eco: "C50",
  side: "w",
  difficulty: "beginner",
  summary: "",
  plans: [],
  structure: "",
  lines: [
    { name: "A", pgn: "e4 e5 Nf3 Nc6 Bc4" },
    { name: "B", pgn: "e4 e5 Nf3 Nf6 Nxe5" },
    { name: "C", pgn: "e4 c5 Nf3 d6 d4" },
  ],
});
const lines = opening.lines;
const first = () => 0;
const last = () => 0.999;

describe("drill logic", () => {
  it("knows whose move it is", () => {
    expect(sideToMove(0)).toBe("w");
    expect(sideToMove(3)).toBe("b");
  });

  it("filters compatible lines", () => {
    expect(compatibleLines(lines, [])).toEqual([0, 1, 2]);
    expect(compatibleLines(lines, ["e4", "e5"])).toEqual([0, 1]);
    expect(compatibleLines(lines, ["e4", "c5"])).toEqual([2]);
    expect(compatibleLines(lines, lines[0].moves)).toEqual([]);
  });

  it("prefers due lines, then new lines", () => {
    const srs: SrsState = {
      "t/0": { box: 2, due: T0 + 1e9, reps: 1, lapses: 0, last: 0 },
      "t/1": { box: 1, due: T0 - 1, reps: 1, lapses: 0, last: 0 },
    };
    expect(chooseLine(lines, [0, 1, 2], srs, T0, last)).toBe(1);
    const noneDue: SrsState = { "t/1": { box: 2, due: T0 + 1e9, reps: 1, lapses: 0, last: 0 } };
    expect(chooseLine(lines, [0, 1, 2], noneDue, T0, last)).toBe(2); // 0 and 2 are new; rng picks the last
  });

  it("chooses among opponent branches", () => {
    const a = chooseOpponentMove(lines, { played: ["e4"], target: 0 }, {}, T0, first);
    const b = chooseOpponentMove(lines, { played: ["e4"], target: 0 }, {}, T0, last);
    expect(new Set([a?.san, b?.san])).toEqual(new Set(["e5", "c5"]));
    expect(a?.san === "c5" ? a.target : b?.target).toBe(2);
  });

  it("keeps the current target when it is in the chosen branch", () => {
    const r = chooseOpponentMove(lines, { played: ["e4", "e5", "Nf3"], target: 1 }, {}, T0, first);
    expect(r?.target).toBe(r?.san === "Nf6" ? 1 : 0);
  });

  it("accepts any move that continues a compatible line", () => {
    const v = judgeLearnerMove(lines, { played: [], target: 0 }, "e4", {}, T0, first);
    expect(v).toEqual({ ok: true, target: 0 });
  });

  it("switches target when the learner plays another line's move", () => {
    const v = judgeLearnerMove(lines, { played: ["e4", "e5", "Nf3", "Nf6"], target: 1 }, "Nxe5", {}, T0, first);
    expect(v).toEqual({ ok: true, target: 1 });
  });

  it("corrects a wrong move with the target line's move", () => {
    const v = judgeLearnerMove(lines, { played: ["e4", "e5"], target: 0 }, "Bc4", {}, T0, first);
    expect(v).toEqual({ ok: false, expected: "Nf3", target: 0 });
  });

  it("detects completion", () => {
    expect(isLineComplete(lines, { played: lines[2].moves, target: 2 })).toBe(true);
    expect(isLineComplete(lines, { played: ["e4"], target: 2 })).toBe(false);
  });
});
