// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import {
  hasCode,
  interestProfile,
  passwordSuffix,
  storedCodeValue,
} from "./profile";
import {
  PATHWAY_BASIS_NOTE,
  statusNote,
  tiedResultMessage,
  tiedResultSummary,
} from "./profile-copy";
import type { RiasecScores } from "@/store/useAssessmentStore";

// Scores in R, I, A, S, E, C order.
const scores = (
  r: number,
  i: number,
  a: number,
  s: number,
  e: number,
  c: number,
): RiasecScores => ({
  realistic: r,
  investigative: i,
  artistic: a,
  social: s,
  enterprising: e,
  conventional: c,
});

const profile = (...v: [number, number, number, number, number, number]) =>
  interestProfile(scores(...v), 7);

describe("interestProfile", () => {
  it("gives an ordered code when the top three are distinct", () => {
    const p = profile(1, 6, 5, 4, 0, 2);
    expect(p.status).toBe("clear");
    expect(p.code).toEqual(["I", "A", "S"]);
    expect(p.shown).toEqual(["I", "A", "S"]);
    expect(hasCode(p)).toBe(true);
    expect(storedCodeValue(p)).toBe("IAS");
    expect(passwordSuffix(p)).toBe("IAS");
  });

  it("keeps a short code and never pads it with zero-score types", () => {
    const one = profile(0, 0, 4, 0, 0, 0);
    expect(one.status).toBe("clear");
    expect(one.code).toEqual(["A"]);
    const two = profile(0, 3, 0, 5, 0, 0);
    expect(two.status).toBe("clear");
    expect(two.code).toEqual(["S", "I"]);
    expect(two.others.flatMap((t) => t.letters)).toEqual(["R", "A", "E", "C"]);
  });

  it("shows a tie inside a settled top three as tied, with no code", () => {
    const p = profile(7, 5, 5, 3, 2, 1);
    expect(p.status).toBe("tied");
    expect(p.code).toBeNull();
    expect(p.shown).toEqual(["R", "I", "A"]);
    expect(p.tiers[1]).toMatchObject({ letters: ["I", "A"], tied: true, firstPlace: 2 });
    expect(storedCodeValue(p)).toBe("TIED");
    expect(passwordSuffix(p)).toBe("TIED");
  });

  it("shows two tied positive types as tied, not as a two-letter code", () => {
    const p = profile(3, 0, 0, 3, 0, 0);
    expect(p.status).toBe("tied");
    expect(p.code).toBeNull();
    expect(p.shown).toEqual(["R", "S"]);
  });

  it("is unresolved when four or more types compete for the top three, and keeps them all", () => {
    const boundary = profile(7, 6, 5, 5, 2, 1);
    expect(boundary.status).toBe("unresolved");
    expect(boundary.code).toBeNull();
    expect(boundary.shown).toEqual(["R", "I", "A", "S"]);

    const wide = profile(7, 5, 5, 5, 2, 1);
    expect(wide.status).toBe("unresolved");
    expect(wide.shown).toEqual(["R", "I", "A", "S"]);

    const top = profile(5, 5, 5, 5, 0, 0);
    expect(top.status).toBe("unresolved");
    expect(top.shown).toEqual(["R", "I", "A", "S"]);
    expect(storedCodeValue(top)).toBe("TIED");
  });

  it("calls six equal scores from 1 to 6 undifferentiated", () => {
    const p = profile(4, 4, 4, 4, 4, 4);
    expect(p.status).toBe("undifferentiated");
    expect(p.code).toBeNull();
    expect(p.shown).toHaveLength(6);
    expect(p.others).toEqual([]);
    expect(storedCodeValue(p)).toBe("TIED");
    expect(passwordSuffix(p)).toBe("TIED");
  });

  it("keeps the all-Yes and all-No results as they were", () => {
    const all = profile(7, 7, 7, 7, 7, 7);
    expect(all.status).toBe("all");
    expect(all.shown).toHaveLength(6);
    expect(storedCodeValue(all)).toBe("ALL");
    expect(passwordSuffix(all)).toBe("ALL");
    const none = profile(0, 0, 0, 0, 0, 0);
    expect(none.status).toBe("none");
    expect(none.shown).toEqual([]);
    expect(storedCodeValue(none)).toBe("NONE");
    expect(passwordSuffix(none)).toBe("NONE");
  });

  it("keeps ties among the other types visible", () => {
    const p = profile(7, 6, 5, 2, 2, 0);
    expect(p.status).toBe("clear");
    const others = p.others.map((t) => [t.letters, t.tied]);
    expect(others).toEqual([
      [["S", "E"], true],
      [["C"], false],
    ]);
  });

  it("is deterministic and never invents a code for an unordered profile", () => {
    for (let n = 0; n < 2000; n++) {
      const v = Array.from({ length: 6 }, (_, k) => ((n * (k + 3) + k * 7) >> k) % 8) as [
        number, number, number, number, number, number,
      ];
      const first = profile(...v);
      expect(profile(...v)).toEqual(first);
      if (first.status !== "clear") expect(first.code).toBeNull();
      if (first.status === "clear") expect(first.code!.length).toBeLessThanOrEqual(3);
      if (first.status === "clear" || first.status === "tied" || first.status === "unresolved") {
        const positive = v.filter((x) => x > 0).length;
        expect(first.shown.length).toBeLessThanOrEqual(positive);
      }
      if (first.status === "unresolved") expect(first.shown.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("tie statement (FR-4.2)", () => {
  it("names the tie, gives no code and suggests next steps", () => {
    const message = tiedResultMessage(profile(7, 5, 5, 3, 2, 1));
    expect(message).toBe(
      "Your assessment results show tied scores: Investigative and Artistic were equally endorsed (5). Because of this tie, your top three interest types cannot be put in a distinct order, so no Holland Code is given. Your six scores and the types shown below still describe your interests. You are encouraged to explore them, talk with a guidance counselor, or retake the assessment if you think your answers did not reflect your interests.",
    );
  });

  it("names every type competing for the open places", () => {
    expect(tiedResultSummary(profile(7, 6, 5, 5, 2, 1))).toContain(
      "Artistic and Social were equally endorsed (5)",
    );
    expect(tiedResultSummary(profile(5, 5, 5, 5, 0, 0))).toContain(
      "Realistic, Investigative, Artistic and Social were equally endorsed (5)",
    );
  });

  it("does not speak of a top three when only two types were endorsed", () => {
    const summary = tiedResultSummary(profile(3, 0, 0, 3, 0, 0))!;
    expect(summary).toContain("your top interest types cannot be put in a distinct order");
    expect(summary).not.toContain("top three");
  });

  it("calls an undifferentiated profile tied with no code", () => {
    expect(tiedResultSummary(profile(4, 4, 4, 4, 4, 4))).toBe(
      "Your assessment results show tied scores: all six types were equally endorsed (4), so no type stands out and no Holland Code is given.",
    );
  });

  it("has nothing to say for a clear, all-Yes or all-No result", () => {
    expect(tiedResultMessage(profile(1, 6, 5, 4, 0, 2))).toBeNull();
    expect(tiedResultMessage(profile(7, 7, 7, 7, 7, 7))).toBeNull();
    expect(tiedResultMessage(profile(0, 0, 0, 0, 0, 0))).toBeNull();
  });

  it("leaves the PDF status note to all-No only", () => {
    expect(statusNote(profile(0, 0, 0, 0, 0, 0))).not.toBeNull();
    expect(statusNote(profile(7, 6, 5, 5, 2, 1))).toBeNull();
    expect(statusNote(profile(4, 4, 4, 4, 4, 4))).toBeNull();
  });

  it("never ranks, bands or calls a result invalid", () => {
    const cases: [number, number, number, number, number, number][] = [
      [7, 5, 5, 3, 2, 1],
      [7, 6, 5, 5, 2, 1],
      [4, 4, 4, 4, 4, 4],
    ];
    for (const v of cases) {
      const text = tiedResultMessage(profile(...v))!;
      expect(text).not.toMatch(/invalid|first place|#\d|\blow\b|\bhigh\b|moderate/i);
    }
    expect(PATHWAY_BASIS_NOTE).toMatch(/none is ranked/);
  });
});
