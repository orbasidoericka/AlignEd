// Copyright (c) 2026 EdTech. All rights reserved.

import { Check } from "lucide-react";

import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { letterVar } from "@/lib/riasec/letter-chip-styles";
import { TRAIT_META, TRAIT_ORDER } from "@/lib/riasec/scoring";
import { codeLength, nextTieQuestion, settledPlaces } from "@/lib/riasec/ties";
import type { RiasecLetter } from "@/lib/riasec/types";
import type { RiasecScores } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

// Seven statements per trait, so seven points is the most a trait can score.
export const POINTS_PER_TRAIT = 7;

// The landing page's worked example of the scoring procedure. Every figure on
// it is computed with the real scoring code (lib/riasec/ties.ts), so the
// example can never disagree with what the results page would show for the
// same answers. A tie in the top three is left open ("A-?-?"): on Results the
// student picks the order.
export function ScoringExample({
  name,
  scores,
}: {
  /** Whose scores these are, e.g. "Mika". */
  name: string;
  scores: RiasecScores;
}) {
  const tie = nextTieQuestion(scores, []);
  const settled = settledPlaces(scores, []);
  const code = [...settled, ...Array(codeLength(scores) - settled.length).fill("?")].join("-");
  // Everything scoring at least the third-highest score reaches the top
  // three, tied types included.
  const third = [...TRAIT_ORDER.map((t) => scores[t])].sort((a, b) => b - a)[2]!;

  return (
    <figure className="flex min-w-0 flex-col gap-5 rounded-3xl border border-border bg-card p-4 shadow-bento sm:p-6">
      <figcaption className="font-heading text-lg font-bold text-foreground">
        Example: {name}&apos;s scores
      </figcaption>

      <ul className="flex flex-col gap-2.5">
        {TRAIT_ORDER.map((trait) => {
          const { letter } = TRAIT_META[trait];
          const score = scores[trait];
          const inCode = score >= third;
          const traitName = RIASEC_PATHWAYS[letter].name;
          return (
            <li
              key={trait}
              data-in-code={inCode || undefined}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-2 py-1.5",
                inCode && "bg-muted",
              )}
            >
              <TraitEmblem letter={letter} className="size-8 shrink-0" />
              {/* Name above the pips on a phone, beside them from sm, so a
                  long name ("Investigative") never pushes the row wide. */}
              <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-sm font-semibold text-foreground sm:w-28 sm:shrink-0 sm:text-base">
                  {traitName}
                </span>
                <Pips letter={letter} filled={score} />
              </span>
              <span
                className={cn(
                  "shrink-0 text-sm tabular-nums",
                  inCode
                    ? "font-bold text-foreground"
                    : "text-muted-foreground",
                )}
              >
                <span aria-hidden>
                  {score}/{POINTS_PER_TRAIT}
                </span>
                <span className="sr-only">
                  {traitName}: {score} out of {POINTS_PER_TRAIT}
                  {inCode ? ", in the top three" : ""}
                </span>
              </span>
              {/* Non-colour cue for the top three: a check, not just a tint. */}
              <Check
                aria-hidden
                className={cn(
                  "size-4 shrink-0 text-success-strong",
                  !inCode && "invisible",
                )}
              />
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <p className="text-base text-foreground">
          Top three, highest first:{" "}
          <strong className="font-heading text-xl font-extrabold tracking-wide">
            {code}
          </strong>
        </p>
        {tie && (
          <p className="text-sm text-pretty text-muted-foreground">
            {joinNames(tie.candidates.map(nameOf))}{" "}
            {tie.candidates.length === 2 ? "both" : "all"} scored {tie.score}.
            When types tie, you choose which comes first.
          </p>
        )}
      </div>
    </figure>
  );
}

// Seven small hexagons, one per statement of the trait: filled for a Yes,
// outlined for a No. Decorative; the score beside it is the readable value.
function Pips({ letter, filled }: { letter: RiasecLetter; filled: number }) {
  return (
    <span aria-hidden className="flex shrink-0 gap-0.5 sm:gap-1">
      {Array.from({ length: POINTS_PER_TRAIT }, (_, i) => {
        const on = i < filled;
        return (
          <svg
            key={i}
            viewBox="0 0 10 11.5"
            data-filled={on || undefined}
            className="size-3 sm:size-3.5"
            style={on ? { color: letterVar(letter) } : undefined}
          >
            <polygon
              points="5,0.5 9.5,3 9.5,8.5 5,11 0.5,8.5 0.5,3"
              className={
                on
                  ? "fill-current stroke-current"
                  : "fill-none stroke-muted-foreground/45"
              }
              strokeWidth="1"
            />
          </svg>
        );
      })}
    </span>
  );
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function nameOf(letter: RiasecLetter): string {
  return RIASEC_PATHWAYS[letter].name;
}
