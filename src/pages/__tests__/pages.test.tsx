import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LandingPage from "@/pages/LandingPage";
import AboutPage from "@/pages/AboutPage";
import NotFoundPage from "@/pages/NotFoundPage";
import { getProgress, updateProgress } from "@/lib/progress";

const wrap = (ui: React.ReactNode, path = "/") => render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

describe("pages", () => {
  beforeEach(() => localStorage.clear());

  it("landing has the primary CTAs and hides progress for new players", () => {
    wrap(<LandingPage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Play the coach" })).toHaveAttribute("href", "/play");
    expect(screen.getByRole("link", { name: "Try a puzzle" })).toHaveAttribute("href", "/puzzles");
    expect(screen.queryByText("Welcome back")).not.toBeInTheDocument();
  });

  it("landing shows the progress strip once there is progress", () => {
    updateProgress((p) => ({ ...p, puzzlesAttempted: 3, puzzlesSolved: 2, puzzleRating: 1234 }));
    wrap(<LandingPage />);
    expect(screen.getByText("Welcome back")).toBeInTheDocument();
    expect(screen.getByText("1234")).toBeInTheDocument();
  });

  it("hint demo steps through the ladder on click", async () => {
    const user = userEvent.setup();
    wrap(<LandingPage />);
    await user.click(screen.getByRole("button", { name: /the move/i }));
    expect(screen.getByText(/Nc7\+ forks/)).toBeInTheDocument();
  });

  it("about resets local data after confirming", async () => {
    const user = userEvent.setup();
    updateProgress((p) => ({ ...p, puzzlesSolved: 9 }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    wrap(<AboutPage />);
    expect(screen.getByRole("link", { name: /send feedback/i })).toHaveAttribute("target", "_blank");
    await user.click(screen.getByRole("button", { name: "Reset my local data" }));
    expect(confirm).toHaveBeenCalled();
    expect(getProgress().puzzlesSolved).toBe(0);
    confirm.mockRestore();
  });

  it("404 shows the missing path", () => {
    wrap(<NotFoundPage />, "/nope");
    expect(screen.getByText("/nope")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the start" })).toHaveAttribute("href", "/");
  });
});
