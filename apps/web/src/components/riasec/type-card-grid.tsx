// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { PathwayCard } from "@/components/riasec/pathway-card";
import { PATHWAY_NAME_FIL } from "@/lib/riasec/career-pathways-fil";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { letterChip } from "@/lib/riasec/letter-chip-styles";
import type { RiasecLetter } from "@/lib/riasec/types";
import { useAssessmentStore } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

// Type cards side by side, with no carousel motion and no rank banner: the
// layout of the "See the other types" popup (PRD FR-5.5). Below lg the cards stack, so a row of name
// buttons jumps straight to each one and stays in view (`stickyClassName`)
// while the cards scroll under it. A type that shares a score with another
// carries a plain "Tied" banner, never a place.
export function TypeCardGrid({
  letters,
  isTied,
  idPrefix,
  stickyClassName,
}: {
  letters: readonly RiasecLetter[];
  isTied: (letter: RiasecLetter) => boolean;
  /** Keeps card ids unique when two grids are on the page at once. */
  idPrefix: string;
  /** Where the jump row sticks; it needs a background to cover the cards. */
  stickyClassName?: string;
}) {
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const lang = fil ? "fil" : undefined;
  const name = (letter: RiasecLetter) =>
    fil ? PATHWAY_NAME_FIL[letter] : RIASEC_PATHWAYS[letter].name;
  const cardId = (letter: RiasecLetter) =>
    `${idPrefix}-${letter.toLowerCase()}`;

  return (
    <>
      {letters.length > 1 && (
        <div className={cn("lg:hidden", stickyClassName)}>
          <ul lang={lang} className="flex flex-wrap gap-2">
            {letters.map((letter) => (
              <li key={letter}>
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById(cardId(letter))
                      ?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                  className={cn(
                    "flex h-8 cursor-pointer items-center rounded-full px-3 font-heading text-xs font-semibold sm:h-9 sm:px-3.5 sm:text-sm outline-none transition-[filter,box-shadow] hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50",
                    letterChip(letter),
                  )}
                >
                  {name(letter)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {letters.map((letter) => (
          <div key={letter} id={cardId(letter)} className="scroll-mt-24">
            <PathwayCard letter={letter} tied={isTied(letter)} />
          </div>
        ))}
      </div>
    </>
  );
}
