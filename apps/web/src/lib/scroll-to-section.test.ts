// Copyright (c) 2026 EdTech. All rights reserved.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { scrollToSection } from "./scroll-to-section";

function addTarget(id: string, flash: boolean): HTMLElement {
  const el = document.createElement("div");
  el.id = id;
  if (flash) el.setAttribute("data-flash", "");
  el.scrollIntoView = vi.fn();
  document.body.append(el);
  return el;
}

describe("scrollToSection", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("returns false when the target is missing", () => {
    expect(scrollToSection("#nope", true)).toBe(false);
  });

  it("scrolls and focuses without flashing a plain target", () => {
    const el = addTarget("plain", false);
    expect(scrollToSection("#plain", true)).toBe(true);
    expect(el.scrollIntoView).toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(el.hasAttribute("data-flashing")).toBe(false);
  });

  it("flashes a data-flash target once the scroll settles, then clears", () => {
    const el = addTarget("row", true);
    scrollToSection("#row", true);
    expect(el.hasAttribute("data-flashing")).toBe(false);

    window.dispatchEvent(new Event("scrollend"));
    expect(el.getAttribute("data-flashing")).toBe("true");

    vi.advanceTimersByTime(2600);
    expect(el.hasAttribute("data-flashing")).toBe(false);
  });

  it("falls back to a timer when scrollend never fires", () => {
    const el = addTarget("row", true);
    scrollToSection("#row", true);
    vi.advanceTimersByTime(1000);
    expect(el.getAttribute("data-flashing")).toBe("true");
  });

  it("flashes immediately when smooth scrolling is off", () => {
    const el = addTarget("row", true);
    scrollToSection("#row", false);
    expect(el.getAttribute("data-flashing")).toBe("true");
  });

  it("restarts the hold on a repeat click", () => {
    const el = addTarget("row", true);
    scrollToSection("#row", false);
    vi.advanceTimersByTime(2000);
    scrollToSection("#row", false);
    vi.advanceTimersByTime(2000);
    // First hold would have ended at 2600ms; the restart keeps it lit.
    expect(el.getAttribute("data-flashing")).toBe("true");
    vi.advanceTimersByTime(700);
    expect(el.hasAttribute("data-flashing")).toBe(false);
  });
});
