// Copyright (c) 2026 EdTech. All rights reserved.

import { RIASEC_PATHWAYS } from "./career-pathways";
import type { InterestProfile, ScoreTier } from "./profile";
import type { RiasecLetter } from "./types";

// Student-facing wording for each interest-profile status (PRD FR-4.1 to
// FR-4.6). Shared by the results page, the PDF and the share image so the
// three never drift. English in both languages, like the FR-4.4 paragraphs:
// the Filipino wording waits on the team's translation review. Nothing here
// says a result is "invalid", orders tied types, or gives a score an
// interest level (LEVEL_WORDS).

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

const NEXT_STEPS =
  "Your six scores and the types shown below still describe your interests. You are encouraged to explore them, talk with a guidance counselor, or retake the assessment if you think your answers did not reflect your interests.";

/**
 * Words that would give a score an interest level. Result wording describes
 * the scores and the ties only: there is no established basis for calling a
 * score "low" or "high" interest (expert review 2026-12-15). Tests hold every
 * result statement to this.
 */
export const LEVEL_WORDS =
  /\b(low|lower|lowest|moderate|moderately|weak|weaker|weakest|strong|stronger|strongest|little|lack|lacks|uninterested|disinterest|level)\b|not interested|high interest/i;

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth"];
const ORDINALS_FIL = ["una", "ikalawa", "ikatlo", "ikaapat", "ikalima", "ikaanim"];

/**
 * A shown tier's place on its type card banner (PRD FR-5.4): "Highest
 * score", "Second place", "Tied for second place". The score order only,
 * never an interest level.
 */
export function placeLabel(tier: ScoreTier, language: "en" | "fil" = "en"): string {
  if (language === "fil") {
    const place =
      tier.firstPlace === 1
        ? "pinakamataas na iskor"
        : `${ORDINALS_FIL[tier.firstPlace - 1] ?? tier.firstPlace} puwesto`;
    const text = tier.tied ? `Patas sa ${place}` : place;
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const ordinal = ORDINALS[tier.firstPlace - 1] ?? `${tier.firstPlace}th`;
  const place = tier.firstPlace === 1 ? "highest score" : `${ordinal} place`;
  if (tier.tied) return `Tied for ${place}`;
  return place.charAt(0).toUpperCase() + place.slice(1);
}

/**
 * One shown tier's place, as a sentence part: "Realistic has your highest
 * score", "Investigative and Artistic are tied for second place". `whose` is
 * "your" on the results and "my" on the share image.
 */
function placePhrase(tier: ScoreTier, whose: "your" | "my"): string {
  const names = joinNames(tier.letters);
  const ordinal = ORDINALS[tier.firstPlace - 1] ?? `${tier.firstPlace}th`;
  if (tier.tied) {
    return tier.firstPlace === 1
      ? `${names} are equally endorsed for ${whose} highest score`
      : `${names} are equally endorsed for ${ordinal} place`;
  }
  return tier.firstPlace === 1
    ? `${names} has ${whose} highest score`
    : `${names} is in ${ordinal} place`;
}

/**
 * What a tied result says under its code by place (PRD FR-4.2): each place in
 * score order with its score, so a type that is clearly ahead stays visible,
 * and the tied types named as tied. Scores and ties only, never an interest
 * level. English in both languages, like the FR-4.4 paragraphs. `null` for
 * every other status but undifferentiated. The results page and PDF add the
 * next steps (tiedResultMessage).
 */
export function tiedResultSummary(profile: InterestProfile): string | null {
  switch (profile.status) {
    case "tied":
    case "unresolved": {
      const places = shownTiers(profile).map(
        (tier) => `${placePhrase(tier, "your")} (${tier.score}).`,
      );
      const parts = [
        ...places,
        "Tied types share one place: their order is not a ranking.",
      ];
      // Fewer than three types got a Yes, so the code is short (FR-4.1).
      if (profile.shown.length < 3) {
        parts.push(`Only ${joinNames(profile.shown)} got Yes answers.`);
      }
      return parts.join(" ");
    }
    case "undifferentiated": {
      const score = profile.tiers[0]!.score;
      return `Your assessment results show an undifferentiated profile: all six types received the same score (${score}), so no type stands apart from the others and no Holland Code is given.`;
    }
    default:
      return null;
  }
}

/**
 * What a clear code says under it (PRD FR-4.1, expert review 2026-12-15, T01):
 * each code type's place with its score, so the code's order is explained,
 * then where to go next. Scores and places only, never an interest level.
 * English in both languages, like the tie statement. `null` for every other
 * status (ties: tiedResultMessage).
 */
export function clearResultMessage(profile: InterestProfile): string | null {
  if (profile.status !== "clear") return null;
  const places = shownTiers(profile).map(
    (tier) => `${placePhrase(tier, "your")} (${tier.score}).`,
  );
  return [
    ...places,
    "Your code lists these types from your highest score down. You are encouraged to explore the majors and pathways for each of them and talk with a guidance counselor about them.",
  ].join(" ");
}

/**
 * The tie line on the share image (PRD FR-12), which the student publishes:
 * no scores, only the places and the tie. "Realistic has my highest score;
 * Investigative and Artistic are tied for second place." Undifferentiated
 * keeps its no-code sentence.
 */
export function tiedShareMessage(profile: InterestProfile): string | null {
  switch (profile.status) {
    case "tied":
    case "unresolved": {
      const places = shownTiers(profile).map((tier) => placePhrase(tier, "my"));
      return `${places.join("; ")}.`;
    }
    case "undifferentiated":
      return "All six RIASEC types received the same score in my results, so no Holland Code is given.";
    default:
      return null;
  }
}

/**
 * The kind of result, named above its statement so a tied, an
 * undifferentiated and an inconclusive result are told apart (PRD FR-4.6,
 * expert review item 14). Never "invalid". `null` for a clear code, which
 * the code itself names.
 */
export function resultStatusLabel(profile: InterestProfile): string | null {
  switch (profile.status) {
    case "tied":
    case "unresolved":
      return "Tied result";
    case "undifferentiated":
      return "Undifferentiated result";
    case "all":
    case "none":
      return "Inconclusive result";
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
