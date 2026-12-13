// Copyright (c) 2026 EdTech. All rights reserved.

import { RIASEC_PATHWAYS } from "./career-pathways";
import type { InterestProfile, ScoreTier } from "./profile";
import type { RiasecLetter } from "./types";

// Student-facing wording for each interest-profile status (PRD FR-4.1 to
// FR-4.6). Shared by the results page, the PDF and the share image so the
// three never drift. English in both languages, like the FR-4.4 paragraphs:
// the Filipino wording waits on the team's translation review. Nothing here
// says a result is "invalid", ranks a tied type, or gives a score band.

const name = (letter: RiasecLetter) => RIASEC_PATHWAYS[letter].name;

export function joinNames(letters: readonly RiasecLetter[]): string {
  const names = letters.map(name);
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The tiers that get a card, in order. */
export function shownTiers(profile: InterestProfile): ScoreTier[] {
  return profile.tiers.filter((tier) =>
    tier.letters.some((letter) => profile.shown.includes(letter)),
  );
}

/** For `unresolved`: the tier that straddles place 3, and how many places remain for it. */
export function contestedTier(
  profile: InterestProfile,
): { tier: ScoreTier; placesLeft: number } | null {
  if (profile.status !== "unresolved") return null;
  const tiers = shownTiers(profile);
  const tier = tiers[tiers.length - 1]!;
  return { tier, placesLeft: 3 - (tier.firstPlace - 1) };
}

/** Under a code the student ordered themselves (PRD FR-4.2). */
export const CHOSEN_ORDER_NOTE =
  "You chose this order for types that tied in score.";

/** The heading over the emblems when there is no ordered code. */
export const NO_CODE_HEADING = "Your top interests";

/**
 * One short explanation of a result with ties or no code (nothing is
 * invented). For `tied`, the code is still shown, so it says the tied
 * letters are not ranked.
 */
export function noCodeSummary(profile: InterestProfile): string {
  switch (profile.status) {
    case "tied": {
      const tied = shownTiers(profile).filter((tier) => tier.tied);
      const groups = tied.map(
        (tier) =>
          `${joinNames(tier.letters)} were equally endorsed (${tier.score})`,
      );
      return `${groups.join(". ")}, so they are tied: their order in your code is not a ranking.`;
    }
    case "unresolved": {
      const contested = contestedTier(profile)!;
      const { tier, placesLeft } = contested;
      const places =
        placesLeft === 1 ? "the last place" : `the last ${placesLeft} places`;
      return `${joinNames(tier.letters)} were equally endorsed (${tier.score}), so they compete for ${places} in your top three. No three-letter code is given, and every one of them is shown.`;
    }
    case "undifferentiated": {
      const score = profile.tiers[0]!.score;
      return `All six types were equally endorsed (${score}), so your interest profile is undifferentiated: no type stands out from the others, and no code is given.`;
    }
    default:
      return "";
  }
}

/**
 * The limits of a result that has no ordered code, with the next steps (PRD
 * FR-4.6). `null` where the result is clear or tied only inside a settled
 * top three.
 */
export function statusNote(profile: InterestProfile): string | null {
  switch (profile.status) {
    case "unresolved":
      return "Because four or more types are competing for your top three, this result cannot say which comes first. Your scores still show how each type compares. Explore every type shown, talk with a guidance counselor, or retake the assessment.";
    case "undifferentiated":
      return "Your scores are the same for all six types, so your answers do not point to one interest more than another. Explore all six types, talk with a guidance counselor, or retake the assessment.";
    case "none":
      return "None of the listed activities was endorsed, so there are no interests to show yet. You can retake the assessment, or talk with a guidance counselor.";
    default:
      return null;
  }
}

/** The words that stand for the result in the PDF and share image headline. */
export function profileHeadline(profile: InterestProfile): string {
  return profile.status === "clear" || profile.status === "tied"
    ? "Your Holland Code"
    : NO_CODE_HEADING;
}
