import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { load, remove, save } from "./storage";

describe("storage", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("returns the fallback when a key is missing", () => {
    expect(load("missing", 42)).toBe(42);
    expect(load("missing", { a: 1 })).toEqual({ a: 1 });
  });

  it("round-trips JSON values under the chesswise: prefix", () => {
    save("settings", { sound: true, volume: 0.5, tags: ["a", "b"] });
    expect(localStorage.getItem("chesswise:settings")).toBe(
      JSON.stringify({ sound: true, volume: 0.5, tags: ["a", "b"] }),
    );
    expect(load("settings", null)).toEqual({ sound: true, volume: 0.5, tags: ["a", "b"] });
  });

  it("does not read keys without the prefix", () => {
    localStorage.setItem("settings", JSON.stringify("raw"));
    expect(load("settings", "fallback")).toBe("fallback");
  });

  it("persists falsy values instead of falling back", () => {
    save("zero", 0);
    save("flag", false);
    save("empty", "");
    expect(load("zero", 99)).toBe(0);
    expect(load("flag", true)).toBe(false);
    expect(load("empty", "x")).toBe("");
  });

  it("returns the fallback when stored JSON is corrupt", () => {
    localStorage.setItem("chesswise:broken", "{not json");
    expect(load("broken", "fallback")).toBe("fallback");
  });

  it("removes keys", () => {
    save("temp", 1);
    remove("temp");
    expect(localStorage.getItem("chesswise:temp")).toBeNull();
    expect(load("temp", "gone")).toBe("gone");
  });

  it("swallows errors when storage is full or disabled", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("SecurityError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("SecurityError");
    });
    expect(() => save("k", 1)).not.toThrow();
    expect(() => remove("k")).not.toThrow();
    expect(load("k", "fallback")).toBe("fallback");
  });
});
