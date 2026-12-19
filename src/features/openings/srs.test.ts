import { beforeEach, describe, expect, it } from "vitest";
import { BOX_INTERVALS_DAYS, MAX_BOX, dueLabel, getSrs, lineStatus, nextReview, recordLineResult, resetSrs } from "./srs";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1);

describe("nextReview", () => {
  it("promotes clean runs through the boxes", () => {
    let r = nextReview(undefined, true, T0);
    expect(r).toMatchObject({ box: 1, due: T0 + DAY, reps: 1, lapses: 0 });
    r = nextReview(r, true, T0);
    expect(r.box).toBe(2);
    expect(r.due).toBe(T0 + BOX_INTERVALS_DAYS[2] * DAY);
  });

  it("caps at the last box", () => {
    let r = nextReview(undefined, true, T0);
    for (let i = 0; i < 10; i++) r = nextReview(r, true, T0);
    expect(r.box).toBe(MAX_BOX);
  });

  it("sends a line with mistakes back to box 1", () => {
    const r = nextReview({ box: 4, due: T0, reps: 4, lapses: 0, last: T0 }, false, T0);
    expect(r).toMatchObject({ box: 1, due: T0 + DAY, reps: 5, lapses: 1 });
  });
});

describe("lineStatus / dueLabel", () => {
  it("classifies lines", () => {
    expect(lineStatus(undefined, T0)).toBe("new");
    expect(lineStatus({ box: 2, due: T0 - 1, reps: 2, lapses: 0, last: 0 }, T0)).toBe("due");
    expect(lineStatus({ box: 2, due: T0 + DAY, reps: 2, lapses: 0, last: 0 }, T0)).toBe("learning");
    expect(lineStatus({ box: 4, due: T0 + DAY, reps: 4, lapses: 0, last: 0 }, T0)).toBe("mastered");
  });

  it("labels due dates", () => {
    expect(dueLabel(undefined, T0)).toBe("Not practised yet");
    expect(dueLabel({ box: 1, due: T0, reps: 1, lapses: 0, last: 0 }, T0)).toBe("Due for review");
    expect(dueLabel({ box: 1, due: T0 + DAY, reps: 1, lapses: 0, last: 0 }, T0)).toBe("Due tomorrow");
    expect(dueLabel({ box: 3, due: T0 + 7 * DAY, reps: 1, lapses: 0, last: 0 }, T0)).toBe("Due in 7 days");
  });
});

describe("store", () => {
  beforeEach(() => {
    localStorage.clear();
    resetSrs();
  });

  it("persists results to localStorage", () => {
    recordLineResult("italian/0", true, T0);
    expect(getSrs()["italian/0"].box).toBe(1);
    const raw = JSON.parse(localStorage.getItem("chesswise:openings-srs") ?? "{}");
    expect(raw["italian/0"].due).toBe(T0 + DAY);
  });
});
