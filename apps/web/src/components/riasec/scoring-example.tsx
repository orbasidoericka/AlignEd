// Copyright (c) 2026 EdTech. All rights reserved.

import { Check } from "lucide-react";

import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { letterVar } from "@/lib/riasec/letter-chip-styles";
import { TRAIT_META, TRAIT_ORDER } from "@/lib/riasec/scoring";
import {
  codeTiers,
  formatTieredCode,
  interestProfile,
} from "@/lib/riasec/profile";
import { tiedResultSummary } from "@/lib/riasec/profile-copy";
import type { RiasecLetter } from "@/lib/riasec/types";
import type { RiasecScores } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

// Seven statements per trait, so seven points is the most a trait can score.
export const POINTS_PER_TRAIT = 7;

// The landing page's worked example of the scoring procedure. Every figure on
// it is computed with the real scoring code (lib/riasec/profile.ts), so the
// example can never disagree with what the results page would show for the
// same answers. A tie in the top places gives a code by place (R-I/A: tied
// types share one place); six equal scores give no code (PRD FR-4.2).
export function ScoringExample({
  name,
  scores,
}: {
  /** Whose scores these are, e.g. "Mika". */
  name: string;
  scores: RiasecScores;
}) {
  const profile = interestProfile(scores, POINTS_PER_TRAIT);
  // A code (ordered or by place) marks its types; six equal scores mark none.
  const tiers = codeTiers(profile);
  const shown = new Set(tiers ? profile.shown : []);
  const summary = tiedResultSummary(profile);

  return (
    <figure className="flex min-w-0 flex-col gap-5 rounded-3xl border border-border bg-card p-4 shadow-bento sm:p-6">
      <figcaption className="font-heading text-lg font-bold text-foreground">
        Example: {name}&apos;s scores
      </figcaption>

      <ul className="flex flex-col gap-2.5">
        {TRAIT_ORDER.map((trait) => {
          const { letter } = TRAIT_META[trait];
          const score = scores[trait];
          const inCode = shown.has(letter);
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
                  {inCode
                    ? profile.status === "clear"
                      ? ", in the top three"
                      : ", in the code"
                    : ""}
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
        {tiers ? (
          <p className="text-base text-foreground">
            {profile.status === "clear"
              ? "Top three, highest first"
              : "Code by place, highest first"}
            :{" "}
            <strong className="font-heading text-xl font-extrabold tracking-wide">
              {formatTieredCode(tiers)}
            </strong>
          </p>
        ) : (
          <p className="text-base font-semibold text-foreground">
            No Holland Code is given: the scores tied.
          </p>
        )}
        {summary && (
          <p className="text-sm text-pretty text-muted-foreground">{summary}</p>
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
