// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import {
  isValidAge,
  NICKNAME_MAX_LENGTH,
  sanitizeNickname,
  sanitizeStrandOther,
  STRAND_OTHER_MAX_LENGTH,
  strandLabel,
} from "./types";

describe("sanitizeStrandOther", () => {
  it("keeps letters, spaces, apostrophes and periods", () => {
    // A trailing space stays so the next word can be typed.
    expect(sanitizeStrandOther("Arts & Design 2")).toBe("Arts Design ");
    expect(sanitizeStrandOther("434fgfgf")).toBe("fgfgf");
    expect(sanitizeStrandOther("St. Mary's Tech")).toBe("St. Mary's Tech");
    expect(sanitizeStrandOther("Niño")).toBe("Niño");
  });

  it("drops other symbols, leading and doubled spaces", () => {
    expect(sanitizeStrandOther("  a-b_c/d@e  f")).toBe("abcde f");
  });

  it("caps the length", () => {
    expect(sanitizeStrandOther("a".repeat(100))).toHaveLength(
      STRAND_OTHER_MAX_LENGTH,
    );
  });
});

describe("isValidAge", () => {
  it("accepts any age from 15 up", () => {
    for (const age of ["15", "16", "17", "30", "31", "45", "99"]) {
      expect(isValidAge(age)).toBe(true);
    }
  });

  it("rejects ages under 15, blanks, and non-numbers", () => {
    for (const age of ["", "10", "14", "1", "100", "abc"]) {
      expect(isValidAge(age)).toBe(false);
    }
  });
});

describe("strandLabel", () => {
  it("prints the picked strand as is", () => {
    expect(strandLabel("Sports", "ignored")).toBe("Sports");
  });

  it("prints the typed text for Others, trimmed", () => {
    expect(strandLabel("Others", "  Cookery ")).toBe("Cookery");
  });

  it("is null when nothing is picked or Others has no text", () => {
    expect(strandLabel(null, "Cookery")).toBeNull();
    expect(strandLabel("Others", "   ")).toBeNull();
  });
});

describe("sanitizeNickname", () => {
  it("uppercases whatever is typed", () => {
    expect(sanitizeNickname("mari")).toBe("MARI");
  });

  it("keeps hyphens", () => {
    expect(sanitizeNickname("mari-el")).toBe("MARI-EL");
  });

  it("drops digits and other special characters", () => {
    expect(sanitizeNickname("m4r!_e l@")).toBe("MREL");
  });

  it("caps the length at the maximum", () => {
    expect(sanitizeNickname("abcdefghijkl")).toHaveLength(NICKNAME_MAX_LENGTH);
    expect(sanitizeNickname("abcdefghijkl")).toBe("ABCDEFGH");
  });

  it("returns an empty string when nothing valid is typed", () => {
    expect(sanitizeNickname("123 !!")).toBe("");
  });
});
