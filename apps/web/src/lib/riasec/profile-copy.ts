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

/** The tiers that share a score among the types shown (never a 0 tier). */
function tiedShownTiers(profile: InterestProfile): ScoreTier[] {
  return shownTiers(profile).filter((tier) => tier.tied);
}

const NEXT_STEPS =
  "Your six scores and the types shown below still describe your interests. You are encouraged to explore them, talk with a guidance counselor, or retake the assessment if you think your answers did not reflect your interests.";

/**
 * What a tied result says in place of a code (PRD FR-4.2): it names the tie
 * and says no code is given. English in both languages, like the FR-4.4
 * paragraphs. `null` for every other status. The results page and PDF add
 * the next steps (tiedResultMessage).
 */
export function tiedResultSummary(profile: InterestProfile): string | null {
  switch (profile.status) {
    case "tied":
    case "unresolved": {
      const groups = tiedShownTiers(profile).map(
        (tier) =>
          `${joinNames(tier.letters)} were equally endorsed (${tier.score})`,
      );
      // A tie among one or two endorsed types has no "top three" to order.
      const what =
        profile.shown.length >= 3
          ? "your top three interest types cannot be put in a distinct order"
          : "your top interest types cannot be put in a distinct order";
      return `Your assessment results show tied scores: ${groups.join("; ")}. Because of this tie, ${what}, so no Holland Code is given.`;
    }
    case "undifferentiated": {
      const score = profile.tiers[0]!.score;
      return `Your assessment results show tied scores: all six types were equally endorsed (${score}), so no type stands out and no Holland Code is given.`;
    }
    default:
      return null;
  }
}

/**
 * The tie statement on the share image (PRD FR-12), which the student
 * publishes: no scores and no ranking words, so it names the tied types only.
 */
export function tiedShareMessage(profile: InterestProfile): string | null {
  switch (profile.status) {
    case "tied":
    case "unresolved": {
      const names = tiedShownTiers(profile).map((tier) => joinNames(tier.letters));
      return `${names.join("; ")} were equally endorsed in my results, so no Holland Code is given.`;
    }
    case "undifferentiated":
      return "All six RIASEC types were equally endorsed in my results, so no Holland Code is given.";
    default:
      return null;
  }
}

/** The tie statement with its next steps (PRD FR-4.2, FR-4.6). */
export function tiedResultMessage(profile: InterestProfile): string | null {
  const summary = tiedResultSummary(profile);
  return summary === null ? null : `${summary} ${NEXT_STEPS}`;
}

/**
 * The PDF's note on a result's limits (PRD FR-4.6). A tied result's
 * statement already carries its next steps, so only all-No has one.
 */
export function statusNote(profile: InterestProfile): string | null {
  return profile.status === "none"
    ? "None of the listed activities was endorsed, so there are no interests to show yet. You can retake the assessment, or talk with a guidance counselor."
    : null;
}

/** What each list of majors and pathways is based on (guideline 18). */
export const PATHWAY_BASIS_NOTE =
  "Each list comes from that one type alone, as given in the RIASEC sheet. No list combines types, and none is ranked.";
