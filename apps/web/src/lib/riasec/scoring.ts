// Copyright (c) 2026 EdTech. All rights reserved.

import type { RiasecQuestion } from "./questions";
import type { RiasecLetter, RiasecTrait } from "./types";
import type { RiasecScores } from "@/store/useAssessmentStore";

// Fixed trait order doubles as the deterministic tie-breaker (PRD FR-4.2).
export const TRAIT_ORDER: readonly RiasecTrait[] = [
  "realistic",
  "investigative",
  "artistic",
  "social",
  "enterprising",
  "conventional",
];

// Short friendly labels. Descriptions of each letter come from the official
// sheet in career-pathways.ts.
export interface TraitMeta {
  letter: RiasecLetter;
  label: string;
}

export const TRAIT_META: Record<RiasecTrait, TraitMeta> = {
  realistic: { letter: "R", label: "Doers" },
  investigative: { letter: "I", label: "Thinkers" },
  artistic: { letter: "A", label: "Creators" },
  social: { letter: "S", label: "Helpers" },
  enterprising: { letter: "E", label: "Persuaders" },
  conventional: { letter: "C", label: "Organizers" },
};

// One to three letters: only types the student scored above 0 enter the code
// (PRD FR-4.1), so a student who said Yes in only one or two types gets a
// one- or two-letter code.
export type HollandCode = readonly RiasecLetter[];

// All six letters by score, ties broken by TRAIT_ORDER (R→I→A→S→E→C), so the
// same answer set always yields the same order (PRD FR-4.1, FR-4.2).
export function rankTraits(scores: RiasecScores): RiasecLetter[] {
  return [...TRAIT_ORDER]
    .sort((a, b) => {
      const diff = scores[b] - scores[a];
      if (diff !== 0) return diff;
      return TRAIT_ORDER.indexOf(a) - TRAIT_ORDER.indexOf(b);
    })
    .map((trait) => TRAIT_META[trait].letter);
}

// The Holland Code by score alone: the top three of rankTraits, without the
// types scored 0. When every type is 0 it is the plain top three, but that
// result shows no code (resultPattern "none").
export function computeHollandCode(scores: RiasecScores): HollandCode {
  const ranked = rankTraits(scores);
  const positive = ranked.filter(
    (letter) => scores[traitForLetter(letter)] > 0,
  );
  return (positive.length > 0 ? positive : ranked).slice(0, 3);
}

// The two answer sets with no dominant interest (PRD FR-4.4): every statement
// answered Yes (each trait at the ceiling) or every one answered No (each trait
// at 0). Neither gets a Holland Code: the results show a fixed paragraph in its
// place. Any other profile, equal scores included, keeps its tie-broken code.
export type ResultPattern = "all" | "none" | "code";
export type UniformPattern = Exclude<ResultPattern, "code">;

export function resultPattern(scores: RiasecScores, max: number): ResultPattern {
  const values = TRAIT_ORDER.map((trait) => scores[trait]);
  if (max > 0 && values.every((value) => value === max)) return "all";
  if (values.every((value) => value === 0)) return "none";
  return "code";
}

// All six types on the same score, short of all Yes / all No: the student's
// tie picks give a code, but the scores point to no pattern, so Results calls
// it inconclusive (PRD FR-4.6).
export function isFlatProfile(scores: RiasecScores, max: number): boolean {
  const values = TRAIT_ORDER.map((trait) => scores[trait]);
  return (
    resultPattern(scores, max) === "code" &&
    values.every((value) => value === values[0])
  );
}

// Shown verbatim, in English in both languages.
export const UNIFORM_RESULT_MESSAGE: Record<UniformPattern, string> = {
  all: "Your assessment results indicate broad interest endorsement across all six RIASEC dimensions. Since all dimensions received equal maximum scores, no distinct dominant interest can be identified. You are encouraged to explore careers and academic programs across all six interest dimensions.",
  none: "Your assessment results indicate that none of the listed activities were endorsed. Consequently, no dominant interest dimension can be identified. You are encouraged to explore other interest activities or seek guidance from a career counselor. You may also retake the assessment if you think your answers did not reflect your interests.",
};

// What the PDF password and the stored row use in place of the code letters.
export const UNIFORM_MARKER: Record<UniformPattern, "ALL" | "NONE"> = {
  all: "ALL",
  none: "NONE",
};

export function formatHollandCode(code: readonly RiasecLetter[]): string {
  return code.join("-");
}

export function traitForLetter(letter: RiasecLetter): RiasecTrait {
  const trait = TRAIT_ORDER.find((t) => TRAIT_META[t].letter === letter);
  if (!trait) throw new Error(`Unknown RIASEC letter: ${letter}`);
  return trait;
}

// Highest possible per-trait score for a bank, used to normalize the radar
// chart. Answers are binary, so the ceiling is one point per item.
export function maxScorePerTrait(questions: readonly RiasecQuestion[]): number {
  const counts = new Map<RiasecTrait, number>();
  for (const q of questions) {
    counts.set(q.trait, (counts.get(q.trait) ?? 0) + 1);
  }
  return Math.max(...counts.values(), 0);
}
