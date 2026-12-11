// Copyright (c) 2026 EdTech. All rights reserved.

import { TRAIT_META, TRAIT_ORDER } from "@/lib/riasec/scoring";
import {
  GRADE_LEVELS,
  SHS_TRACKS,
  trackOfStrand,
  type RiasecLetter,
  type ShsStrand,
  type ShsTrack,
} from "@/lib/riasec/types";

import type { SavedResult } from "./repository";
import { isUniformMarker, storedCodeLabel } from "./stored-code";

// Totals for the admin page, from the saved rows it loaded.

export interface ResultsSummary {
  count: number;
  last30Days: number;
  // How many students have each letter as their strongest, in R-I-A-S-E-C order.
  // All-Yes / all-No results have no strongest letter and are not counted.
  byTopLetter: { letter: RiasecLetter; count: number }[];
  // Most common full codes ("I-R-A", or "All Yes" / "All No"), most frequent
  // first. Results saved as TIED have no code and are not in this list.
  topCodes: { code: string; count: number }[];
  // Results with no ordered code because types tied for the top three, or all
  // six were equal (saved as TIED).
  tiedCount: number;
  byGrade: { grade: string; count: number }[];
  // Students per track, Academic then Tech-Pro, both always listed.
  byTrack: { track: ShsTrack; count: number }[];
  // Students per strand, grouped by track (track order), most common first
  // within a track; only strands someone is in.
  byStrand: { track: ShsTrack; strand: ShsStrand; count: number }[];
  // Rows saved without a strand (before strands were saved).
  strandNotGiven: number;
  // Students per age, youngest first; only ages someone actually has.
  byAge: { age: number; count: number }[];
  // Rows saved without an age (before ages were saved).
  ageNotGiven: number;
  // Mean age to one decimal, or null when no row has an age.
  averageAge: number | null;
}

const DAY = 24 * 60 * 60 * 1000;

export function summarize(
  results: readonly SavedResult[],
  now = Date.now(),
  topCodeCount = 10,
): ResultsSummary {
  const topLetters = new Map<RiasecLetter, number>();
  const codes = new Map<string, number>();
  const grades = new Map<string, number>();
  const strands = new Map<ShsStrand, number>();
  const ages = new Map<number, number>();
  let strandNotGiven = 0;
  let ageNotGiven = 0;
  let last30Days = 0;
  let tiedCount = 0;

  for (const result of results) {
    if (!isUniformMarker(result.code)) {
      const [first] = result.code;
      if (first) topLetters.set(first, (topLetters.get(first) ?? 0) + 1);
    }
    if (result.code === "TIED") tiedCount++;
    else {
      const code = storedCodeLabel(result.code);
      codes.set(code, (codes.get(code) ?? 0) + 1);
    }
    const grade = result.gradeLevel ?? "Not given";
    grades.set(grade, (grades.get(grade) ?? 0) + 1);
    if (result.strand === null) strandNotGiven++;
    else strands.set(result.strand, (strands.get(result.strand) ?? 0) + 1);
    if (result.age === null) ageNotGiven++;
    else ages.set(result.age, (ages.get(result.age) ?? 0) + 1);
    if (now - new Date(result.createdAt).getTime() <= 30 * DAY) last30Days++;
  }

  const byAge = [...ages]
    .map(([age, count]) => ({ age, count }))
    .sort((a, b) => a.age - b.age);
  const withAge = results.length - ageNotGiven;
  const ageTotal = byAge.reduce((sum, row) => sum + row.age * row.count, 0);

  return {
    count: results.length,
    last30Days,
    byTopLetter: TRAIT_ORDER.map((trait) => {
      const letter = TRAIT_META[trait].letter;
      return { letter, count: topLetters.get(letter) ?? 0 };
    }),
    tiedCount,
    topCodes: [...codes]
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
      .slice(0, topCodeCount),
    byGrade: [...GRADE_LEVELS, "Not given"]
      .map((grade) => ({ grade, count: grades.get(grade) ?? 0 }))
      .filter((row) => row.grade !== "Not given" || row.count > 0),
    byTrack: SHS_TRACKS.map((track) => ({
      track,
      count: [...strands]
        .filter(([strand]) => trackOfStrand(strand) === track)
        .reduce((sum, [, count]) => sum + count, 0),
    })),
    byStrand: [...strands]
      .map(([strand, count]) => ({ track: trackOfStrand(strand), strand, count }))
      .sort(
        (a, b) =>
          SHS_TRACKS.indexOf(a.track) - SHS_TRACKS.indexOf(b.track) ||
          b.count - a.count ||
          a.strand.localeCompare(b.strand),
      ),
    strandNotGiven,
    byAge,
    ageNotGiven,
    averageAge: withAge ? Math.round((ageTotal / withAge) * 10) / 10 : null,
  };
}
