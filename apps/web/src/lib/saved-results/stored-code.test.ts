// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import type { RiasecScores } from "@/store/useAssessmentStore";

import {
  emphasizedLetters,
  labelLetters,
  parseStoredCode,
  storedCodeFor,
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

describe("storedCodeFor", () => {
  it("stores the three letters for an ordinary result", () => {
    expect(storedCodeFor(["I", "R", "A"], { ...flat(2), investigative: 6 }, 7)).toBe("IRA");
  });

  it("stores ALL / NONE from the scores, whatever code the browser sent", () => {
    expect(storedCodeFor(["R", "I", "A"], flat(7), 7)).toBe("ALL");
    expect(storedCodeFor(["R", "I", "A"], flat(0), 7)).toBe("NONE");
  });

  it("stores a one- or two-letter code as sent", () => {
    expect(storedCodeFor(["R", "S"], { ...flat(0), realistic: 3, social: 2 }, 7)).toBe("RS");
    expect(storedCodeFor(["A"], { ...flat(0), artistic: 4 }, 7)).toBe("A");
  });

  it("keeps R-I-A for an equal profile between the extremes", () => {
    expect(storedCodeFor(["R", "I", "A"], flat(3), 7)).toBe("RIA");
  });
});

describe("reading the column", () => {
  it("parses letters and markers", () => {
    expect(parseStoredCode("SEC")).toEqual(["S", "E", "C"]);
    expect(parseStoredCode("ALL")).toBe("ALL");
    expect(parseStoredCode("NONE")).toBe("NONE");
    expect(parseStoredCode("RS")).toEqual(["R", "S"]);
    expect(parseStoredCode("A")).toEqual(["A"]);
  });

  it("labels markers for staff", () => {
    expect(storedCodeLabel(["S", "E", "C"])).toBe("S-E-C");
    expect(storedCodeLabel("ALL")).toBe("All Yes");
    expect(storedCodeLabel("NONE")).toBe("All No");
  });

  it("splits only real code labels into chip letters", () => {
    expect(labelLetters("S-E-C")).toEqual(["S", "E", "C"]);
    expect(labelLetters("R-S")).toEqual(["R", "S"]);
    expect(labelLetters("A")).toEqual(["A"]);
    expect(labelLetters("All Yes")).toBeNull();
    expect(labelLetters("All No")).toBeNull();
  });

  it("bolds every letter for ALL and none for NONE", () => {
    expect(emphasizedLetters("ALL")).toHaveLength(6);
    expect(emphasizedLetters("NONE")).toEqual([]);
    expect(emphasizedLetters(["I", "R", "A"])).toEqual(["I", "R", "A"]);
  });
});
