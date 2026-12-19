/**
 * Spaced-repetition-lite for opening lines (Leitner boxes). Each study line has a box; a clean
 * run promotes it and schedules the next review further out, a run with mistakes sends it back
 * to box 1 (due again tomorrow). Stored locally under `chesswise:openings-srs`.
 */
import { useSyncExternalStore } from "react";
import { load, save } from "@/lib/storage";

export interface LineReview {
  box: number;
  /** Epoch ms when the line is next due. */
  due: number;
  reps: number;
  lapses: number;
  last: number;
}

export type SrsState = Record<string, LineReview>;
export type LineStatus = "new" | "due" | "learning" | "mastered";

const KEY = "openings-srs";
const EVENT = "chesswise:openings-srs";
const DAY = 24 * 60 * 60 * 1000;
/** Interval for each box, in days. Box 0 is unused (new lines have no record). */
export const BOX_INTERVALS_DAYS = [0, 1, 3, 7, 16, 35] as const;
export const MAX_BOX = BOX_INTERVALS_DAYS.length - 1;

export function nextReview(prev: LineReview | undefined, clean: boolean, now: number): LineReview {
  const box = clean ? Math.min((prev?.box ?? 0) + 1, MAX_BOX) : 1;
  return {
    box,
    due: now + BOX_INTERVALS_DAYS[box] * DAY,
    reps: (prev?.reps ?? 0) + 1,
    lapses: (prev?.lapses ?? 0) + (clean ? 0 : 1),
    last: now,
  };
}

export function lineStatus(review: LineReview | undefined, now: number): LineStatus {
  if (!review) return "new";
  if (review.due <= now) return "due";
  return review.box >= 4 ? "mastered" : "learning";
}

/** Human-friendly "in 3 days" style label for when a line is next due. */
export function dueLabel(review: LineReview | undefined, now: number): string {
  if (!review) return "Not practised yet";
  const diff = review.due - now;
  if (diff <= 0) return "Due for review";
  const days = Math.round(diff / DAY);
  if (days <= 0) return "Due later today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

/* ---------------- store ---------------- */

let cache: SrsState | null = null;
function read(): SrsState {
  cache ??= load<SrsState>(KEY, {});
  return cache;
}

export function getSrs(): SrsState {
  return read();
}

export function recordLineResult(lineKey: string, clean: boolean, now = Date.now()): LineReview {
  const review = nextReview(read()[lineKey], clean, now);
  cache = { ...read(), [lineKey]: review };
  save(KEY, cache);
  window.dispatchEvent(new CustomEvent(EVENT));
  return review;
}

export function resetSrs(): void {
  cache = {};
  save(KEY, cache);
  window.dispatchEvent(new CustomEvent(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key.endsWith(KEY)) {
      cache = null;
      cb();
    }
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSrs(): SrsState {
  return useSyncExternalStore(subscribe, read, read);
}
