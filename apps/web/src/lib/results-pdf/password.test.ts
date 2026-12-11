import { describe, expect, it } from "vitest";

import { interestProfile } from "@/lib/riasec/profile";

import { resultsPdfPassword, resultsTakenOn } from "./password";

const profile = (r: number, i: number, a: number, s: number, e: number, c: number) =>
  interestProfile(
    {
      realistic: r,
      investigative: i,
      artistic: a,
      social: s,
      enterprising: e,
      conventional: c,
    },
    7,
  );

describe("results PDF password", () => {
  it("is the nickname followed by the RIASEC code", () => {
    expect(resultsPdfPassword("MARI", profile(5, 7, 4, 0, 0, 0))).toBe("MARIIRA");
  });

  it("keeps the code's letter order", () => {
    expect(resultsPdfPassword("JUAN", profile(0, 0, 0, 7, 6, 5))).toBe("JUANSEC");
  });

  it("keeps hyphens in the nickname, exactly as the student typed it", () => {
    expect(resultsPdfPassword("MARI-EL", profile(0, 0, 7, 6, 5, 0))).toBe(
      "MARI-ELASE",
    );
  });

  it("ends in ALL or NONE for the all-Yes and all-No results", () => {
    expect(resultsPdfPassword("MARI", profile(7, 7, 7, 7, 7, 7))).toBe("MARIALL");
    expect(resultsPdfPassword("MARI", profile(0, 0, 0, 0, 0, 0))).toBe("MARINONE");
  });

  it("ends in the letters shown when scores are tied, in R-I-A-S-E-C order within a tie", () => {
    // Boundary tie: R and I lead, A and S compete for the last place.
    expect(resultsPdfPassword("MARI", profile(7, 6, 5, 5, 2, 1))).toBe("MARIRIAS");
    // A tie inside a settled top three.
    expect(resultsPdfPassword("MARI", profile(7, 5, 5, 3, 2, 1))).toBe("MARIRIA");
    // All six equal, between the extremes.
    expect(resultsPdfPassword("MARI", profile(4, 4, 4, 4, 4, 4))).toBe("MARIRIASEC");
  });
});

describe("resultsTakenOn", () => {
  it("prefers the completion date", () => {
    const date = resultsTakenOn(
      "2026-09-30T08:00:00.000Z",
      "2026-10-05T08:00:00.000Z",
    );
    expect(date.toISOString()).toBe("2026-09-30T08:00:00.000Z");
  });

  it("falls back to the last save for results saved before completedAt", () => {
    const date = resultsTakenOn(null, "2026-10-05T08:00:00.000Z");
    expect(date.toISOString()).toBe("2026-10-05T08:00:00.000Z");
  });

  it("falls back to today when nothing is stored or it is unreadable", () => {
    const before = Date.now();
    expect(resultsTakenOn(null, null).getTime()).toBeGreaterThanOrEqual(before);
    expect(resultsTakenOn("not a date", null).getTime()).toBeGreaterThanOrEqual(
      before,
    );
  });
});
