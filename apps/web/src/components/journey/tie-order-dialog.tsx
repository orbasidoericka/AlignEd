// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { useMemo, useState } from "react";
import { ArrowUpDownIcon, RotateCcwIcon } from "lucide-react";

import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import {
  canArrangeTies,
  interestProfile,
  nextTieQuestion,
  tieOrderFromPicks,
} from "@/lib/riasec/profile";
import { joinNames } from "@/lib/riasec/profile-copy";
import { QUESTIONS } from "@/lib/riasec/questions";
import {
  formatHollandCode,
  maxScorePerTrait,
  TRAIT_META,
  traitForLetter,
} from "@/lib/riasec/scoring";
import type { RiasecLetter } from "@/lib/riasec/types";
import { useAssessmentStore } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

const PLACE_QUESTION = [
  "Which one interests you most?",
  "Which one should be your second type?",
  "Which one should be your third type?",
];

// Optional ordering of a tied result (PRD FR-4.2). Results always open on the
// tied view; this icon button, beside Share in the Holland Code card, lets a
// student who wants a code put the tied types in their own order, one place
// at a time. Nothing is stored until "Use this order", and closing the dialog
// at any point changes nothing. It renders nothing unless the result has
// tied places to arrange, and needs a TooltipProvider above it
// (ResultsKeepsakeActions has one). English only, like the rest of the tie copy
// (lib/riasec/profile-copy.ts).
export function TieOrderDialog() {
  const scores = useAssessmentStore((state) => state.scores);
  const tieOrder = useAssessmentStore((state) => state.tieOrder);
  const setTieOrder = useAssessmentStore((state) => state.setTieOrder);
  const base = useMemo(
    () => interestProfile(scores, maxScorePerTrait(QUESTIONS)),
    [scores],
  );
  const chosen = interestProfile(
    scores,
    maxScorePerTrait(QUESTIONS),
    tieOrder,
  ).chosenOrder;
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<RiasecLetter[]>([]);

  if (!canArrangeTies(base)) return null;

  const question = nextTieQuestion(base, picks);
  const order = tieOrderFromPicks(base, picks);

  const label = (letter: RiasecLetter) =>
    TRAIT_META[traitForLetter(letter)].label;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Every opening starts from the first tied place.
        if (next) setPicks([]);
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="size-11 rounded-full bg-card"
                />
              }
              aria-label={chosen ? "Change order" : "Arrange tied types"}
            >
              <ArrowUpDownIcon className="size-5" aria-hidden />
            </DialogTrigger>
          }
        />
        <TooltipContent>
          {chosen ? "Change order" : "Arrange tied types"} (optional)
        </TooltipContent>
      </Tooltip>
      <DialogContent className="gap-5">
        {question ? (
          <>
            <div className="flex flex-col gap-2 pr-8">
              <DialogTitle className="text-xl font-bold">
                Arrange your tied types
              </DialogTitle>
              <DialogDescription className="text-base text-pretty">
                {joinNames(question.candidates)}{" "}
                {question.candidates.length === 2 ? "both" : "all"} scored{" "}
                {question.score}. {PLACE_QUESTION[question.place - 1]}
              </DialogDescription>
              <p className="text-sm text-muted-foreground">
                This is optional. Close this anytime to keep them shown as
                tied.
              </p>
            </div>
            <ul className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
              {question.candidates.map((letter) => (
                <li key={letter}>
                  <button
                    type="button"
                    onClick={() => setPicks((current) => [...current, letter])}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-border bg-card p-3 text-left text-stage-results-strong outline-none",
                      "transition-[border-color,background-image] duration-150",
                      "hover:border-current hover:control-wash",
                      "focus-visible:border-current focus-visible:control-wash focus-visible:ring-3 focus-visible:ring-ring/50",
                      "active:control-wash-strong disabled:pointer-events-none disabled:opacity-50",
                    )}
                  >
                    <TraitEmblem letter={letter} className="size-11 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                      <span className="font-heading text-base font-semibold text-foreground">
                        {RIASEC_PATHWAYS[letter].name}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {label(letter)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center gap-2 text-center">
              <DialogTitle className="text-xl font-bold">
                Your order
              </DialogTitle>
              <p
                className="font-heading text-4xl font-extrabold tracking-wide text-foreground"
                data-testid="tie-order-preview"
              >
                {order ? formatHollandCode(order) : ""}
              </p>
              <DialogDescription className="text-base text-pretty">
                Built from your scores and your choices. Your scores still
                show which types tied.
              </DialogDescription>
            </div>
            <div className="flex w-full flex-col items-center gap-2">
              <Button
                size="lg"
                disabled={!order}
                onClick={() => {
                  if (!order) return;
                  setTieOrder(order);
                  setOpen(false);
                }}
                className="h-12 w-full rounded-full bg-stage-results px-8 font-heading text-base font-semibold text-stage-results-foreground hover:bg-stage-results/85"
              >
                Use this order
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => setPicks([])}
                className="rounded-full"
              >
                <RotateCcwIcon className="size-4" aria-hidden />
                Choose again
              </Button>
            </div>
          </>
        )}
        {chosen && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setTieOrder([]);
              setOpen(false);
            }}
            className="self-center rounded-full bg-card"
          >
            Show as tied
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
