import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  BOOK_ENTRIES,
  BOOK_MAX_PLIES,
  bookContinuations,
  isBookMove,
  lookupOpening,
  normalizeSan,
} from "./book";

describe("book data", () => {
  it("has a broad set of named positions", () => {
    expect(BOOK_ENTRIES.length).toBeGreaterThanOrEqual(300);
  });

  it("every entry has a valid ECO code and a name", () => {
    for (const e of BOOK_ENTRIES) {
      expect(e.eco, e.name).toMatch(/^[A-E]\d\d$/);
      expect(e.name.length).toBeGreaterThan(2);
    }
  });

  it.each(BOOK_ENTRIES.map((e) => [`${e.eco} ${e.name}`, e] as const))(
    "%s plays legally in canonical SAN",
    (_label, entry) => {
      const chess = new Chess();
      for (const san of entry.moves) {
        const move = chess.move(san, { strict: true });
        expect(normalizeSan(move.san)).toBe(san);
      }
    },
  );

  it("has no duplicate move sequences", () => {
    const seen = new Map<string, string>();
    for (const e of BOOK_ENTRIES) {
      const key = e.moves.join(" ");
      expect(seen.get(key), `${e.name} duplicates ${seen.get(key)}`).toBeUndefined();
      seen.set(key, e.name);
    }
  });
});

describe("lookupOpening", () => {
  it("returns null for an empty or unknown sequence", () => {
    expect(lookupOpening([])).toBeNull();
    expect(lookupOpening(["h3", "h6", "Rh2"])).toBeNull();
    expect(lookupOpening(["Nh3", "h6", "Rg1"])).toEqual({ eco: "A00", name: "Amar Opening", plies: 1 });
  });

  it("finds the longest named prefix", () => {
    const m = lookupOpening(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "h3"]);
    expect(m).toEqual({ eco: "C84", name: "Ruy Lopez: Closed Variation", plies: 10 });
  });

  it("names exact sequences", () => {
    expect(lookupOpening(["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"])).toEqual({
      eco: "B90",
      name: "Sicilian Defense: Najdorf Variation",
      plies: 10,
    });
    expect(lookupOpening(["e4"])?.name).toBe("King's Pawn Game");
  });

  it("ignores check marks and annotations", () => {
    const m = lookupOpening(["e4", "c5", "Nf3", "d6", "Bb5"]);
    expect(m?.name).toBe("Sicilian Defense: Moscow Variation");
    expect(lookupOpening(["e4!", "e5", "Nf3", "Nc6", "Bc4?!"])?.name).toBe("Italian Game");
  });

  it("recognises transpositions by position", () => {
    // Nimzo-Indian reached via the English move order.
    const m = lookupOpening(["c4", "Nf6", "Nc3", "e6", "d4", "Bb4"]);
    expect(m).toEqual({ eco: "E20", name: "Nimzo-Indian Defense", plies: 6 });
  });

  it("stops at the first illegal move without throwing", () => {
    expect(lookupOpening(["e4", "e5", "Ke7"])?.name).toBe("King's Pawn Game");
  });
});

describe("isBookMove", () => {
  it("accepts moves that stay in the book", () => {
    expect(isBookMove([], "e4")).toBe(true);
    expect(isBookMove(["e4", "e5"], "Nf3")).toBe(true);
    expect(isBookMove(["e4", "c5", "Nf3", "d6"], "Bb5+")).toBe(true);
  });

  it("rejects moves that leave the book", () => {
    expect(isBookMove(["e4", "e5"], "Ke2")).toBe(false);
    expect(isBookMove(["e4", "e5", "Nf3"], "Qh4")).toBe(false);
  });

  it("accepts transposed move orders", () => {
    expect(isBookMove(["c4", "Nf6", "Nc3", "e6", "d4"], "Bb4")).toBe(true);
  });

  it("is false beyond the deepest book line", () => {
    const long = Array.from({ length: BOOK_MAX_PLIES + 1 }, () => "Nf3");
    expect(isBookMove(long, "Nf6")).toBe(false);
  });
});

describe("bookContinuations", () => {
  it("lists known replies with names", () => {
    const next = bookContinuations(["e4", "e5", "Nf3", "Nc6"]);
    const sans = next.map((c) => c.san);
    expect(sans).toEqual(expect.arrayContaining(["Bb5", "Bc4", "d4", "Nc3"]));
    expect(next.find((c) => c.san === "Bc4")?.opening?.name).toBe("Italian Game");
  });

  it("returns nothing outside the book", () => {
    expect(bookContinuations(["a3", "h5", "Ra2"])).toEqual([]);
  });
});
