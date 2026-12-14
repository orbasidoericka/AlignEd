// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { ChevronRight } from "lucide-react";

import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { TypeCardGrid } from "@/components/riasec/type-card-grid";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RESULTS_TEXT_FIL } from "@/lib/riasec/results-fil";
import type { ScoreTier } from "@/lib/riasec/profile";
import type { RiasecLetter } from "@/lib/riasec/types";
import { useAssessmentStore } from "@/store/useAssessmentStore";

// The types outside the student's code, for browsing only. Nothing renders
// until the button is pressed. Same cards as the carousel, laid out side by
// side with no carousel motion, and with no rank banner: none of these is a
// "top" type. Types that share a score say "Tied" (PRD FR-5.5): their scores
// are equal, not one ahead of another. Each card still lists
// every major and related pathway in sheet order.
export function OtherTypesDialog({ tiers }: { tiers: readonly ScoreTier[] }) {
  const letters = tiers.flatMap((tier) => tier.letters);
  const isTied = (letter: RiasecLetter) =>
    tiers.find((tier) => tier.letters.includes(letter))?.tied ?? false;
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const t = RESULTS_TEXT_FIL.otherTypes;
  const lang = fil ? "fil" : undefined;

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="lg"
            className="h-9 rounded-full border-border bg-tag px-4 font-heading text-sm font-semibold text-tag-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground print:hidden"
          />
        }
      >
        <span lang={lang}>
          {fil ? t.button : "See the other types"}
        </span>
        <ChevronRight className="size-4" aria-hidden />
      </DialogTrigger>
      {/* The popup itself never scrolls: the inner box does, inset from the
          rounded edge, so the scrollbar sits inside the corners. The page's
          tinted ground, not white, so the white cards stand off it. */}
      <DialogContent className="gap-0 overflow-hidden bg-background p-2 sm:max-w-3xl sm:p-3 lg:max-w-7xl">
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain rounded-2xl p-2 [scrollbar-width:thin] sm:p-3">
          <DialogHeader lang={lang} className="flex-row items-center gap-4 pr-10">
              {/* The three types at a glance; the cards name them. Phones
                  skip it: the title needs the width. */}
              <div aria-hidden className="hidden shrink-0 -space-x-3 sm:flex">
                {letters.map((letter) => (
                  <TraitEmblem key={letter} letter={letter} className="size-11 sm:size-12" />
                ))}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <DialogTitle className="text-xl sm:text-2xl">
                  {fil ? t.title : "The other RIASEC types"}
                </DialogTitle>
                <DialogDescription className="text-pretty">
                  {fil
                    ? t.description
                    : "The types outside your code. They can still point to things you enjoy."}
                </DialogDescription>
              </div>
            </DialogHeader>
          <TypeCardGrid
            letters={letters}
            isTied={isTied}
            idPrefix="other-type"
            stickyClassName="sticky -top-2 z-10 -mx-2 -my-2 bg-background px-2 py-2 sm:-top-3 sm:-mx-3 sm:px-3"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
