// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";

import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { PATHWAY_NAME_FIL } from "@/lib/riasec/career-pathways-fil";
import { RESULTS_TEXT_FIL, TRAIT_LABEL_FIL } from "@/lib/riasec/results-fil";
import { formatHollandCode, TRAIT_META, traitForLetter } from "@/lib/riasec/scoring";
import { nextTieQuestion, resolveHollandCode } from "@/lib/riasec/ties";
import type { RiasecLetter } from "@/lib/riasec/types";
import { useAssessmentStore, type RiasecScores } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

// "Social", "Social and Enterprising", "Social, Enterprising and Conventional".
function joinNames(names: readonly string[], and: string): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`;
}

// Asks the student to order the types that tie for places in their Holland
// Code (PRD FR-4.2), one place at a time, before Results shows any code. It
// cannot be dismissed: the code does not exist until the choice is made. The
// picks stay here until "See my results", so a half-made choice is never
// saved and a reload simply asks again.
export function TieChoiceDialog({
  scores,
  onDone,
}: {
  scores: RiasecScores;
  onDone: (picks: RiasecLetter[]) => void;
}) {
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const t = RESULTS_TEXT_FIL.tie;
  const lang = fil ? "fil" : undefined;
  const [picks, setPicks] = useState<RiasecLetter[]>([]);

  const question = nextTieQuestion(scores, picks);
  const code = resolveHollandCode(scores, picks);
  const name = (letter: RiasecLetter) =>
    fil ? PATHWAY_NAME_FIL[letter] : RIASEC_PATHWAYS[letter].name;
  const label = (letter: RiasecLetter) => {
    const trait = traitForLetter(letter);
    return fil ? TRAIT_LABEL_FIL[trait] : TRAIT_META[trait].label;
  };

  const ask = (place: 1 | 2 | 3) =>
    fil
      ? t.ask[place - 1]
      : [
          "Which one interests you most?",
          "Which one should be your second type?",
          "Which one should be your third type?",
        ][place - 1];

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="supports-backdrop-filter:backdrop-blur-sm"
        className="gap-5"
        lang={lang}
      >
        {question ? (
          <>
            <div className="flex flex-col gap-2 text-center">
              <DialogTitle className="text-2xl font-bold">
                {fil ? t.title : "It's a tie!"}
              </DialogTitle>
              <DialogDescription className="text-base text-pretty">
                {fil
                  ? t.tied(
                      joinNames(question.candidates.map(name), "at"),
                      question.score,
                    )
                  : `${joinNames(question.candidates.map(name), "and")} ${
                      question.candidates.length === 2 ? "both" : "all"
                    } scored ${question.score}.`}{" "}
                {ask(question.place)}
              </DialogDescription>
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
                        {name(letter)}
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
              <DialogTitle className="text-2xl font-bold">
                {fil ? t.doneTitle : "Your Holland Code"}
              </DialogTitle>
              <p className="font-heading text-4xl font-extrabold tracking-wide text-foreground">
                {code ? formatHollandCode(code) : ""}
              </p>
              <DialogDescription className="text-base text-pretty">
                {fil
                  ? t.doneDescription
                  : "Built from your scores and your choices. Your scores still show which types tied."}
              </DialogDescription>
            </div>
            <div className="flex w-full flex-col items-center gap-2">
              <Button
                size="lg"
                onClick={() => onDone(picks)}
                className="h-13 w-full rounded-full bg-stage-results px-8 font-heading text-lg font-semibold text-stage-results-foreground hover:bg-stage-results/85"
              >
                {fil ? t.seeResults : "See my results"}
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => setPicks([])}
                className="rounded-full"
              >
                <RotateCcw className="size-4" aria-hidden />
                {fil ? t.chooseAgain : "Choose again"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
