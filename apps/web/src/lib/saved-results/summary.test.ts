import { describe, expect, it } from "vitest";

import type { SavedResult } from "./repository";
import { parseStoredCode } from "./stored-code";
import { summarize } from "./summary";

const NOW = new Date("2026-10-08T12:00:00Z").getTime();

function result(
  code: string,
  gradeLevel: SavedResult["gradeLevel"],
  createdAt: string,
  age: number | null = 16,
  strand: SavedResult["strand"] = null,
): SavedResult {
  return {
    resultsId: "ALGN-7KQ2-MX9P",
    code: parseStoredCode(code),
    scores: {
      realistic: 1,
      investigative: 1,
      artistic: 1,
      social: 1,
      enterprising: 1,
      conventional: 1,
    },
    maxScore: 7,
    gradeLevel,
    strand,
    age,
    takenOn: createdAt.slice(0, 10),
    createdAt,
  };
}

describe("summarize", () => {
  const summary = summarize(
    [
      result("IRA", "11", "2026-10-01T00:00:00Z", 16, "Field Experience"),
      result("IRA", "12", "2026-10-02T00:00:00Z", 17, "Maritime"),
      result("SEC", "12", "2026-01-01T00:00:00Z", 17, "Maritime"),
      result("ASE", null, "2026-09-20T00:00:00Z", null),
    ],
    NOW,
  );

  it("counts everything and the last 30 days", () => {
    expect(summary.count).toBe(4);
    expect(summary.last30Days).toBe(3);
  });

  it("counts strongest letters in R-I-A-S-E-C order, zeros included", () => {
    expect(summary.byTopLetter).toEqual([
      { letter: "R", count: 0 },
      { letter: "I", count: 2 },
      { letter: "A", count: 1 },
      { letter: "S", count: 1 },
      { letter: "E", count: 0 },
      { letter: "C", count: 0 },
    ]);
  });

  it("ranks codes by count, then alphabetically", () => {
    expect(summary.topCodes).toEqual([
      { code: "I-R-A", count: 2 },
      { code: "A-S-E", count: 1 },
      { code: "S-E-C", count: 1 },
    ]);
  });

  it("counts students per age, youngest first, and averages known ages", () => {
    expect(summary.byAge).toEqual([
      { age: 16, count: 1 },
      { age: 17, count: 2 },
    ]);
    expect(summary.ageNotGiven).toBe(1);
    expect(summary.averageAge).toBe(16.7);
    expect(summarize([], NOW).averageAge).toBeNull();
  });

  it("groups strands by track (Academic first), most common first within", () => {
    expect(summary.byStrand).toEqual([
      { track: "Academic", strand: "Field Experience", count: 1 },
      { track: "Tech-Pro", strand: "Maritime", count: 2 },
    ]);
    expect(summary.strandNotGiven).toBe(1);
  });

  it("totals both tracks, zeros included", () => {
    expect(summary.byTrack).toEqual([
      { track: "Academic", count: 1 },
      { track: "Tech-Pro", count: 2 },
    ]);
    expect(summarize([], NOW).byTrack).toEqual([
      { track: "Academic", count: 0 },
      { track: "Tech-Pro", count: 0 },
    ]);
  });

  it("counts grades, and missing grades only when there are some", () => {
    expect(summary.byGrade).toEqual([
      { grade: "11", count: 1 },
      { grade: "12", count: 2 },
      { grade: "Not given", count: 1 },
    ]);
    expect(summarize([], NOW).byGrade.map((row) => row.grade)).toEqual([
      "11",
      "12",
    ]);
  });
});

describe("summarize with all-Yes / all-No results", () => {
  const summary = summarize(
    [
      result("IRA", "11", "2026-10-01T00:00:00Z"),
      result("ALL", "11", "2026-10-02T00:00:00Z"),
      result("ALL", "12", "2026-10-03T00:00:00Z"),
      result("NONE", "12", "2026-10-04T00:00:00Z"),
    ],
    NOW,
  );

  it("counts them as students but gives them no strongest letter", () => {
    expect(summary.count).toBe(4);
    const led = summary.byTopLetter.reduce((sum, row) => sum + row.count, 0);
    expect(led).toBe(1);
    expect(summary.byTopLetter.find((row) => row.letter === "A")?.count).toBe(0);
  });

  it("ranks them by their label among the codes", () => {
    expect(summary.topCodes).toEqual([
      { code: "All Yes", count: 2 },
      { code: "All No", count: 1 },
      { code: "I-R-A", count: 1 },
    ]);
  });
});
