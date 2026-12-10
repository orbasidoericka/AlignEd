// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import { QUESTIONS, questionText } from "./questions";
import { QUESTION_TEXT_FIL } from "./questions-fil";
import {
  computeHollandCode,
  formatHollandCode,
  maxScorePerTrait,
  rankTraits,
  resultPattern,
  TRAIT_META,
  UNIFORM_RESULT_MESSAGE,
  TRAIT_ORDER,
} from "./scoring";
import type { RiasecScores } from "@/store/useAssessmentStore";

function scores(partial: Partial<RiasecScores>): RiasecScores {
  return {
    realistic: 0,
    investigative: 0,
    artistic: 0,
    social: 0,
    enterprising: 0,
    conventional: 0,
    ...partial,
  };
}

describe("rankTraits", () => {
  it("orders all six letters by score, ties broken R→I→A→S→E→C", () => {
    const ranked = rankTraits(
      scores({ conventional: 6, social: 4, artistic: 4, realistic: 1 }),
    );
    expect(ranked).toEqual(["C", "A", "S", "R", "I", "E"]);
  });

  it("starts with the Holland Code", () => {
    const s = scores({ investigative: 5, enterprising: 3, social: 3 });
    expect(rankTraits(s).slice(0, 3)).toEqual([...computeHollandCode(s)]);
  });
});

describe("computeHollandCode", () => {
  it("returns the three highest-scoring traits in descending order", () => {
    const code = computeHollandCode(
      scores({ investigative: 15, social: 12, artistic: 9, realistic: 3 }),
    );
    expect(code).toEqual(["I", "S", "A"]);
  });

  it("breaks ties by fixed R→I→A→S→E→C order", () => {
    const code = computeHollandCode(
      scores({ social: 10, enterprising: 10, conventional: 10, artistic: 10 }),
    );
    expect(code).toEqual(["A", "S", "E"]);
  });

  // Equal scores still tie-break to R-I-A. The all-Yes and all-No profiles
  // also compute R-I-A here, but the results never show it (resultPattern).
  it("resolves a flat profile to R-I-A (PRD E2)", () => {
    expect(computeHollandCode(scores({}))).toEqual(["R", "I", "A"]);
  });

  it("handles a maxed-out trait at the binary ceiling", () => {
    const code = computeHollandCode(
      scores({ realistic: 7, conventional: 6, social: 5, artistic: 5 }),
    );
    expect(code).toEqual(["R", "C", "A"]);
  });

  it("is deterministic: same scores always yield the same code", () => {
    const input = scores({ realistic: 8, investigative: 8, conventional: 8 });
    expect(computeHollandCode(input)).toEqual(computeHollandCode(input));
  });

  it("breaks an R/E tie in canonical order, yielding RES", () => {
    const code = computeHollandCode(
      scores({
        realistic: 7,
        investigative: 4,
        artistic: 3,
        social: 6,
        enterprising: 7,
        conventional: 2,
      }),
    );
    expect(code).toEqual(["R", "E", "S"]);
  });

  it("breaks an adjacent tie, yielding IAS", () => {
    const code = computeHollandCode(
      scores({
        realistic: 5,
        investigative: 8,
        artistic: 8,
        social: 6,
        enterprising: 4,
        conventional: 3,
      }),
    );
    expect(code).toEqual(["I", "A", "S"]);
  });

  it("breaks two separate ties spanning the top three, yielding RIA", () => {
    const code = computeHollandCode(
      scores({
        realistic: 9,
        investigative: 9,
        artistic: 7,
        social: 7,
        enterprising: 6,
        conventional: 6,
      }),
    );
    expect(code).toEqual(["R", "I", "A"]);
  });

  it("breaks a tie across the third-place boundary by canonical order", () => {
    // A, S, E, C all tie at 4 for the third slot; A wins on R→I→A→S→E→C.
    const code = computeHollandCode(
      scores({
        realistic: 9,
        investigative: 8,
        artistic: 4,
        social: 4,
        enterprising: 4,
        conventional: 4,
      }),
    );
    expect(code).toEqual(["R", "I", "A"]);
  });

  it("ignores object insertion order", () => {
    const base: RiasecScores = {
      realistic: 7,
      investigative: 4,
      artistic: 3,
      social: 6,
      enterprising: 7,
      conventional: 2,
    };
    const reordered: RiasecScores = {
      conventional: 2,
      enterprising: 7,
      social: 6,
      artistic: 3,
      investigative: 4,
      realistic: 7,
    };
    expect(computeHollandCode(reordered)).toEqual(computeHollandCode(base));
    expect(computeHollandCode(reordered)).toEqual(["R", "E", "S"]);
  });

  it("returns exactly three letters", () => {
    expect(computeHollandCode(scores({}))).toHaveLength(3);
  });
});

describe("resultPattern", () => {
  const all = (value: number) =>
    scores({
      realistic: value,
      investigative: value,
      artistic: value,
      social: value,
      enterprising: value,
      conventional: value,
    });

  it("is 'all' when every trait is at the ceiling (all 42 Yes)", () => {
    expect(resultPattern(all(7), 7)).toBe("all");
  });

  it("is 'none' when every trait is 0 (all 42 No)", () => {
    expect(resultPattern(all(0), 7)).toBe("none");
  });

  it("is 'code' for an equal profile between the extremes", () => {
    expect(resultPattern(all(3), 7)).toBe("code");
  });

  it("is 'code' when only some traits are maxed", () => {
    expect(resultPattern(scores({ realistic: 7, social: 7 }), 7)).toBe("code");
    expect(resultPattern({ ...all(7), conventional: 6 }, 7)).toBe("code");
  });

  it("carries the two fixed paragraphs verbatim", () => {
    expect(UNIFORM_RESULT_MESSAGE.all).toBe(
      "Your assessment results indicate broad interest endorsement across all six RIASEC dimensions. Since all dimensions received equal maximum scores, no distinct dominant interest can be identified. You are encouraged to explore careers and academic programs across all six interest dimensions.",
    );
    expect(UNIFORM_RESULT_MESSAGE.none).toBe(
      "Your assessment results indicate that none of the listed activities were endorsed. Consequently, no dominant interest dimension can be identified. You are encouraged to explore other interest activities or seek guidance from a career counselor. You may also retake the assessment if you think your answers did not reflect your interests.",
    );
  });
});

describe("formatHollandCode", () => {
  it("joins letters with hyphens", () => {
    expect(formatHollandCode(["I", "S", "A"])).toBe("I-S-A");
  });
});

describe("trait metadata", () => {
  it("maps each trait to a unique letter", () => {
    const letters = TRAIT_ORDER.map((trait) => TRAIT_META[trait].letter);
    expect(new Set(letters).size).toBe(6);
    expect(letters).toEqual(["R", "I", "A", "S", "E", "C"]);
  });
});

describe("maxScorePerTrait", () => {
  it("computes the ceiling for the bank (7 binary items per trait)", () => {
    expect(maxScorePerTrait(QUESTIONS)).toBe(7);
  });
});

describe("question bank", () => {
  it("holds the 42 statements of the printed instrument", () => {
    expect(QUESTIONS).toHaveLength(42);
  });

  it("is balanced with the same number of items per trait", () => {
    const counts = new Map<string, number>();
    for (const q of QUESTIONS) {
      counts.set(q.trait, (counts.get(q.trait) ?? 0) + 1);
    }
    expect([...counts.values()]).toEqual([7, 7, 7, 7, 7, 7]);
  });

  it("has unique question ids", () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });

  it("has a Filipino translation for every statement and no extras", () => {
    expect(Object.keys(QUESTION_TEXT_FIL).sort()).toEqual(
      QUESTIONS.map((q) => q.id).sort(),
    );
    for (const q of QUESTIONS) {
      expect(questionText(q, "fil")).toBe(QUESTION_TEXT_FIL[q.id]);
      expect(questionText(q, "fil").trim()).not.toBe("");
      expect(questionText(q, "en")).toBe(q.text);
    }
  });
});
