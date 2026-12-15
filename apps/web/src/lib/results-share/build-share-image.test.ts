// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it, vi } from "vitest";

import { interestProfile } from "@/lib/riasec/profile";
import { UNIFORM_RESULT_MESSAGE } from "@/lib/riasec/scoring";
import type { RiasecScores } from "@/store/useAssessmentStore";

import {
  drawShareCard,
  emblemMarkup,
  shareCardContent,
  type SharePalette,
} from "./build-share-image";

// Scores in R, I, A, S, E, C order.
const profileOf = (
  r: number,
  i: number,
  a: number,
  s: number,
  e: number,
  c: number,
) => {
  const scores: RiasecScores = {
    realistic: r,
    investigative: i,
    artistic: a,
    social: s,
    enterprising: e,
    conventional: c,
  };
  return interestProfile(scores, 7);
};

// A clear I-A-C code.
const code = profileOf(0, 7, 5, 0, 0, 3);

describe("drawShareCard", () => {
  const palette: SharePalette = {
    card: "#fff",
    foreground: "#000",
    muted: "#333",
    traitInk: "#000",
    traits: { R: "#111", I: "#222", A: "#333", S: "#444", E: "#555", C: "#666" },
  };
  const fonts = { heading: "serif", body: "serif" };
  const fakeContext = () =>
    ({
      fillRect: vi.fn(),
      fillText: vi.fn(),
      drawImage: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      // 20px a character, so a 900px line holds about 45.
      measureText: vi.fn((text: string) => ({ width: text.length * 20 })),
    }) as unknown as CanvasRenderingContext2D;

  it("draws the all-Yes paragraph, wrapped, with no code or badges", () => {
    const ctx = fakeContext();
    const content = shareCardContent(profileOf(7, 7, 7, 7, 7, 7), "en");
    drawShareCard(ctx, content, palette, fonts, null);
    expect(ctx.drawImage).not.toHaveBeenCalled();
    expect(ctx.fill).not.toHaveBeenCalled();
    const drawn = vi.mocked(ctx.fillText).mock.calls.map(([text]) => text);
    expect(drawn).not.toContain("R-I-A");
    const body = drawn.slice(1, -1);
    expect(body.length).toBeGreaterThan(1);
    expect(body.join(" ")).toBe(UNIFORM_RESULT_MESSAGE.all);
  });

  it("draws the three emblems when the browser can load them", () => {
    const ctx = fakeContext();
    const emblems = [{}, {}, {}] as unknown as CanvasImageSource[];
    drawShareCard(ctx, shareCardContent(code), palette, fonts, emblems);
    expect(ctx.drawImage).toHaveBeenCalledTimes(3);
  });

  it("draws one emblem per letter of a short code", () => {
    for (const short of [
      { profile: profileOf(5, 0, 0, 2, 0, 0), letters: ["R", "S"] },
      { profile: profileOf(0, 0, 4, 0, 0, 0), letters: ["A"] },
    ]) {
      const ctx = fakeContext();
      const emblems = short.letters.map(() => ({})) as unknown as CanvasImageSource[];
      drawShareCard(ctx, shareCardContent(short.profile), palette, fonts, emblems);
      expect(ctx.drawImage).toHaveBeenCalledTimes(short.letters.length);
      const drawn = vi.mocked(ctx.fillText).mock.calls.map(([text]) => text);
      expect(drawn).toContain(short.letters.join("-"));
    }
  });

  it("draws a tied code by place with its badges and a scoreless place line", () => {
    for (const [tied, code, letters] of [
      [profileOf(7, 5, 5, 3, 2, 1), "R-I/A", ["R", "I", "A"]],
      [profileOf(7, 6, 5, 5, 2, 1), "R-I-A/S", ["R", "I", "A", "S"]],
    ] as const) {
      const ctx = fakeContext();
      const content = shareCardContent(tied);
      expect(content.code).toBe(code);
      expect(content.traits.map((t) => t.letter)).toEqual(letters);
      expect(content.message).toBeUndefined();
      expect(content.note).not.toMatch(/\d/);
      drawShareCard(ctx, content, palette, fonts, null);
      const drawn = vi.mocked(ctx.fillText).mock.calls.map(([text]) => String(text));
      expect(drawn).toContain(code);
      expect(drawn.join(" ")).toContain("Realistic has my highest score;");
    }
    expect(shareCardContent(profileOf(7, 5, 5, 3, 2, 1)).note).toBe(
      "Realistic has my highest score; Investigative and Artistic are equally endorsed for second place.",
    );
  });

  it("draws the tie statement in place of a code when all six are equal", () => {
    const ctx = fakeContext();
    const content = shareCardContent(profileOf(4, 4, 4, 4, 4, 4));
    expect(content.code).toBe("");
    expect(content.traits).toEqual([]);
    expect(content.message).toMatch(/received the same score in my results, so no Holland Code is given\.$/);
    drawShareCard(ctx, content, palette, fonts, null);
    expect(ctx.drawImage).not.toHaveBeenCalled();
  });

  it("still draws a full card, with each letter, when they cannot load", () => {
    const ctx = fakeContext();
    drawShareCard(ctx, shareCardContent(code), palette, fonts, null);
    expect(ctx.drawImage).not.toHaveBeenCalled();
    const drawn = vi.mocked(ctx.fillText).mock.calls.map(([text]) => text);
    expect(drawn).toEqual(
      expect.arrayContaining(["I", "A", "C", "I-A-C", "Organizers"]),
    );
  });
});

describe("emblemMarkup", () => {
  it("leaves no colour that depends on the page's CSS", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "size-16");
    svg.innerHTML = `<circle fill="currentColor"/><rect fill="var(--trait-foreground)"/><path fill="var(--trait-shade)"/>`;

    const markup = emblemMarkup(svg, {
      trait: "rgb(1, 2, 3)",
      ink: "rgb(4, 5, 6)",
      shade: "rgb(7, 8, 9)",
    });

    expect(markup).not.toMatch(/currentColor|var\(|class=/);
    for (const color of ["rgb(1, 2, 3)", "rgb(4, 5, 6)", "rgb(7, 8, 9)"]) {
      expect(markup).toContain(color);
    }
    expect(markup).toContain('width="252"');
  });
});

describe("shareCardContent", () => {
  it("states the code and its three trait labels", () => {
    const content = shareCardContent(code);
    expect(content.code).toBe("I-A-C");
    expect(content.traits).toEqual([
      { letter: "I", label: "Thinkers" },
      { letter: "A", label: "Creators" },
      { letter: "C", label: "Organizers" },
    ]);
  });

  it("swaps the code for the all-No paragraph, English in both languages", () => {
    const content = shareCardContent(profileOf(0, 0, 0, 0, 0, 0), "fil");
    expect(content.code).toBe("");
    expect(content.traits).toEqual([]);
    expect(content.message).toBe(UNIFORM_RESULT_MESSAGE.none);
  });

  it.each([
    ["clear", profileOf(0, 7, 5, 0, 0, 3)],
    ["tied", profileOf(7, 5, 5, 3, 2, 1)],
    ["unresolved", profileOf(7, 6, 5, 5, 2, 1)],
    ["undifferentiated", profileOf(4, 4, 4, 4, 4, 4)],
  ])("publishes no scores or ranking words for a %s result", (_name, profile) => {
    const content = shareCardContent(profile);
    const text = [
      content.title,
      content.code,
      content.message ?? "",
      content.footer,
      ...content.traits.map((trait) => trait.label),
    ].join(" ");
    expect(text).not.toMatch(/\d|%|best|match|top|rank/i);
  });
});
