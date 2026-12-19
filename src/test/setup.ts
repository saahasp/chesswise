import "@testing-library/jest-dom/vitest";

// jsdom doesn't implement scrolling; components call it for scroll restoration / auto-scroll.
if (typeof window !== "undefined") {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  Element.prototype.scrollIntoView ??= function () {};
}
