// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { Check, ChevronRight } from "lucide-react";

import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { PATHWAY_NAME_FIL } from "@/lib/riasec/career-pathways-fil";
import {
  ANSWER_OPTIONS,
  answerLabel,
  QUESTIONS,
  questionText,
} from "@/lib/riasec/questions";
import { RESULTS_TEXT_FIL } from "@/lib/riasec/results-fil";
import { TRAIT_META } from "@/lib/riasec/scoring";
import { useAssessmentStore } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

// The student's own answer sheet, like the printed RIASEC test: every
// statement in printed order, their Yes or No, and the type it counts toward.
// Read from the answers on this device only; nothing new is stored or sent.
// Yes is green with a check, No is red: both also say the word, so colour is
// never the only cue. The rows sit on the popover (card) surface, where the
// red holds AA (4.78:1 Vivid, 4.99:1 Dark; it fails on the page ground).
export function AnswersDialog() {
  const answers = useAssessmentStore((state) => state.answers);
  const language = useAssessmentStore((state) => state.language);
  const fil = language === "fil";
  const t = RESULTS_TEXT_FIL.answers;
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
        <span lang={lang}>{fil ? t.button : "See your answers"}</span>
        <ChevronRight className="size-4" aria-hidden />
      </DialogTrigger>
      {/* The popup never scrolls itself; the list does, inset from the
          rounded edge, so the scrollbar sits inside the corners. */}
      <DialogContent className="gap-0 overflow-hidden p-2 sm:max-w-2xl sm:p-3">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl p-3 [scrollbar-width:thin] sm:p-4">
          <DialogHeader lang={lang} className="pr-10">
            <DialogTitle className="text-xl sm:text-2xl">
              {fil ? t.title : "Your answers"}
            </DialogTitle>
            <DialogDescription className="text-pretty">
              {fil
                ? t.description
                : "All 42 statements in order, with your answer and the RIASEC type each one belongs to. Each Yes adds one point to its type."}
            </DialogDescription>
          </DialogHeader>
          <ol className="flex flex-col divide-y divide-border">
            {QUESTIONS.map((question, index) => {
              const value = answers[question.id]?.value;
              const option = ANSWER_OPTIONS.find((o) => o.value === value);
              const { letter } = TRAIT_META[question.trait];
              const typeName = fil
                ? PATHWAY_NAME_FIL[letter]
                : RIASEC_PATHWAYS[letter].name;
              return (
                <li
                  key={question.id}
                  className="flex gap-3 py-3 sm:items-center"
                >
                  <span
                    className="w-6 shrink-0 text-right font-heading text-sm font-semibold tabular-nums text-muted-foreground"
                  >
                    {index + 1}.
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                    <p className="min-w-0 flex-1 text-sm text-foreground sm:text-base">
                      {questionText(question, language)}
                    </p>
                    <div className="flex shrink-0 items-center gap-3 text-sm">
                      <span
                        lang={lang}
                        className={cn(
                          "inline-flex min-w-12 items-center gap-1 font-heading font-bold",
                          value === 1
                            ? "text-success-strong"
                            : value === 0
                              ? "text-destructive"
                              : "font-semibold text-muted-foreground",
                        )}
                      >
                        {value === 1 && (
                          <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
                        )}
                        {option
                          ? answerLabel(option, language)
                          : fil
                            ? t.notAnswered
                            : "Not answered"}
                      </span>
                      <span
                        lang={lang}
                        className="inline-flex w-32 items-center gap-1.5 text-muted-foreground"
                      >
                        <TraitEmblem letter={letter} className="size-5" />
                        ({typeName})
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </DialogContent>
    </Dialog>
  );
}
