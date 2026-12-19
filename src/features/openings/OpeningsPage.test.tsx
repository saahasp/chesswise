import { act, fireEvent, render, screen } from "@testing-library/react";
import { Chess } from "chess.js";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardProps } from "@/components/board/types";
import { getProgress, resetProgress } from "@/lib/progress";
import { STUDY_BY_ID } from "./data/studySet";
import { getSrs, resetSrs } from "./srs";
import OpeningsPage from "./OpeningsPage";

// Code only against the Board contract: capture the latest props so tests can "play" moves.
const board: { props: BoardProps | null } = { props: null };
vi.mock("@/components/board", () => ({
  Board: (p: BoardProps) => {
    board.props = p;
    return <div data-testid="board" data-fen={p.fen} data-movable={String(p.movable)} />;
  },
}));

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <OpeningsPage />
    </MemoryRouter>,
  );
}

const now = () => document.querySelector(".op-now");

/** Play a SAN move on the mocked board; returns the board's onMove result. */
function playSan(san: string) {
  const p = board.props!;
  const m = new Chess(p.fen).move(san);
  let result: boolean | void = undefined;
  act(() => {
    result = p.onMove?.({ from: m.from, to: m.to });
  });
  return result;
}

beforeEach(() => {
  localStorage.clear();
  resetProgress();
  resetSrs();
  board.props = null;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("OpeningsPage catalog", () => {
  it("groups openings by first move and filters by search", () => {
    renderAt("/openings");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/learn openings/i);
    expect(screen.getByRole("heading", { name: "1.e4" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "1.d4" })).toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "najdorf" } });
    expect(screen.getByRole("button", { name: "Sicilian Najdorf" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "London System" })).not.toBeInTheDocument();
  });

  it("filters by side", () => {
    renderAt("/openings");
    fireEvent.click(screen.getByRole("radio", { name: "As Black" }));
    expect(screen.queryByRole("button", { name: "Italian Game" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Caro-Kann Defense" })).toBeInTheDocument();
  });

  it("opens an opening's study page", () => {
    renderAt("/openings");
    fireEvent.click(screen.getByRole("button", { name: "Italian Game" }));
    expect(screen.getByRole("heading", { level: 1, name: "Italian Game" })).toBeInTheDocument();
    expect(screen.getByText(/Key plans/i)).toBeInTheDocument();
  });
});

describe("Explorer", () => {
  it("steps through a line, shows comments and names the opening", () => {
    renderAt("/openings?o=italian");
    expect(screen.getByText("Starting position")).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Next move" });
    for (let i = 0; i < 5; i++) fireEvent.click(next);
    expect(now()).toHaveTextContent("Italian Game");
    expect(screen.getByText(/weakest point/i)).toBeInTheDocument();
  });

  it("names positions reached by free moves and offers a way back", () => {
    renderAt("/openings?o=italian");
    playSan("d4");
    expect(screen.getByText(/left the “Giuoco Pianissimo” line/)).toBeInTheDocument();
    expect(now()).toHaveTextContent("Queen's Pawn Game");
    fireEvent.click(screen.getByRole("button", { name: "Back to the line" }));
    expect(screen.getByText("Starting position")).toBeInTheDocument();
  });

  it("free explorer works without a study opening", () => {
    renderAt("/openings?o=explorer");
    playSan("e4");
    playSan("c5");
    expect(now()).toHaveTextContent("Sicilian Defense");
    fireEvent.click(screen.getByRole("button", { name: /Nf3/ }));
    expect(board.props!.fen).toContain("5N2");
  });
});

describe("Drill", () => {
  it("corrects wrong moves and records progress when a line is completed", () => {
    vi.useFakeTimers();
    renderAt("/openings?o=italian&mode=drill");
    const italian = STUDY_BY_ID.get("italian")!;
    const line = italian.lines[2]; // "Two Knights, quiet d3"
    fireEvent.click(screen.getByText(line.name));

    // A wrong first move is rejected with a gentle correction.
    expect(playSan("d4")).toBe(false);
    expect(screen.getByText(/Not quite/)).toBeInTheDocument();
    expect(board.props!.arrows).toEqual([{ from: "e2", to: "e4", color: "green" }]);

    for (let ply = 0; ply < line.moves.length; ply++) {
      if (ply % 2 === 0) {
        expect(playSan(line.moves[ply])).not.toBe(false);
      } else {
        act(() => {
          vi.advanceTimersByTime(1000);
        });
      }
    }
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByText("Line complete")).toBeInTheDocument();
    expect(getProgress().openingsDrilled.italian).toBe(1);
    expect(getSrs()[line.key]).toMatchObject({ box: 1, lapses: 1 });
  });

  it("a clean run promotes the line", () => {
    vi.useFakeTimers();
    renderAt("/openings?o=caro-kann&mode=drill");
    const caro = STUDY_BY_ID.get("caro-kann")!;
    const line = caro.lines[1];
    fireEvent.click(screen.getByText(line.name));
    for (let ply = 0; ply < line.moves.length; ply++) {
      if (ply % 2 === 0) {
        act(() => {
          vi.advanceTimersByTime(1000);
        });
        expect(board.props!.fen.split(" ")[1]).toBe("b");
      } else {
        expect(playSan(line.moves[ply])).not.toBe(false);
      }
    }
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("Line complete — flawless!")).toBeInTheDocument();
    expect(getProgress().openingsDrilled["caro-kann"]).toBe(1);
    expect(getSrs()[line.key]).toMatchObject({ box: 1, lapses: 0 });
  });
});
