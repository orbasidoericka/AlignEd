// Copyright (c) 2026 EdTech. All rights reserved.

import {
  computeHollandCode,
  TRAIT_META,
  TRAIT_ORDER,
  traitForLetter,
  type HollandCode,
} from "./scoring";
import type { RiasecLetter } from "./types";
import type { RiasecScores } from "@/store/useAssessmentStore";

// Ties in the Holland Code (PRD FR-4.2). When types share a score for a place
// in the top three, no fixed letter order decides: the student picks which
// they prefer, one place at a time, in a pop-up on arrival at Results. Ties
// that only touch places 4 to 6 are shown as ties and never asked about.

const LETTERS: readonly RiasecLetter[] = TRAIT_ORDER.map(
  (trait) => TRAIT_META[trait].letter,
);

const scoreOf = (scores: RiasecScores, letter: RiasecLetter) =>
  scores[traitForLetter(letter)];

export interface TieQuestion {
  /** The place in the code being decided, 1 to 3. */
  place: 1 | 2 | 3;
  /** The tied types, listed in R-I-A-S-E-C order for display only. */
  candidates: RiasecLetter[];
  /** Their shared score. */
  score: number;
}

// Fills places 1 to 3 from the highest score down. A place with one leader
// takes it; a place several types share takes the student's next pick, or
// stops there with the question to ask. Picks that are not among the tied
// types (left over from different answers) end the walk the same way, so a
// stale pick can never produce a code.
function walk(
  scores: RiasecScores,
  picks: readonly RiasecLetter[],
): { code: RiasecLetter[]; question: TieQuestion | null } {
  const code: RiasecLetter[] = [];
  const length = codeLength(scores);
  let next = 0;
  while (code.length < length) {
    const left = LETTERS.filter((letter) => !code.includes(letter));
    const top = Math.max(...left.map((letter) => scoreOf(scores, letter)));
    const group = left.filter((letter) => scoreOf(scores, letter) === top);
    if (group.length === 1) {
      code.push(group[0]!);
      continue;
    }
    const pick = picks[next];
    if (pick !== undefined && group.includes(pick)) {
      code.push(pick);
      next++;
      continue;
    }
    return {
      code,
      question: {
        place: (code.length + 1) as TieQuestion["place"],
        candidates: group,
        score: top,
      },
    };
  }
  return { code, question: null };
}

// How many letters the code has: up to three, but only types scored above 0
// (PRD FR-4.1). A zero-score type never fills a place, nor is it ever a tie
// candidate. 0 when nothing scored (the all-No result, which shows no code).
export function codeLength(scores: RiasecScores): number {
  return Math.min(
    3,
    LETTERS.filter((letter) => scoreOf(scores, letter) > 0).length,
  );
}

// The next place the student still has to decide, or null once the code is
// settled (no tie in the top three, or every tied place picked).
export function nextTieQuestion(
  scores: RiasecScores,
  picks: readonly RiasecLetter[],
): TieQuestion | null {
  return walk(scores, picks).question;
}

// The places already decided, in order (all three once the code is settled).
export function settledPlaces(
  scores: RiasecScores,
  picks: readonly RiasecLetter[],
): RiasecLetter[] {
  return walk(scores, picks).code;
}

// The code these scores and picks give, or null while a tied place is open.
export function resolveHollandCode(
  scores: RiasecScores,
  picks: readonly RiasecLetter[],
): HollandCode | null {
  const { code, question } = walk(scores, picks);
  return question ? null : code;
}

// The code everything after the pop-up uses (page, PDF, share, email, saved
// row). Those only render once the choice is made; the fallback is the
// score order for the all-Yes / all-No results, which show no code.
export function studentHollandCode(
  scores: RiasecScores,
  picks: readonly RiasecLetter[],
): HollandCode {
  return resolveHollandCode(scores, picks) ?? computeHollandCode(scores);
}
