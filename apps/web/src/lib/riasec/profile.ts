// Copyright (c) 2026 EdTech. All rights reserved.

import {
  resultPattern,
  TRAIT_META,
  TRAIT_ORDER,
  traitForLetter,
} from "./scoring";
import type { RiasecLetter } from "./types";
import type { RiasecScores } from "@/store/useAssessmentStore";

// The student's interest profile, derived from the six scores alone (PRD
// FR-4.1 to FR-4.4, after the finalized RIASEC guidelines 3 to 10). Nothing is
// chosen for the student and no fixed letter order breaks a tie: types that
// share a score form a tier and are listed together. The R-I-A-S-E-C order
// inside a tier is a display order, never a rank. A tie in the top places
// gives no ordered code: the tied types share one place in a code by place
// (`R-I/A`, codeTiers), so the types ahead of the tie keep their place
// (PRD FR-4.2, expert review 2026-12-15).
//
//  clear            Places 1..n (n up to 3, only types above 0) are each held
//                   by one type. The only status with an ordered code.
//  tied             The top places are settled as a group, but a tier holds
//                   two or more types. Code by place, e.g. R-I/A.
//  unresolved       A tier straddles place 3: four or more types compete for
//                   the top three. The leaders and every type in that tier
//                   are shown, e.g. R-I-A/S.
//  undifferentiated All six types share one score from 1 to 6. No code.
//  all / none       Every type at the ceiling / every type at 0. No code
//                   (the fixed FR-4.4 paragraphs).
export type ProfileStatus =
  | "clear"
  | "tied"
  | "unresolved"
  | "undifferentiated"
  | "all"
  | "none";

export interface ScoreTier {
  score: number;
  /** Types sharing this score, in R-I-A-S-E-C order (display only). */
  letters: RiasecLetter[];
  /** Two or more types on a score above 0. A 0 tier is never called a tie. */
  tied: boolean;
  /** The first place the tier occupies, 1-based, counting every type above it. */
  firstPlace: number;
}

export interface InterestProfile {
  status: ProfileStatus;
  /** All six types, highest score first. */
  tiers: ScoreTier[];
  /** The ordered code; only a `clear` profile has one. */
  code: RiasecLetter[] | null;
  /** Types that get a card, in tier order. Empty for `none`. */
  shown: RiasecLetter[];
  /** The tiers that do not (listed under "See the other types"). */
  others: ScoreTier[];
}

const LETTERS: readonly RiasecLetter[] = TRAIT_ORDER.map(
  (trait) => TRAIT_META[trait].letter,
);

export function interestProfile(
  scores: RiasecScores,
  max: number,
): InterestProfile {
  const byScore = new Map<number, RiasecLetter[]>();
  for (const letter of LETTERS) {
    const score = scores[traitForLetter(letter)];
    byScore.set(score, [...(byScore.get(score) ?? []), letter]);
  }
  let before = 0;
  const tiers: ScoreTier[] = [...byScore]
    .sort((a, b) => b[0] - a[0])
    .map(([score, letters]) => {
      const tier = {
        score,
        letters,
        tied: score > 0 && letters.length > 1,
        firstPlace: before + 1,
      };
      before += letters.length;
      return tier;
    });

  const pattern = resultPattern(scores, max);
  if (pattern !== "code") {
    return {
      status: pattern,
      tiers,
      code: null,
      shown: pattern === "all" ? [...LETTERS] : [],
      others: pattern === "all" ? [] : tiers,
    };
  }
  if (tiers.length === 1) {
    return {
      status: "undifferentiated",
      tiers,
      code: null,
      shown: [...LETTERS],
      others: [],
    };
  }

  // Fill places 1 to 3 from the highest score down, using positive types only.
  const positive = tiers.filter((tier) => tier.score > 0);
  const placed: ScoreTier[] = [];
  let count = 0;
  let straddling: ScoreTier | null = null;
  for (const tier of positive) {
    if (count >= 3) break;
    if (count + tier.letters.length > 3) {
      straddling = tier;
      break;
    }
    placed.push(tier);
    count += tier.letters.length;
  }
  const shownTiers = straddling ? [...placed, straddling] : placed;
  const shown = shownTiers.flatMap((tier) => tier.letters);
  const others = tiers.filter((tier) => !shownTiers.includes(tier));
  const anyTie = shownTiers.some((tier) => tier.tied);
  if (straddling) {
    return {
      status: "unresolved",
      tiers,
      code: null,
      shown,
      others,
    };
  }
  if (anyTie) {
    return {
      status: "tied",
      tiers,
      code: null,
      shown,
      others,
    };
  }
  return {
    status: "clear",
    tiers,
    code: shown,
    shown,
    others,
  };
}

/** The tier a shown type belongs to. */
export function tierOf(
  profile: InterestProfile,
  letter: RiasecLetter,
): ScoreTier {
  const tier = profile.tiers.find((candidate) =>
    candidate.letters.includes(letter),
  );
  if (!tier) throw new Error(`Unknown RIASEC letter: ${letter}`);
  return tier;
}

/**
 * The code by place (PRD FR-4.2): each shown tier's letters, highest score
 * first. A `clear` code gives one letter per tier; a `tied` or `unresolved`
 * result keeps its tied types together in one place, so a type that is
 * clearly ahead (R=7 over I=A=5) is never lost in the tie. `null` when no
 * type stands apart (undifferentiated, all-Yes, all-No).
 */
export function codeTiers(profile: InterestProfile): RiasecLetter[][] | null {
  if (
    profile.status !== "clear" &&
    profile.status !== "tied" &&
    profile.status !== "unresolved"
  ) {
    return null;
  }
  return profile.tiers
    .filter((tier) => tier.letters.some((l) => profile.shown.includes(l)))
    .map((tier) => [...tier.letters]);
}

/**
 * A code by place as text: tied types joined by "/" (R-I-A-S-E-C display
 * order, never a rank), places joined by "-". `R-I/A`, `R-I-A/S`, `R/S`. The
 * same as formatHollandCode for a clear code.
 */
export function formatTieredCode(groups: readonly (readonly RiasecLetter[])[]): string {
  return groups.map((group) => group.join("/")).join("-");
}

/** What the PDF password carries after the nickname (PRD FR-7.3). */
export function passwordSuffix(profile: InterestProfile): string {
  if (profile.status === "clear") return (profile.code ?? []).join("");
  if (profile.status === "all") return "ALL";
  if (profile.status === "none") return "NONE";
  return "TIED";
}

/** The saved_results.holland_code value (PRD FR-9.1). */
export function storedCodeValue(
  profile: InterestProfile,
): string {
  if (profile.status === "clear") return (profile.code ?? []).join("");
  if (profile.status === "all") return "ALL";
  if (profile.status === "none") return "NONE";
  return "TIED";
}

/** True when a three-letter (or short) ordered code is shown. */
export function hasCode(profile: InterestProfile): boolean {
  return profile.status === "clear";
}
