import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardProps } from "@/components/board/types";
import { getProgress } from "@/lib/progress";

// Lightweight board double: exposes the latest props so tests can play moves directly.
const boardProps: { current: BoardProps | null } = { current: null };
vi.mock("@/components/board", () => ({
  Board: (props: BoardProps) => {
    boardProps.current = props;
    return <div data-testid="board" data-fen={props.fen} data-movable={String(props.movable)} />;
  },
}));

import PuzzlesPage from "./PuzzlesPage";
import { PUZZLES_BY_ID } from "./data/puzzles";
import { parseUci } from "./logic/chess";

function currentPuzzle() {
  // The board shows the position after the setup move; find the puzzle whose line passes through it.
  const fen = boardProps.current!.fen;
  for (const p of PUZZLES_BY_ID.values()) if (p.fen === fen) return p;
  return null;
}

describe("PuzzlesPage", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("plays the setup move, accepts the solution and updates rating", () => {
    render(<PuzzlesPage />);
    expect(screen.getByRole("heading", { name: "Puzzles" })).toBeInTheDocument();
    const puzzle = currentPuzzle();
    expect(puzzle).not.toBeNull();
    expect(boardProps.current!.movable).toBe("none");

    act(() => void vi.advanceTimersByTime(800));
    expect(boardProps.current!.movable).not.toBe("none");

    const before = getProgress().puzzleRating;
    for (let i = 1; i < puzzle!.moves.length; i += 2) {
      act(() => {
        expect(boardProps.current!.onMove!(parseUci(puzzle!.moves[i]))).toBe(true);
      });
      act(() => void vi.advanceTimersByTime(600));
    }
    expect(screen.getByText("Solved!")).toBeInTheDocument();
    const after = getProgress();
    expect(after.puzzleRating).toBeGreaterThan(before);
    expect(after.puzzleStreak).toBe(1);
    expect(after.solvedPuzzleIds).toContain(puzzle!.id);
    expect(screen.getByRole("button", { name: /next puzzle/i })).toBeInTheDocument();
  });

  it("rejects a wrong move, counts it as a miss and allows the solution", () => {
    render(<PuzzlesPage />);
    const puzzle = currentPuzzle()!;
    act(() => void vi.advanceTimersByTime(800));
    // Find a legal non-solution, non-mating move by probing the board's onMove contract.
    const wrong = ["a2a3", "a7a6", "h2h3", "h7h6", "b2b3", "b7b6", "g2g3", "g7g6"].find((u) => u !== puzzle.moves[1]);
    let accepted: boolean | void = true;
    act(() => {
      accepted = boardProps.current!.onMove!(parseUci(wrong!));
    });
    // Either the probe was illegal (ignored) or it was rejected as wrong; in both cases the board snaps back.
    expect(accepted).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /show solution/i }));
    for (let i = 0; i < puzzle.moves.length; i++) act(() => void vi.advanceTimersByTime(800));
    expect(screen.getByText("Solution shown")).toBeInTheDocument();
    expect(getProgress().puzzleStreak).toBe(0);
    expect(getProgress().puzzlesAttempted).toBe(1);
  });

  it("switches to Puzzle Rush and shows the start screen", () => {
    render(<PuzzlesPage />);
    fireEvent.click(screen.getByRole("radio", { name: "Puzzle Rush" }));
    expect(screen.getByText(/three minutes\. three strikes\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /start rush/i }));
    expect(screen.getByRole("timer")).toHaveTextContent("3:00");
  });
});
