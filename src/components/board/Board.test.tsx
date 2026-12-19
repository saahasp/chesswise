import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chess } from "chess.js";
import { Board } from "./Board";
import type { BoardMove, BoardProps } from "./types";
import { parseFenPieces, squareToXY, trackPieces, xyToSquare } from "./geometry";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const PROMO = "8/P6k/8/8/8/8/8/K7 w - - 0 1";

const cell = (container: HTMLElement, sq: string) =>
  container.querySelector<HTMLElement>(`.cw-board__squares [data-square="${sq}"]`)!;

function setup(props: Partial<BoardProps> = {}) {
  const onMove = vi.fn<(m: BoardMove) => boolean | void>();
  const user = userEvent.setup();
  const utils = render(<Board fen={START} onMove={onMove} {...props} />);
  return { ...utils, onMove, user };
}

/** A tiny controlled host that applies accepted moves, like a real page would. */
function Host({ initial = START }: { initial?: string }) {
  const [fen, setFen] = useState(initial);
  return (
    <Board
      fen={fen}
      onMove={(m) => {
        const c = new Chess(fen);
        c.move(m);
        setFen(c.fen());
      }}
    />
  );
}

describe("<Board />", () => {
  it("renders 32 pieces from the start position", () => {
    const { container } = setup();
    expect(container.querySelectorAll(".cw-board__piece")).toHaveLength(32);
    expect(screen.getByRole("gridcell", { name: "g1, white knight" })).toBeInTheDocument();
    expect(screen.getByRole("gridcell", { name: "e8, black king" })).toBeInTheDocument();
    expect(screen.getAllByRole("gridcell")).toHaveLength(64);
  });

  it("plays e2e4 with click-click", async () => {
    const { container, onMove, user } = setup();
    await user.click(cell(container, "e2"));
    expect(cell(container, "e2")).toHaveAttribute("aria-selected", "true");
    expect(container.querySelectorAll("[data-target]")).toHaveLength(2);
    await user.click(cell(container, "e4"));
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith({ from: "e2", to: "e4" });
  });

  it("ignores illegal moves", async () => {
    const { container, onMove, user } = setup();
    await user.click(cell(container, "e2"));
    await user.click(cell(container, "e5"));
    expect(onMove).not.toHaveBeenCalled();
    // An opponent piece cannot be selected on white's turn.
    await user.click(cell(container, "e7"));
    await user.click(cell(container, "e5"));
    expect(onMove).not.toHaveBeenCalled();
  });

  it("toggles selection off when the selected piece is clicked again, and on right-click", async () => {
    const { container, user } = setup();
    await user.click(cell(container, "g1"));
    expect(cell(container, "g1")).toHaveAttribute("aria-selected", "true");
    await user.click(cell(container, "g1"));
    expect(cell(container, "g1")).toHaveAttribute("aria-selected", "false");
    await user.click(cell(container, "g1"));
    fireEvent.contextMenu(cell(container, "g1"));
    expect(cell(container, "g1")).toHaveAttribute("aria-selected", "false");
  });

  it("shows capture rings for captures", async () => {
    const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
    const { container, user } = setup({ fen });
    await user.click(cell(container, "e4"));
    expect(cell(container, "d5").querySelector('[data-target="capture"]')).not.toBeNull();
    expect(cell(container, "e5").querySelector('[data-target="move"]')).not.toBeNull();
  });

  it("opens the promotion picker and reports the chosen piece", async () => {
    const { container, onMove, user } = setup({ fen: PROMO });
    await user.click(cell(container, "a7"));
    await user.click(cell(container, "a8"));
    expect(onMove).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: /promotion/i });
    expect(dialog.querySelectorAll("button")).toHaveLength(4);
    await user.click(screen.getByRole("button", { name: "Promote to knight" }));
    expect(onMove).toHaveBeenCalledWith({ from: "a7", to: "a8", promotion: "n" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cancels the promotion picker with Escape", async () => {
    const { container, onMove, user } = setup({ fen: PROMO });
    await user.click(cell(container, "a7"));
    await user.click(cell(container, "a8"));
    expect(screen.getByRole("button", { name: "Promote to queen" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("flips coordinates and square order with orientation", () => {
    const { container, rerender } = setup();
    const ranks = () =>
      Array.from(container.querySelectorAll(".cw-sq__coord--rank")).map((n) => n.textContent);
    const files = () =>
      Array.from(container.querySelectorAll(".cw-sq__coord--file")).map((n) => n.textContent);
    expect(ranks()).toEqual(["8", "7", "6", "5", "4", "3", "2", "1"]);
    expect(files()).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"]);
    expect(screen.getAllByRole("gridcell")[0]).toHaveAttribute("data-square", "a8");

    rerender(<Board fen={START} orientation="b" />);
    expect(ranks()).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(files()).toEqual(["h", "g", "f", "e", "d", "c", "b", "a"]);
    expect(screen.getAllByRole("gridcell")[0]).toHaveAttribute("data-square", "h1");
  });

  it("hides coordinates when showCoordinates is false", () => {
    const { container } = setup({ showCoordinates: false });
    expect(container.querySelector(".cw-sq__coord")).toBeNull();
  });

  it('blocks all interaction when movable="none"', async () => {
    const { container, onMove, user } = setup({ movable: "none" });
    await user.click(cell(container, "e2"));
    expect(cell(container, "e2")).toHaveAttribute("aria-selected", "false");
    expect(container.querySelector("[data-target]")).toBeNull();
    await user.click(cell(container, "e4"));
    expect(onMove).not.toHaveBeenCalled();
  });

  it("only lets the configured color move", async () => {
    const { container, onMove, user } = setup({ movable: "b" });
    await user.click(cell(container, "e2"));
    await user.click(cell(container, "e4"));
    expect(onMove).not.toHaveBeenCalled();
  });

  it("supports keyboard selection and moves", async () => {
    const { container, onMove, user } = setup();
    cell(container, "e2").focus();
    await user.keyboard("{Enter}");
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(cell(container, "e4")).toHaveFocus();
    expect(cell(container, "e4")).toHaveAttribute("tabindex", "0");
    expect(cell(container, "e2")).toHaveAttribute("tabindex", "-1");
    await user.keyboard(" ");
    expect(onMove).toHaveBeenCalledWith({ from: "e2", to: "e4" });
  });

  it("highlights the king in check, last move and custom highlights", () => {
    const fen = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    const { container } = setup({
      fen,
      lastMove: { from: "d8", to: "h4" },
      highlights: [{ square: "a1", kind: "bad" }],
    });
    expect(cell(container, "e1").querySelector('[data-highlight="check"]')).not.toBeNull();
    expect(cell(container, "h4").querySelector('[data-highlight="lastMove"]')).not.toBeNull();
    expect(cell(container, "a1").querySelector('[data-highlight="bad"]')).not.toBeNull();
  });

  it("draws arrows, including knight L-shapes", () => {
    const { container } = setup({
      arrows: [
        { from: "e2", to: "e4" },
        { from: "g1", to: "f3", color: "blue" },
      ],
    });
    const arrows = container.querySelectorAll("[data-arrow]");
    expect(arrows).toHaveLength(2);
    const knight = container.querySelector('[data-arrow="g1f3"] polyline')!;
    expect(knight.getAttribute("points")!.split(" ")).toHaveLength(3);
  });

  it("keeps piece identity when the controlled fen advances", async () => {
    const user = userEvent.setup();
    const { container } = render(<Host />);
    const before = container.querySelector('.cw-board__piece[data-square="e2"]');
    await user.click(cell(container, "e2"));
    await user.click(cell(container, "e4"));
    const after = container.querySelector('.cw-board__piece[data-square="e4"]');
    expect(after).toBe(before);
    expect(container.querySelectorAll(".cw-board__piece")).toHaveLength(32);
  });

  it("survives an invalid fen", () => {
    const { container } = setup({ fen: "zzz/9 x" });
    expect(container.querySelectorAll(".cw-board__piece")).toHaveLength(0);
    expect(screen.getAllByRole("gridcell")).toHaveLength(64);
  });
});

describe("geometry", () => {
  it("round-trips square coordinates in both orientations", () => {
    for (const o of ["w", "b"] as const) {
      for (const sq of ["a1", "h8", "e4", "c7"]) {
        const { x, y } = squareToXY(sq, o);
        expect(xyToSquare(x, y, o)).toBe(sq);
      }
    }
  });

  it("tracks moved pieces by nearest same-kind match", () => {
    let id = 0;
    const prev = trackPieces([], parseFenPieces(START), () => ++id);
    const e2 = prev.find((p) => p.square === "e2")!;
    const next = trackPieces(
      prev,
      parseFenPieces("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"),
      () => ++id,
    );
    expect(next.find((p) => p.square === "e4")!.id).toBe(e2.id);
    expect(id).toBe(32);
  });
});
