// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { PathwayCard } from "@/components/riasec/pathway-card";
import { OtherTypesDialog } from "@/components/riasec/other-types-dialog";
import { TraitCarousel } from "@/components/riasec/trait-carousel";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { PATHWAY_NAME_FIL } from "@/lib/riasec/career-pathways-fil";
import { tierOf, type InterestProfile } from "@/lib/riasec/profile";
import { RESULTS_TEXT_FIL } from "@/lib/riasec/results-fil";
import { useAssessmentStore } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

interface PathwayResultsProps {
  /** The student's interest profile (lib/riasec/profile.ts). */
  profile: InterestProfile;
  className?: string;
}

// One card per shown type, highest score first, as a swipeable carousel, with
// a button below that opens the other types in a popup. A type alone on its
// score gets a place banner; types sharing a score get a "Tied for ..." banner
// and are never put in order, unless the student arranged them themselves; the all-Yes and undifferentiated results show no
// banner. Careers are never ranked:
// every major and related pathway from the official sheet is listed as an
// equal-weight tag in the sheet's order, with no match labels or scores.
export function PathwayResults({ profile, className }: PathwayResultsProps) {
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const t = RESULTS_TEXT_FIL;
  const lang = fil ? "fil" : undefined;

  const bannered =
    profile.status !== "all" && profile.status !== "undifferentiated";
  const slides = profile.shown.map((letter, index) => {
    const tier = tierOf(profile, letter);
    // A tie the student put in order (FR-4.2) reads in their order; the
    // score bars above still mark it as tied.
    const tiedBanner = bannered && tier.tied && !profile.chosenOrder;
    return {
      letter,
      name: fil ? PATHWAY_NAME_FIL[letter] : RIASEC_PATHWAYS[letter].name,
      lang,
      content: (
        <PathwayCard
          letter={letter}
          rank={
            bannered && !tiedBanner
              ? profile.chosenOrder
                ? index + 1
                : tier.firstPlace
              : undefined
          }
          tiedPlace={tiedBanner ? tier.firstPlace : undefined}
        />
      ),
    };
  });

  const short = profile.shown.length < 3;
  const label = !bannered
    ? fil
      ? t.carousel.labelAll
      : "All six RIASEC types"
    : profile.status === "clear"
      ? fil
        ? short
          ? t.carousel.labelShort
          : t.carousel.label
        : short
          ? "Your top RIASEC types"
          : "Your top three RIASEC types"
      : fil
        ? t.carousel.labelShort
        : "Your top RIASEC types";

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      <TraitCarousel
        slides={slides}
        label={label}
        showLabel={fil ? t.carousel.show : (name) => `Show ${name}`}
        slideLabel={
          fil ? t.carousel.slideOf : (position, total) => `${position} of ${total}`
        }
        className="w-full"
      />
      {profile.others.some((tier) => tier.score > 0 || bannered) &&
        profile.others.length > 0 && <OtherTypesDialog tiers={profile.others} />}
    </div>
  );
}
