import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardProps } from "@/components/board/types";

// --- Mocks: code only against the public contracts ---------------------------------------
vi.mock("@/components/board", () => ({
  Board: (p: BoardProps) => (
    <div data-testid="board" data-fen={p.fen} data-movable={String(p.movable)} data-orientation={p.orientation}>
      <button type="button" onClick={() => p.onMove?.({ from: "e2", to: "e4" })}>
        play e4
      </button>
    </div>
  ),
}));

vi.mock("@/engine", () => {
  const engine = {
    ready: async () => {},
    analyze: async (fen: string) => ({
      fen,
      depth: 12,
      bestMove: "e7e5",
      lines: [{ rank: 1, depth: 12, score: { type: "cp", value: 20 }, pv: ["e7e5"], pvSan: ["e5"] }],
    }),
    botMove: async () => "e7e5",
    stop() {},
    terminate() {},
  };
  return {
    BOT_LEVELS: [
      { id: 1, name: "Pawnly", elo: 400, skill: 0, depth: 1, movetimeMs: 50, blurb: "Just learning." },
      { id: 2, name: "Knightley", elo: 800, skill: 3, depth: 3, movetimeMs: 100, blurb: "Knows the rules." },
    ],
    getEngine: () => engine,
    createEngine: () => engine,
    winProbability: () => 0.5,
    formatScore: () => "+0.20",
  };
});

vi.mock("@/features/coach", () => ({
  coach: {
    getHints: () => [{ level: 1, text: "Control the centre." }],
    explainMove: ({ moveUci }: { moveUci: string }) => ({
      san: moveUci === "e2e4" ? "e4" : moveUci,
      classification: {
        quality: "best",
        cpLoss: 0,
        winBefore: 0.5,
        winAfter: 0.5,
        bestMoveUci: "e2e4",
        bestMoveSan: "e4",
      },
      summary: "A classic first move.",
      themes: ["centre"],
    }),
    describePosition: () => "Balanced position.",
  },
}));

import PlayPage from "./PlayPage";

const renderPage = () =>
  render(
    <MemoryRouter>
      <PlayPage />
    </MemoryRouter>,
  );

describe("PlayPage", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it("starts a game from the setup screen, plays a move, and the bot replies with coach feedback", async () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /pick your sparring partner/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /Knightley/ }));
    fireEvent.click(screen.getByRole("button", { name: "Play Knightley" }));

    const board = screen.getByTestId("board");
    expect(board).toHaveAttribute("data-movable", "w");
    fireEvent.click(screen.getByText("play e4"));
    expect(screen.getByTestId("board")).toHaveAttribute("data-movable", "none");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(screen.getByRole("button", { name: /e5/ })).toBeInTheDocument();
    expect(screen.getByText("A classic first move.")).toBeInTheDocument();
    expect(screen.getByTestId("board")).toHaveAttribute("data-movable", "w");

    // Game persisted for resume.
    const saved = JSON.parse(localStorage.getItem("chesswise:play:game")!);
    expect(saved.moves).toHaveLength(2);

    // Takeback returns to the start.
    fireEvent.click(screen.getByRole("button", { name: /takeback/i }));
    expect(JSON.parse(localStorage.getItem("chesswise:play:game")!).moves).toHaveLength(0);
  });

  it("records the game in progress when the player resigns", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /^Play / }));
    fireEvent.click(screen.getByText("play e4"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    fireEvent.click(screen.getByRole("button", { name: /resign/i }));
    fireEvent.click(screen.getByRole("button", { name: /really resign/i }));
    expect(screen.getByRole("dialog", { name: /you resigned/i })).toBeInTheDocument();
    const progress = JSON.parse(localStorage.getItem("chesswise:progress")!);
    expect(progress.games[0].result).toBe("0-1");
    expect(progress.games[0].pgn).toContain("1. e4 e5");
  });
});
