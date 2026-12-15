// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import {
  codeTiers,
  formatTieredCode,
  hasCode,
  interestProfile,
  passwordSuffix,
  storedCodeValue,
  tierOf,
} from "./profile";
import {
  LEVEL_WORDS,
  PATHWAY_BASIS_NOTE,
  placeLabel,
  resultStatusLabel,
  statusNote,
  tiedResultMessage,
  tiedResultSummary,
  tiedShareMessage,
} from "./profile-copy";
import { shortCodeNote } from "./short-code";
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

describe("code by place (FR-4.2, expert review 2026-12-15)", () => {
  const tiered = (...v: [number, number, number, number, number, number]) =>
    formatTieredCode(codeTiers(profile(...v)) ?? []);

  it("keeps a type that is clearly ahead of a tie in its own place", () => {
    expect(tiered(7, 5, 5, 3, 2, 1)).toBe("R-I/A");
    expect(tiered(7, 6, 5, 5, 2, 1)).toBe("R-I-A/S");
    expect(tiered(7, 7, 5, 3, 2, 1)).toBe("R/I-A");
    expect(tiered(5, 5, 5, 5, 0, 0)).toBe("R/I/A/S");
    expect(tiered(3, 0, 0, 3, 0, 0)).toBe("R/S");
    expect(tiered(7, 4, 4, 4, 4, 4)).toBe("R-I/A/S/E/C");
  });

  it("is the ordered code itself for a clear result", () => {
    expect(tiered(1, 6, 5, 4, 0, 2)).toBe("I-A-S");
    expect(tiered(0, 3, 0, 5, 0, 0)).toBe("S-I");
  });

  it("has no code by place when no type stands apart", () => {
    expect(codeTiers(profile(4, 4, 4, 4, 4, 4))).toBeNull();
    expect(codeTiers(profile(7, 7, 7, 7, 7, 7))).toBeNull();
    expect(codeTiers(profile(0, 0, 0, 0, 0, 0))).toBeNull();
  });

  it("labels each place in words, ties as ties", () => {
    const p = profile(7, 6, 5, 5, 2, 1);
    expect(placeLabel(tierOf(p, "R"))).toBe("Highest score");
    expect(placeLabel(tierOf(p, "I"))).toBe("Second place");
    expect(placeLabel(tierOf(p, "A"))).toBe("Tied for third place");
    const t03 = profile(7, 5, 5, 3, 2, 1);
    expect(placeLabel(tierOf(t03, "I"))).toBe("Tied for second place");
    expect(placeLabel(tierOf(profile(5, 5, 5, 5, 0, 0), "S"))).toBe(
      "Tied for highest score",
    );
  });
});

describe("tie statement (FR-4.2)", () => {
  it("T03: keeps the highest type and names the tie for second, with next steps", () => {
    const message = tiedResultMessage(profile(7, 5, 5, 3, 2, 1));
    expect(message).toBe(
      "Realistic has your highest score (7). Investigative and Artistic are tied for second place (5). Tied types share one place: their order is not a ranking. Your six scores and the types shown below still describe your interests. You are encouraged to explore them, talk with a guidance counselor, or retake the assessment if you think your answers did not reflect your interests.",
    );
  });

  it("names every place and every type competing for the open places", () => {
    expect(tiedResultSummary(profile(7, 6, 5, 5, 2, 1))).toBe(
      "Realistic has your highest score (7). Investigative is in second place (6). Artistic and Social are tied for third place (5). Tied types share one place: their order is not a ranking.",
    );
    expect(tiedResultSummary(profile(5, 5, 5, 5, 0, 0))).toContain(
      "Realistic, Investigative, Artistic and Social are tied for your highest score (5).",
    );
  });

  it("says only the endorsed types got Yes answers when there are fewer than three", () => {
    const summary = tiedResultSummary(profile(3, 0, 0, 3, 0, 0))!;
    expect(summary).toContain("Realistic and Social are tied for your highest score (3).");
    expect(summary).toContain("Only Realistic and Social got Yes answers.");
    expect(summary).not.toContain("top three");
  });

  it("gives the share image the places without scores", () => {
    expect(tiedShareMessage(profile(7, 5, 5, 3, 2, 1))).toBe(
      "Realistic has my highest score; Investigative and Artistic are tied for second place.",
    );
    expect(tiedShareMessage(profile(7, 5, 5, 3, 2, 1))).not.toMatch(/\d/);
  });

  it("calls an undifferentiated profile tied with no code", () => {
    expect(tiedResultSummary(profile(4, 4, 4, 4, 4, 4))).toBe(
      "Your assessment results show an undifferentiated profile: all six types received the same score (4), so no type stands apart from the others and no Holland Code is given.",
    );
  });

  it("has nothing to say for a clear, all-Yes or all-No result", () => {
    expect(tiedResultMessage(profile(1, 6, 5, 4, 0, 2))).toBeNull();
    expect(tiedResultMessage(profile(7, 7, 7, 7, 7, 7))).toBeNull();
    expect(tiedResultMessage(profile(0, 0, 0, 0, 0, 0))).toBeNull();
  });

  it("names each kind of result apart, never as invalid (expert item 14)", () => {
    expect(resultStatusLabel(profile(1, 6, 5, 4, 0, 2))).toBeNull();
    expect(resultStatusLabel(profile(7, 5, 5, 3, 2, 1))).toBe("Tied result");
    expect(resultStatusLabel(profile(7, 6, 5, 5, 2, 1))).toBe("Tied result");
    expect(resultStatusLabel(profile(4, 4, 4, 4, 4, 4))).toBe("Undifferentiated result");
    expect(resultStatusLabel(profile(7, 7, 7, 7, 7, 7))).toBe("Inconclusive result");
    expect(resultStatusLabel(profile(0, 0, 0, 0, 0, 0))).toBe("Inconclusive result");
  });

  it("does not call an undifferentiated profile a tie", () => {
    expect(tiedResultSummary(profile(4, 4, 4, 4, 4, 4))).not.toMatch(/tied/i);
  });

  it("leaves the PDF status note to all-No only", () => {
    expect(statusNote(profile(0, 0, 0, 0, 0, 0))).not.toBeNull();
    expect(statusNote(profile(7, 6, 5, 5, 2, 1))).toBeNull();
    expect(statusNote(profile(4, 4, 4, 4, 4, 4))).toBeNull();
  });

  it("never calls a result invalid or numbers a place", () => {
    const cases: [number, number, number, number, number, number][] = [
      [7, 5, 5, 3, 2, 1],
      [7, 6, 5, 5, 2, 1],
      [4, 4, 4, 4, 4, 4],
    ];
    for (const v of cases) {
      const text = tiedResultMessage(profile(...v))!;
      expect(text).not.toMatch(/invalid|first place|#\d/i);
    }
    expect(PATHWAY_BASIS_NOTE).toMatch(/none is ranked/);
  });

  // Expert review 2026-12-15: scores and ties are described, never given an
  // interest level ("low interest") there is no basis for.
  it("never gives a score an interest level, for any profile", () => {
    for (let n = 0; n < 2000; n++) {
      const v = Array.from({ length: 6 }, (_, k) => ((n * (k + 5) + k * 3) >> (k % 3)) % 8) as [
        number, number, number, number, number, number,
      ];
      const p = profile(...v);
      const texts = [
        tiedResultMessage(p),
        tiedShareMessage(p),
        statusNote(p),
        shortCodeNote(p.code ?? []),
        ...p.tiers.map((tier) => placeLabel(tier)),
      ];
      for (const text of texts) {
        if (text) expect(text).not.toMatch(LEVEL_WORDS);
      }
    }
  });
});
