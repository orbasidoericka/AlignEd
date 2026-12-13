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
// inside a tier is a display order, never a rank. A student may optionally
// put the types of a `tied` or `unresolved` profile in order themselves
// ("Arrange tied types", PRD FR-4.2): that order, and only that, turns it
// into a code.
//
//  clear            Places 1..n (n up to 3, only types above 0) are each held
//                   by one type. The only status with an ordered code.
//  tied             The top places are settled as a group, but a tier holds
//                   two or more types. They are shown as tied, with no
//                   ordered code.
//  unresolved       A tier straddles place 3: four or more types compete for
//                   the top three. The leaders and every type in that tier
//                   are shown; no code.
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
  /**
   * The code is the student's own order for types that tied (a `tied` or
   * `unresolved` profile they chose to arrange). The tiers still mark the tie.
   */
  chosenOrder: boolean;
}

const LETTERS: readonly RiasecLetter[] = TRAIT_ORDER.map(
  (trait) => TRAIT_META[trait].letter,
);

export function interestProfile(
  scores: RiasecScores,
  max: number,
  tieOrder?: readonly RiasecLetter[],
): InterestProfile {
  const base = baseProfile(scores, max);
  if (!tieOrder || !isValidTieOrder(base, tieOrder)) return base;
  // For `unresolved`, the contested tier's types the student did not pick
  // move to "See the other types", still marked as tied.
  const contested = base.tiers.find(
    (tier) =>
      tier.letters.some((letter) => !tieOrder.includes(letter)) &&
      tier.letters.some((letter) => tieOrder.includes(letter)),
  );
  const others = contested
    ? [
        {
          ...contested,
          letters: contested.letters.filter(
            (letter) => !tieOrder.includes(letter),
          ),
        },
        ...base.others.filter((tier) => tier !== contested),
      ]
    : base.others;
  return {
    ...base,
    status: "clear",
    code: [...tieOrder],
    shown: [...tieOrder],
    others,
    chosenOrder: true,
  };
}

function baseProfile(scores: RiasecScores, max: number): InterestProfile {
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
      chosenOrder: false,
    };
  }
  if (tiers.length === 1) {
    return {
      status: "undifferentiated",
      tiers,
      code: null,
      shown: [...LETTERS],
      others: [],
      chosenOrder: false,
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
      chosenOrder: false,
    };
  }
  if (anyTie) {
    return {
      status: "tied",
      tiers,
      code: null,
      shown,
      others,
      chosenOrder: false,
    };
  }
  return {
    status: "clear",
    tiers,
    code: shown,
    shown,
    others,
    chosenOrder: false,
  };
}

// The places a student may arrange: the tiers that fill the code, top
// down, each with how many of its types take a place. A `tied` profile
// reorders types inside their tiers (every type of each tier is placed); an
// `unresolved` one also chooses which of the contested tier's types fit the
// last places (`take` below the tier's size). Nothing else can be arranged.
function arrangePlan(
  base: InterestProfile,
): { tier: ScoreTier; take: number }[] {
  if (base.status !== "tied" && base.status !== "unresolved") return [];
  const length = Math.min(
    3,
    base.tiers.reduce(
      (count, tier) => count + (tier.score > 0 ? tier.letters.length : 0),
      0,
    ),
  );
  const plan: { tier: ScoreTier; take: number }[] = [];
  let filled = 0;
  for (const tier of base.tiers) {
    if (tier.score <= 0 || filled >= length) break;
    const take = Math.min(tier.letters.length, length - filled);
    plan.push({ tier, take });
    filled += take;
  }
  return plan;
}

/** True when the profile has tied places a student may optionally arrange. */
export function canArrangeTies(base: InterestProfile): boolean {
  return arrangePlan(base).length > 0;
}

// A student's order is usable only on a `tied` or `unresolved` profile, and
// only when it follows that profile's plan: each tier's places filled by its
// own types, once each. A stale or partial order (answers changed, a
// tampered request) is ignored and the tie stays.
export function isValidTieOrder(
  base: InterestProfile,
  order: readonly RiasecLetter[],
): boolean {
  const plan = arrangePlan(base);
  if (plan.length === 0) return false;
  if (new Set(order).size !== order.length) return false;
  let at = 0;
  for (const { tier, take } of plan) {
    const slice = order.slice(at, at + take);
    if (
      slice.length !== take ||
      !slice.every((letter) => tier.letters.includes(letter))
    ) {
      return false;
    }
    at += take;
  }
  return at === order.length;
}

export interface TieQuestion {
  /** The place being decided, 1 to 3. */
  place: number;
  /** The types still open for that place, in R-I-A-S-E-C order (display only). */
  candidates: RiasecLetter[];
  /** Their shared score. */
  score: number;
}

// Walks the places from the top. An untied tier fills its place by itself; a
// tied tier takes the student's picks one place at a time, and when only one
// type is left for the tier's last place it fills it by itself. Picks that
// do not fit (left over from other answers) stop the walk at that question.
function walkTies(
  base: InterestProfile,
  picks: readonly RiasecLetter[],
): { order: RiasecLetter[]; question: TieQuestion | null } {
  const order: RiasecLetter[] = [];
  let next = 0;
  for (const { tier, take } of arrangePlan(base)) {
    const open = [...tier.letters];
    for (let taken = 0; taken < take; taken++) {
      if (open.length === 1) {
        order.push(open[0]!);
        break;
      }
      const pick = picks[next];
      if (pick === undefined || !open.includes(pick)) {
        return {
          order,
          question: {
            place: order.length + 1,
            candidates: open,
            score: tier.score,
          },
        };
      }
      order.push(pick);
      open.splice(open.indexOf(pick), 1);
      next++;
    }
  }
  return { order, question: null };
}

/** The next tied place the student has not decided, or null once all are. */
export function nextTieQuestion(
  base: InterestProfile,
  picks: readonly RiasecLetter[],
): TieQuestion | null {
  return walkTies(base, picks).question;
}

/** The full order these picks give, or null while a tied place is open. */
export function tieOrderFromPicks(
  base: InterestProfile,
  picks: readonly RiasecLetter[],
): RiasecLetter[] | null {
  if (arrangePlan(base).length === 0) return null;
  const { order, question } = walkTies(base, picks);
  return question ? null : order;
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

/** What the PDF password carries after the nickname (PRD FR-7.3). */
export function passwordSuffix(profile: InterestProfile): string {
  if (profile.status === "all") return "ALL";
  if (profile.status === "none") return "NONE";
  return profile.shown.join("");
}

/** The saved_results.holland_code value (PRD FR-9.1). */
export function storedCodeValue(
  profile: InterestProfile,
): string {
  // The student's own order is theirs to see, not a scored code: the row
  // still records the tie.
  if (profile.chosenOrder) return "TIED";
  if (profile.status === "clear") return (profile.code ?? []).join("");
  if (profile.status === "all") return "ALL";
  if (profile.status === "none") return "NONE";
  return "TIED";
}

/** True when a three-letter (or short) ordered code is shown. */
export function hasCode(profile: InterestProfile): boolean {
  return profile.status === "clear";
}
