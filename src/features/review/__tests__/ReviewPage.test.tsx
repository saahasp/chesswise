import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisResult, AnalyzeOptions, EngineApi } from "@/engine/types";

// A deterministic fake engine: evaluation is a function of the position so the review is stable.
vi.mock("@/engine", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/engine")>();
  const { Chess } = await import("chess.js");
  const analyze = async (fen: string, opts?: AnalyzeOptions): Promise<AnalysisResult> => {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true });
    const material = (c: "w" | "b") =>
      chess
        .board()
        .flat()
        .reduce((s, p) => s + (p && p.color === c ? ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 } as const)[p.type] : 0), 0);
    const cp = (material("w") - material("b")) * 100;
    const lines = moves.slice(0, opts?.multiPv ?? 1).map((m, i) => ({
      rank: i + 1,
      depth: opts?.depth ?? 14,
      score: { type: "cp" as const, value: cp - i * 15 },
      pv: [m.lan],
      pvSan: [m.san],
    }));
    return { fen, depth: opts?.depth ?? 14, bestMove: moves[0]?.lan ?? null, lines };
  };
  const createEngine = (): EngineApi => ({
    ready: async () => {},
    analyze,
    botMove: async () => "e2e4",
    stop: () => {},
    terminate: () => {},
  });
  return { ...actual, createEngine, getEngine: createEngine };
});

import ReviewPage from "../ReviewPage";

const PGN = `[White "Alice"]
[Black "Bob"]
[Result "0-1"]

1. f3 e5 2. g4 Qh4# 0-1`;

function renderAt(state?: unknown, search = "") {
  return render(
    <MemoryRouter initialEntries={[{ pathname: "/review", search, state }]}>
      <ReviewPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe("ReviewPage", () => {
  it("shows the importer and reports parse errors", async () => {
    const user = userEvent.setup();
    renderAt();
    expect(screen.getByRole("heading", { name: /turning point/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/paste pgn or fen/i), "1. e4 e5 2. Ke3");
    await user.click(screen.getByRole("button", { name: /review game/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("2.Ke3");
  });

  it("reviews a PGN from router state: summary, navigation and coach", async () => {
    const user = userEvent.setup();
    renderAt({ pgn: PGN });
    expect(screen.getByRole("heading", { name: "Alice vs Bob" })).toBeInTheDocument();
    // analysis completes and the report fills in
    await waitFor(() => expect(screen.queryByText(/Analysing positions/)).not.toBeInTheDocument());
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Black won")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /moves & coach/i }));
    const list = screen.getByRole("list", { name: "Moves" });
    expect(list).toHaveTextContent("Qh4#");

    await user.keyboard("{End}");
    expect(screen.getByRole("heading", { level: 3, name: /Qh4#/ })).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("heading", { level: 3, name: /2\. g4/ })).toBeInTheDocument();
    await user.keyboard("{Home}");
    expect(screen.getByRole("heading", { level: 3, name: /ready when you are/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "e5" }));
    expect(screen.getByRole("heading", { level: 3, name: /1… e5/ })).toBeInTheDocument();
  });

  it("previews an engine line as a variation and returns to the game", async () => {
    const user = userEvent.setup();
    renderAt({ pgn: PGN });
    await user.click(screen.getByRole("radio", { name: /moves & coach/i }));
    const preview = await screen.findAllByRole("button", { name: /Preview on board/ });
    await user.click(preview[0]);
    expect(screen.getByRole("region", { name: "Variation" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /back to game/i }));
    expect(screen.queryByRole("region", { name: "Variation" })).not.toBeInTheDocument();
  });

  it("opens a FEN from the query string as an analysis board", async () => {
    renderAt(undefined, "?fen=" + encodeURIComponent("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"));
    expect(screen.getByRole("heading", { name: /position analysis/i })).toBeInTheDocument();
    expect(screen.getByText(/No moves yet/)).toBeInTheDocument();
  });

  it("opens an empty analysis board and goes back to the importer", async () => {
    const user = userEvent.setup();
    renderAt();
    await user.click(screen.getByRole("button", { name: /open empty board/i }));
    expect(screen.getByRole("heading", { name: /analysis board/i, level: 1 })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /new review/i }));
    expect(screen.getByLabelText(/paste pgn or fen/i)).toBeInTheDocument();
  });

  it("copies the PGN", async () => {
    const user = userEvent.setup(); // installs a clipboard stub
    renderAt({ pgn: PGN });
    await user.click(screen.getByRole("button", { name: /copy pgn/i }));
    await act(async () => {});
    expect(await navigator.clipboard.readText()).toContain("Qh4#");
    expect(await screen.findByText("PGN copied")).toBeInTheDocument();
  });
});
