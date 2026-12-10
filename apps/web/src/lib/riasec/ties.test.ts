// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import type { RiasecScores } from "@/store/useAssessmentStore";

import {
  codeLength,
  nextTieQuestion,
  resolveHollandCode,
  studentHollandCode,
} from "./ties";

function scores(r: number, i: number, a: number, s: number, e: number, c: number): RiasecScores {
  return {
    realistic: r,
    investigative: i,
    artistic: a,
    social: s,
    enterprising: e,
    conventional: c,
  };
}

describe("ties in the Holland Code", () => {
  it("asks nothing when the top three are distinct", () => {
    const s = scores(1, 6, 5, 4, 2, 0);
    expect(nextTieQuestion(s, [])).toBeNull();
    expect(resolveHollandCode(s, [])).toEqual(["I", "A", "S"]);
  });

  it("asks for 2nd then 3rd when three types tie for places 2 and 3", () => {
    const s = scores(7, 2, 1, 5, 5, 5);
    expect(nextTieQuestion(s, [])).toEqual({
      place: 2,
      candidates: ["S", "E", "C"],
      score: 5,
    });
    expect(resolveHollandCode(s, [])).toBeNull();
    expect(nextTieQuestion(s, ["C"])).toEqual({
      place: 3,
      candidates: ["S", "E"],
      score: 5,
    });
    expect(resolveHollandCode(s, ["C", "S"])).toEqual(["R", "C", "S"]);
  });

  it("asks once when two types tie for the two top places", () => {
    const s = scores(4, 6, 6, 2, 1, 0);
    expect(nextTieQuestion(s, [])?.candidates).toEqual(["I", "A"]);
    expect(nextTieQuestion(s, [])?.place).toBe(1);
    expect(resolveHollandCode(s, ["A"])).toEqual(["A", "I", "R"]);
  });

  it("asks once among four types tied for 3rd", () => {
    const s = scores(7, 6, 4, 4, 4, 4);
    const question = nextTieQuestion(s, []);
    expect(question).toEqual({
      place: 3,
      candidates: ["A", "S", "E", "C"],
      score: 4,
    });
    expect(resolveHollandCode(s, ["E"])).toEqual(["R", "I", "E"]);
  });

  it("asks three times for an all-equal profile", () => {
    const s = scores(3, 3, 3, 3, 3, 3);
    expect(nextTieQuestion(s, [])?.candidates).toHaveLength(6);
    expect(nextTieQuestion(s, ["C"])?.candidates).toHaveLength(5);
    expect(nextTieQuestion(s, ["C", "A"])?.candidates).toHaveLength(4);
    expect(resolveHollandCode(s, ["C", "A", "I"])).toEqual(["C", "A", "I"]);
  });

  it("ignores a tie below the top three", () => {
    const s = scores(7, 6, 5, 2, 2, 2);
    expect(nextTieQuestion(s, [])).toBeNull();
    expect(resolveHollandCode(s, [])).toEqual(["R", "I", "A"]);
  });

  it("never builds a code from a stale pick", () => {
    const s = scores(7, 2, 1, 5, 5, 5);
    expect(resolveHollandCode(s, ["I", "A"])).toBeNull();
    expect(nextTieQuestion(s, ["I"])?.place).toBe(2);
  });

  it("falls back to score order only where no code is shown", () => {
    expect(studentHollandCode(scores(7, 7, 7, 7, 7, 7), [])).toEqual(["R", "I", "A"]);
    expect(studentHollandCode(scores(7, 2, 1, 5, 5, 5), ["E", "C"])).toEqual(["R", "E", "C"]);
  });

  describe("short codes", () => {
    it("holds only the one type with Yes answers", () => {
      const s = scores(3, 0, 0, 0, 0, 0);
      expect(codeLength(s)).toBe(1);
      expect(nextTieQuestion(s, [])).toBeNull();
      expect(resolveHollandCode(s, [])).toEqual(["R"]);
    });

    it("holds two types and never adds a zero-score type", () => {
      const s = scores(3, 0, 0, 2, 0, 0);
      expect(codeLength(s)).toBe(2);
      expect(nextTieQuestion(s, [])).toBeNull();
      expect(studentHollandCode(s, [])).toEqual(["R", "S"]);
    });

    it("asks only between the tied types that got Yes answers", () => {
      const s = scores(3, 0, 0, 3, 0, 0);
      expect(nextTieQuestion(s, [])).toEqual({
        place: 1,
        candidates: ["R", "S"],
        score: 3,
      });
      expect(resolveHollandCode(s, [])).toBeNull();
      expect(nextTieQuestion(s, ["S"])).toBeNull();
      expect(resolveHollandCode(s, ["S"])).toEqual(["S", "R"]);
    });

    it("keeps three letters when three or more types scored", () => {
      expect(codeLength(scores(1, 1, 1, 0, 0, 0))).toBe(3);
      expect(codeLength(scores(1, 1, 1, 1, 0, 0))).toBe(3);
    });
  });
});
