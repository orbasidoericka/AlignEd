// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { useMemo } from "react";
import { Radar as RadarIcon } from "lucide-react";

import { BentoGrid, BentoGridItem } from "@/components/aceternity/bento-grid";
import { CareerLookDialog } from "@/components/career-look/career-look-dialog";
import {
  ResultsKeepsakeActions,
} from "@/components/journey/results-actions";
import { ResultsExpiryNote } from "@/components/journey/results-expiry-note";
import { SavedResultsPanel } from "@/components/journey/saved-results-panel";
import { BlurFade } from "@/components/magic/blur-fade";
import { HexagonPattern } from "@/components/magic/hexagon-pattern";
import { NumberTicker } from "@/components/magic/number-ticker";
import { ShineBorder } from "@/components/magic/shine-border";
import { AnswersDialog } from "@/components/riasec/answers-dialog";
import { PathwayResults } from "@/components/riasec/pathway-results";
import { RiasecRadar } from "@/components/riasec/riasec-radar";
import { Progress } from "@/components/ui/progress";
import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { PATHWAY_NAME_FIL } from "@/lib/riasec/career-pathways-fil";
import { letterChip } from "@/lib/riasec/letter-chip-styles";
import { QUESTIONS } from "@/lib/riasec/questions";
import { RESULTS_TEXT_FIL } from "@/lib/riasec/results-fil";
import { interestProfile } from "@/lib/riasec/profile";
import {
  CHOSEN_ORDER_NOTE,
  contestedTier,
  NO_CODE_HEADING,
  noCodeSummary,
} from "@/lib/riasec/profile-copy";
import {
  formatHollandCode,
  maxScorePerTrait,
  traitForLetter,
  UNIFORM_RESULT_MESSAGE,
} from "@/lib/riasec/scoring";
import { shortCodeNote } from "@/lib/riasec/short-code";
import { useHydrated } from "@/hooks/use-hydrated";
import type { RiasecLetter } from "@/lib/riasec/types";
import { useAssessmentStore } from "@/store/useAssessmentStore";
import { cn } from "@/lib/utils";

const DISCLAIMER_EN =
  "The RIASEC assessment is designed solely to evaluate career interests; it does not measure a student’s skills, abilities, general intelligence, or academic aptitudes, and it does not decide admission eligibility. Results provide general suggestions for potential career pathways based on current preferences and should not be interpreted as a definitive prediction of future employment or career success. This inventory is best used as an exploratory tool alongside skill evaluations, academic performance records, and career counseling. Scores are provisional indicators of the interests you expressed: this online Yes/No version adapts the printed test, and the two have not been formally compared.";

// One equal column per shown letter (a code has one to three; an
// undifferentiated result shows six).
const EMBLEM_COLUMNS: Record<number, string> = {
  1: "grid-cols-[repeat(1,1fr)]",
  2: "grid-cols-[repeat(2,1fr)]",
  3: "grid-cols-[repeat(3,1fr)]",
  // Four to six tied types wrap onto a second row.
  4: "grid-cols-[repeat(3,1fr)]",
  5: "grid-cols-[repeat(3,1fr)]",
  6: "grid-cols-[repeat(3,1fr)]",
};

// Left-column rows the code's emblem cell spans from lg: label, heading and
// actions, plus one per note under the heading.
const CODE_ROW_SPAN: Record<number, string> = {
  3: "lg:row-span-3",
  4: "lg:row-span-4",
  5: "lg:row-span-5",
  6: "lg:row-span-6",
};

// Bento spans collapse in the printed PDF so it stays one column.
const printSingle = "print:col-span-1 print:row-span-1";

// Results dashboard (PRD FR-4 to FR-8) as an Aceternity bento grid.
// Everything is computed client-side from the store.
export function ResultsDashboard() {
  const scores = useAssessmentStore((state) => state.scores);
  const nickname = useAssessmentStore((state) => state.profile.nickname);
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const tieOrder = useAssessmentStore((state) => state.tieOrder);
  const t = RESULTS_TEXT_FIL;
  // The type's formal name (Realistic, Investigative, ...).
  const typeName = (letter: RiasecLetter) =>
    fil ? PATHWAY_NAME_FIL[letter] : RIASEC_PATHWAYS[letter].name;
  // JourneyGuard already withholds this whole subtree until the persisted
  // store has rehydrated, which is why `scores` above is safe. The greeting
  // keeps its own gate anyway: it is the one string a student would notice
  // being wrong, and this way the component is still correct if it is ever
  // rendered outside the guard.
  const hydrated = useHydrated();

  const max = useMemo(() => maxScorePerTrait(QUESTIONS), []);
  // Everything below derives from the scores alone (PRD FR-4): an ordered
  // code only when the top three can be told apart, ties shown as ties, and
  // all-Yes / all-No with a fixed paragraph in place of a code (FR-4.4).
  // A tied result may carry the student's own optional order (FR-4.2), which
  // makes it a code; `arrangeable` keeps the button for changing or undoing it.
  const profile = useMemo(
    () => interestProfile(scores, max, tieOrder),
    [scores, max, tieOrder],
  );
  const uniform =
    profile.status === "all" || profile.status === "none"
      ? profile.status
      : null;
  // A tie still reads as "You are an A-S-E", never more than three places
  // (FR-4.2). Inside a settled top three the tied letters sit in R-I-A-S-E-C
  // display order, marked Tied and never ranked. When several types compete
  // for the last places, only the settled leaders are emblems; each open
  // place is a "?" slot, and the competitors are listed under the summary
  // (the arrange dialog offers every one of them). Only an undifferentiated
  // result keeps "Your top interests".
  const tied = profile.status === "tied";
  const contest = contestedTier(profile);
  const unresolved = contest !== null;
  const leaders = contest
    ? profile.shown.filter((letter) => !contest.tier.letters.includes(letter))
    : [];
  const openPlaces = contest?.placesLeft ?? 0;
  const ties = tied || unresolved;
  const code = profile.code ?? (tied ? profile.shown : leaders);
  const heading = unresolved
    ? [...leaders, ...Array<string>(openPlaces).fill("?")].join("-")
    : formatHollandCode(code);
  const noCode = !uniform && profile.status !== "clear" && !ties;
  const isTied = (letter: RiasecLetter) =>
    profile.tiers.find((tier) => tier.letters.includes(letter))?.tied ?? false;
  const highlighted: readonly RiasecLetter[] = profile.shown;

  return (
    <div className="flex flex-1 flex-col bg-background print:bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2">
          {/* The page's only h1: the cards below are all h2. Before hydration
              (and for a profile with no nickname) it drops the name rather
              than the greeting, so the line never reads half-finished. */}
          <h1
            lang={fil ? "fil" : undefined}
            className="font-heading text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl"
          >
            {fil
              ? hydrated && nickname
                ? t.greeting(nickname)
                : t.greetingNoName
              : hydrated && nickname
                ? `Here are your results, ${nickname}!`
                : "Here are your results"}
          </h1>
          <ResultsExpiryNote />
        </div>

        <BentoGrid className="print:grid-cols-1">
          {/* Holland Code */}
          <BlurFade inView className={cn("md:col-span-3", printSingle)}>
            <BentoGridItem
              headingId="code-heading"
              // Blue into yellow, with the card's own white as the middle
              // stop: those two hues blend to green wherever they meet
              // directly, so `via-card` is doing real work here, not spacing.
              // /40 keeps the "Your Holland Code" label at 5.52:1 on the blue
              // end; past /55 it drops under AA.
              className="relative isolate h-full justify-center overflow-hidden bg-linear-to-br from-primary/40 via-card to-highlight/60"
            >
              {/* The code is the payoff of the whole journey: a slow shine
                  traces this card and nothing else on the page. One hue at
                  three depths rather than three trait colors: the shine sweeps
                  the full perimeter, so any two stops that are not neighbours
                  blend somewhere along the way, and blue against the trait
                  green turned the frame's top edge green. */}
              <ShineBorder
                borderWidth={2}
                duration={12}
                shineColor={[
                  "var(--primary-spark)",
                  "var(--primary)",
                  "var(--primary-strong)",
                ]}
                className="z-0"
              />
              {/* Mirrored so column 0 hugs the right edge at every width;
                  the mask flips with it and fades toward the text. */}
              <HexagonPattern
                radius={28}
                gap={3}
                // Blue cells with one yellow, matching the wash they sit on;
                // the green and lime cells read as a third hue the card no
                // longer uses.
                hexagons={[
                  [0, 1, "fill-primary/70"],
                  [1, 2, "fill-primary/35"],
                  [2, 1, "fill-highlight"],
                  [1, 0, "fill-primary/20"],
                ]}
                className="-z-10 -scale-x-100 stroke-primary/40 mask-[linear-gradient(to_right,white,transparent_75%)] print:hidden dark:stroke-primary/20"
              />
              {/* Full width; from lg the emblems move to the right of the
                  text so the wide card is not half empty. Grid placement
                  only, so the reading order stays label, code, emblems,
                  actions. */}
              {uniform ? (
                // All Yes or all No: the label is the heading and the fixed
                // paragraph stands where the code would. English in both
                // languages, so the paragraph carries no lang="fil".
                <div className="flex flex-col gap-4">
                  <h2
                    id="code-heading"
                    lang={fil ? "fil" : undefined}
                    className="text-sm font-semibold text-muted-foreground"
                  >
                    {fil ? t.hollandCodeLabel : "Your Holland Code"}
                  </h2>
                  <p
                    lang="en"
                    className="-mt-2 max-w-prose text-lg font-semibold text-pretty text-foreground sm:text-xl"
                    data-testid="uniform-result"
                  >
                    {UNIFORM_RESULT_MESSAGE[uniform]}
                  </p>
                  <div
                    className="flex flex-wrap items-center gap-2 print:hidden"
                    data-print-hidden
                  >
                    <ResultsKeepsakeActions />
                  </div>
                </div>
              ) : noCode ? (
                // Undifferentiated: all six types are shown and no code is
                // made up (FR-4.1, FR-4.2).
                <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-8">
                  <h2
                    id="code-heading"
                    lang="en"
                    className="text-3xl font-bold text-foreground sm:text-4xl lg:col-start-1 lg:text-5xl"
                  >
                    {NO_CODE_HEADING}
                  </h2>
                  <p
                    lang="en"
                    className="max-w-prose text-base text-pretty text-foreground lg:col-start-1"
                    data-testid="no-code-summary"
                  >
                    {noCodeSummary(profile)}
                  </p>
                  <ul
                    className={cn(
                      "grid w-fit gap-x-1 gap-y-3 min-[360px]:gap-x-2 min-[400px]:gap-x-3 sm:gap-x-5 lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:mr-32 lg:gap-x-8",
                      EMBLEM_COLUMNS[profile.shown.length],
                    )}
                  >
                    {profile.shown.map((letter) => {
                      const tied = profile.tiers.find((tier) =>
                        tier.letters.includes(letter),
                      )?.tied;
                      return (
                        <li
                          key={letter}
                          className="flex flex-col items-center gap-1.5 text-center"
                        >
                          <TraitEmblem
                            letter={letter}
                            className="size-14 sm:size-16 lg:size-20"
                          />
                          <span
                            lang={fil ? "fil" : undefined}
                            className="text-[0.6875rem] text-muted-foreground min-[360px]:text-xs min-[400px]:text-sm"
                          >
                            {typeName(letter)}
                          </span>
                          {tied && (
                            <span className="rounded-full bg-tag px-2 py-0.5 text-[0.6875rem] font-semibold text-tag-foreground">
                              Tied
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <div
                    className="flex flex-wrap items-center gap-2 lg:col-start-1 print:hidden"
                    data-print-hidden
                  >
                    <CareerLookDialog code={profile.shown} />
                    <ResultsKeepsakeActions />
                  </div>
                </div>
              ) : (
              <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-8">
              <p
                lang={fil ? "fil" : undefined}
                className="text-sm font-semibold text-muted-foreground lg:col-start-1"
              >
                {fil ? t.hollandCodeLabel : "Your Holland Code"}
              </p>
              {/* h2, like every other bento cell: the page's h1 is the
                  greeting above the grid. */}
              <h2
                id="code-heading"
                lang={fil ? "fil" : undefined}
                className="-mt-2 text-3xl font-bold text-foreground sm:text-4xl lg:col-start-1 lg:text-5xl"
              >
                {fil ? t.youAre : "You are an"}{" "}
                <span className="whitespace-nowrap">{heading}</span>
              </h2>
              {ties ? (
                <p
                  lang="en"
                  className="-mt-2 max-w-prose text-sm text-pretty text-muted-foreground lg:col-start-1"
                  data-testid="no-code-summary"
                >
                  {noCodeSummary(profile)}
                </p>
              ) : code.length < 3 ? (
                <p
                  lang={fil ? "fil" : undefined}
                  className="-mt-2 text-sm text-muted-foreground lg:col-start-1"
                >
                  {shortCodeNote(code, fil ? "fil" : "en")}
                </p>
              ) : null}
              {contest && (
                <ul
                  aria-label="Types equally endorsed for the open places"
                  className="-mt-1 flex flex-wrap gap-2 lg:col-start-1"
                  data-testid="competing-types"
                >
                  {contest.tier.letters.map((letter) => (
                    <li
                      key={letter}
                      lang={fil ? "fil" : undefined}
                      className="flex items-center gap-1.5 rounded-full bg-tag py-1 pr-3 pl-1 text-sm font-semibold text-tag-foreground"
                    >
                      <TraitEmblem letter={letter} className="size-7" />
                      {typeName(letter)}
                    </li>
                  ))}
                </ul>
              )}
              {profile.chosenOrder && (
                <p
                  lang="en"
                  className="-mt-2 text-sm text-muted-foreground lg:col-start-1"
                  data-testid="chosen-order-note"
                >
                  {CHOSEN_ORDER_NOTE}
                </p>
              )}
              {/* The code spelled as emblems, each centered over its own
                  name in equal-width columns. The emblems are decorative (the
                  h2 says the letters); the names stay readable. */}
              {/* Plain 1fr (not Tailwind's minmax(0,1fr)): under w-fit, only
                  an auto minimum makes the three columns share the widest
                  name's width. */}
              <ul
                className={cn(
                  "grid w-fit gap-x-1 min-[360px]:gap-x-2 min-[400px]:gap-x-3 sm:gap-x-5 lg:col-start-2 lg:row-start-1 lg:mr-32 lg:gap-x-8",
                  EMBLEM_COLUMNS[unresolved ? 3 : code.length],
                  CODE_ROW_SPAN[
                    3 +
                      (ties || code.length < 3 ? 1 : 0) +
                      (unresolved ? 1 : 0) +
                      (profile.chosenOrder ? 1 : 0)
                  ],
                )}
              >
                {code.map((letter) => (
                  <li
                    key={letter}
                    className="flex flex-col items-center gap-1.5 text-center"
                  >
                    <TraitEmblem
                      letter={letter}
                      className="size-16 sm:size-20 lg:size-24"
                    />
                    <span
                      lang={fil ? "fil" : undefined}
                      className="text-[0.6875rem] text-muted-foreground min-[360px]:text-xs min-[400px]:text-sm sm:text-base"
                    >
                      {typeName(letter)}
                    </span>
                    {tied && isTied(letter) && (
                      <span className="rounded-full bg-tag px-2 py-0.5 text-[0.6875rem] font-semibold text-tag-foreground">
                        Tied
                      </span>
                    )}
                  </li>
                ))}
                {Array.from({ length: openPlaces }, (_, index) => (
                  <li
                    key={`open-${index}`}
                    data-testid="open-place"
                    className="flex flex-col items-center gap-1.5 text-center"
                  >
                    <span
                      aria-hidden
                      className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/60 font-heading text-3xl font-bold text-muted-foreground sm:size-20 lg:size-24"
                    >
                      ?
                    </span>
                    <span className="text-[0.6875rem] text-muted-foreground min-[360px]:text-xs min-[400px]:text-sm sm:text-base">
                      Open place
                    </span>
                    <span className="rounded-full bg-tag px-2 py-0.5 text-[0.6875rem] font-semibold text-tag-foreground">
                      Tied
                    </span>
                  </li>
                ))}
              </ul>
              <div
                className="flex flex-wrap items-center gap-2 lg:col-start-1 print:hidden"
                data-print-hidden
              >
                <CareerLookDialog code={unresolved ? profile.shown : code} />
                <ResultsKeepsakeActions />
              </div>
              </div>
              )}
            </BentoGridItem>
          </BlurFade>

          {/* Scores: the radar and all six score bars in one full-width
              card. Graph and its key on the left, bars on the right from md. */}
          <BlurFade
            inView
            delay={0.06}
            className={cn("md:col-span-3", printSingle)}
          >
            <BentoGridItem
              headingId="radar-heading"
              title={
                fil ? <span lang="fil">{t.sixTraitsTitle}</span> : "Your six RIASEC types"
              }
              icon={
                <RadarIcon className="size-5 text-primary-strong" aria-hidden />
              }
              description={
                fil ? (
                  <span lang="fil">
                    {t.sixTraitsDescription(max)}
                    {profile.status === "clear" && ` ${t.radarCodeNote}`}
                  </span>
                ) : profile.status === "clear" ? (
                  `Scores out of ${max}. Colored bars are the types in your code.`
                ) : profile.status === "none" ? (
                  `Scores out of ${max}.`
                ) : (
                  `Scores out of ${max}. Colored bars are the types shown above.`
                )
              }
              className="h-full"
            >
              <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-x-8">
                <RiasecRadar
                  scores={scores}
                  max={max}
                  className="mx-auto w-full max-w-72 md:row-span-2"
                />
                {/* How to read the graph, in words: the picture alone
                    confused readers. From md it sits under the bars, so both
                    columns end up about the same height. */}
                <div
                  lang={fil ? "fil" : undefined}
                  className="flex w-full flex-col gap-1 text-sm text-muted-foreground md:col-start-2 md:row-start-2 md:self-start"
                >
                  <p className="flex items-center gap-2 font-semibold text-foreground">
                    <span
                      aria-hidden
                      className="size-3.5 shrink-0 rounded-sm border-2 border-primary-strong bg-primary/40"
                    />
                    {fil ? t.radarKey : "Blue shape: your scores"}
                  </p>
                  <p>
                    {fil
                      ? t.radarHowTo(max)
                      : `The farther it reaches, the higher your score! The center means 0, and the outermost grid line means 7. Hover over or tap an icon to learn what each type means.`}
                  </p>
                </div>

                {/* All six scores as bars, highest first; types on the same
                    score sit together and say so (PRD FR-4.3). The types
                    shown above wear their trait color; the rest stay quiet.
                    Visual only: the radar's sr-only table carries the data. */}
                <ul
                  className="flex flex-col gap-2.5 md:col-start-2 md:row-start-1 md:self-end"
                  aria-hidden
                >
                  {profile.tiers
                    .flatMap((tier) =>
                      tier.letters.map((letter) => ({ letter, tier })),
                    )
                    .map(({ letter, tier }) => {
                    const trait = traitForLetter(letter);
                    const inCode = highlighted.includes(letter);
                    const percent =
                      max > 0 ? Math.round((scores[trait] / max) * 100) : 0;
                    return (
                      <li key={trait} className="flex flex-col gap-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            lang={fil ? "fil" : undefined}
                            className={cn(
                              "font-heading text-sm",
                              inCode
                                ? "font-bold text-foreground"
                                : "font-semibold text-muted-foreground",
                            )}
                          >
                            {typeName(letter)}
                            {tier.tied && (
                              <span className="ml-2 rounded-full bg-tag px-1.5 py-0.5 align-middle text-[0.625rem] font-semibold text-tag-foreground">
                                {fil ? "Patas" : "Tied"}
                              </span>
                            )}
                          </span>
                          <span
                            className={cn(
                              "font-heading text-sm font-semibold tabular-nums",
                              inCode
                                ? "text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            <NumberTicker value={scores[trait]} /> / {max}
                          </span>
                        </div>
                        {/* The pale trait fills need an edge to stand
                            out from the track. */}
                        <Progress
                          value={percent}
                          indicatorClassName={
                            inCode
                              ? cn(
                                  letterChip(letter),
                                  "inset-ring inset-ring-trait-foreground/45",
                                )
                              : "bg-muted-foreground/45"
                          }
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
              {/* The student's own answer sheet: each statement, their
                  answer, and the type it counts toward. */}
              <div className="flex justify-center pt-2 print:hidden" data-print-hidden>
                <AnswersDialog />
              </div>
            </BentoGridItem>
          </BlurFade>

          {/* No UI: mounting this is what saves the result row for admin
              stats (PRD FR-9, BACKEND.md), so it must stay on the page. */}
          <SavedResultsPanel />

          {/* Majors and related pathways for each code letter (official
              RIASEC sheet). Every item listed, no ranking or match labels. */}
          {profile.status !== "none" && (
            <BlurFade
              inView
              delay={0.1}
              className={cn("md:col-span-3", printSingle)}
            >
              <PathwayResults profile={profile} />
            </BlurFade>
          )}

          {/* Scope disclaimer, closing the results: it frames everything
              above as exploratory. */}
          <BlurFade
            inView
            delay={0.12}
            className={cn("md:col-span-3", printSingle)}
          >
            <section
              aria-labelledby="disclaimer-heading"
              lang={fil ? "fil" : undefined}
              className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5 shadow-bento sm:p-6 print:shadow-none"
            >
              <h2
                id="disclaimer-heading"
                className="font-heading text-lg font-bold text-foreground"
              >
                {fil ? t.disclaimerTitle : "Disclaimer"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {fil ? t.disclaimer : DISCLAIMER_EN}
              </p>
            </section>
          </BlurFade>
        </BentoGrid>

        <p className="hidden text-center text-xs text-muted-foreground print:block">
          AlignEd results · generated {new Date().toLocaleDateString("en-PH")} ·
          aligned.website
        </p>
      </div>
    </div>
  );
}
