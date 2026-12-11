// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import { interestProfile, storedCodeValue } from "@/lib/riasec/profile";
import type { RiasecScores } from "@/store/useAssessmentStore";

import {
  emphasizedLetters,
  labelLetters,
  parseStoredCode,
  storedCodeLabel,
} from "./stored-code";

const flat = (value: number): RiasecScores => ({
  realistic: value,
  investigative: value,
  artistic: value,
  social: value,
  enterprising: value,
  conventional: value,
});

describe("storedCodeValue", () => {
  const value = (scores: RiasecScores) =>
    storedCodeValue(interestProfile(scores, 7));

  it("stores the letters for a result with a clear top three", () => {
    expect(value({ ...flat(2), investigative: 6, realistic: 4, artistic: 3 })).toBe("IRA");
  });

  it("stores ALL / NONE from the scores", () => {
    expect(value(flat(7))).toBe("ALL");
    expect(value(flat(0))).toBe("NONE");
  });

  it("stores a one- or two-letter code, never padded with zero scores", () => {
    expect(value({ ...flat(0), realistic: 3, social: 2 })).toBe("RS");
    expect(value({ ...flat(0), artistic: 4 })).toBe("A");
  });

  it("stores TIED when types share a score across the top three, never a made-up code", () => {
    expect(value(flat(3))).toBe("TIED");
    expect(value({ ...flat(0), realistic: 7, investigative: 5, artistic: 5, social: 3 })).toBe("TIED");
    expect(value({ ...flat(0), realistic: 3, social: 3 })).toBe("TIED");
  });
});

describe("reading the column", () => {
  it("parses letters and markers", () => {
    expect(parseStoredCode("SEC")).toEqual(["S", "E", "C"]);
    expect(parseStoredCode("ALL")).toBe("ALL");
    expect(parseStoredCode("NONE")).toBe("NONE");
    expect(parseStoredCode("TIED")).toBe("TIED");
    expect(parseStoredCode("RS")).toEqual(["R", "S"]);
    expect(parseStoredCode("A")).toEqual(["A"]);
  });

  it("labels markers for staff", () => {
    expect(storedCodeLabel(["S", "E", "C"])).toBe("S-E-C");
    expect(storedCodeLabel("ALL")).toBe("All Yes");
    expect(storedCodeLabel("NONE")).toBe("All No");
    expect(storedCodeLabel("TIED")).toBe("Tied (no code)");
  });

  it("splits only real code labels into chip letters", () => {
    expect(labelLetters("S-E-C")).toEqual(["S", "E", "C"]);
    expect(labelLetters("R-S")).toEqual(["R", "S"]);
    expect(labelLetters("A")).toEqual(["A"]);
    expect(labelLetters("All Yes")).toBeNull();
    expect(labelLetters("All No")).toBeNull();
    expect(labelLetters("Tied (no code)")).toBeNull();
  });

  it("bolds every letter for ALL and none for NONE", () => {
    expect(emphasizedLetters("ALL")).toHaveLength(6);
    expect(emphasizedLetters("NONE")).toEqual([]);
    expect(emphasizedLetters("TIED")).toEqual([]);
    expect(emphasizedLetters(["I", "R", "A"])).toEqual(["I", "R", "A"]);
  });
});
