// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { PathwayCard } from "@/components/riasec/pathway-card";
import { OtherTypesDialog } from "@/components/riasec/other-types-dialog";
import { TraitCarousel } from "@/components/riasec/trait-carousel";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { PATHWAY_NAME_FIL } from "@/lib/riasec/career-pathways-fil";
import { tierOf, type InterestProfile } from "@/lib/riasec/profile";
import { PATHWAY_BASIS_NOTE, placeLabel } from "@/lib/riasec/profile-copy";
import { RESULTS_TEXT_FIL } from "@/lib/riasec/results-fil";
import type { RiasecLetter } from "@/lib/riasec/types";
import { useAssessmentStore } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

interface PathwayResultsProps {
  /** The student's interest profile (lib/riasec/profile.ts). */
  profile: InterestProfile;
  className?: string;
}

// A swipeable carousel of type cards. A clear code shows its types, highest
// score first, each with its place banner, and a button below opens the other
// types in a popup. Every other result (all Yes, or any tie: PRD FR-4.2,
// FR-4.4) puts every type with a score above 0 in the carousel, highest score
// first, with no rank number; types with no Yes answers wait behind the same
// "See the other types" button. A tied result's code types say their place in words ("Highest
// score", "Tied for second place"), so a type ahead of the tie keeps its
// place; any other type that shares a score says "Tied". Careers are never ranked:
// every major and related pathway from the official sheet is listed as an
// equal-weight tag in the sheet's order, with no match labels or scores.
export function PathwayResults({ profile, className }: PathwayResultsProps) {
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const t = RESULTS_TEXT_FIL;
  const lang = fil ? "fil" : undefined;
  const clear = profile.status === "clear";
  const short = profile.shown.length < 3;

  // Without a clear code the carousel holds every type that got a Yes; a type
  // scoring 0 moves to the other-types popup with the clear code's others.
  const scored = profile.tiers.filter((tier) => tier.score > 0);
  const letters = clear
    ? profile.shown
    : scored.flatMap((tier) => tier.letters);
  const otherTiers = clear
    ? profile.others
    : profile.tiers.filter((tier) => tier.score === 0);
  // All-Yes and undifferentiated: every type ties, so a banner on each would
  // say nothing.
  const tieBanners =
    profile.status === "tied" || profile.status === "unresolved";
  // The code by place's own types (tied / unresolved only).
  const inCode = (letter: RiasecLetter) =>
    tieBanners && profile.shown.includes(letter);

  const label = clear
    ? fil
      ? short
        ? t.carousel.labelShort
        : t.carousel.label
      : short
        ? "Your top RIASEC types"
        : "Your top three RIASEC types"
    : letters.length === 6
      ? fil
        ? t.carousel.labelAll
        : "All six RIASEC types"
      : fil
        ? t.carousel.labelScored
        : "Your RIASEC types with Yes answers";

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      {/* What each list is based on (guideline 18). English in both
          languages, like the other result statements. */}
      <p
        lang="en"
        className="max-w-prose self-start text-sm text-pretty text-muted-foreground"
        data-testid="pathway-basis"
      >
        {PATHWAY_BASIS_NOTE}
      </p>
      <TraitCarousel
        slides={letters.map((letter) => {
          const tier = tierOf(profile, letter);
          return {
            letter,
            name: fil ? PATHWAY_NAME_FIL[letter] : RIASEC_PATHWAYS[letter].name,
            lang,
            content: (
              <PathwayCard
                letter={letter}
                rank={clear ? tier.firstPlace : undefined}
                tied={tieBanners && tier.tied}
                placeText={
                  inCode(letter)
                    ? placeLabel(tier, fil ? "fil" : "en")
                    : undefined
                }
              />
            ),
          };
        })}
        label={label}
        showLabel={fil ? t.carousel.show : (name) => `Show ${name}`}
        slideLabel={
          fil ? t.carousel.slideOf : (position, total) => `${position} of ${total}`
        }
        className="w-full"
      />
      {otherTiers.length > 0 && <OtherTypesDialog tiers={otherTiers} />}
    </div>
  );
}
