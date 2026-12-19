import { describe, expect, it } from "vitest";
import { areaPath, graphMarkers, graphPoints, linePath, plyFromX, xForPly, yForWin } from "../lib/graph";

describe("eval graph geometry", () => {
  it("maps plies to x and win% to y", () => {
    expect(xForPly(0, 10, 200)).toBe(0);
    expect(xForPly(10, 10, 200)).toBe(200);
    expect(xForPly(5, 10, 200)).toBe(100);
    expect(xForPly(3, 0, 200)).toBe(0);
    expect(yForWin(100, 80)).toBe(0);
    expect(yForWin(0, 80)).toBe(80);
    expect(yForWin(50, 80)).toBe(40);
    expect(yForWin(150, 80)).toBe(0);
  });

  it("inverts x back to the nearest ply", () => {
    expect(plyFromX(0, 10, 200)).toBe(0);
    expect(plyFromX(200, 10, 200)).toBe(10);
    expect(plyFromX(109, 10, 200)).toBe(5);
    expect(plyFromX(111, 10, 200)).toBe(6);
    expect(plyFromX(-50, 10, 200)).toBe(0);
    expect(plyFromX(999, 10, 200)).toBe(10);
    expect(plyFromX(50, 0, 200)).toBe(0);
  });

  it("skips unanalysed positions", () => {
    const pts = graphPoints([50, 60, null, 40], 300, 100);
    expect(pts.map((p) => p.ply)).toEqual([0, 1, 3]);
    expect(pts[1]).toEqual({ ply: 1, x: 100, y: 40, win: 60 });
  });

  it("builds line and closed area paths", () => {
    const pts = graphPoints([50, 100, 0], 200, 100);
    expect(linePath(pts)).toBe("M0,50 L100,0 L200,100");
    expect(areaPath(pts, 100)).toBe("M0,100 L0,50 L100,0 L200,100 L200,100 Z");
    expect(linePath([])).toBe("");
    expect(areaPath([], 100)).toBe("");
  });

  it("places markers on the position after the flagged move", () => {
    const pts = graphPoints([50, 50, 20, 20], 300, 100);
    const m = graphMarkers(pts, ["good", "blunder", "mistake"]);
    expect(m.map((x) => [x.ply, x.quality])).toEqual([
      [2, "blunder"],
      [3, "mistake"],
    ]);
  });
});
