// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import { QUESTIONS, questionText } from "./questions";
import { QUESTION_TEXT_FIL } from "./questions-fil";
import {
  formatHollandCode,
  maxScorePerTrait,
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

  it("is 'code' for an equal profile between the extremes (profile.ts calls it undifferentiated)", () => {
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
