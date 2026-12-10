// Copyright (c) 2026 EdTech. All rights reserved.

"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";

import { Button } from "@/components/ui/button";
import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { letterChip } from "@/lib/riasec/letter-chip-styles";
import { TRAIT_META, TRAIT_ORDER } from "@/lib/riasec/scoring";
import {
  strandLabel,
  strandShortName,
  trackOfStrand,
} from "@/lib/riasec/types";
import type { SavedResult } from "@/lib/saved-results/repository";
import {
  emphasizedLetters,
  isUniformMarker,
  storedCodeLabel,
} from "@/lib/saved-results/stored-code";
import { cn } from "@/lib/utils";

// The admin page's latest results, ten rows per page.

const PAGE_SIZE = 10;

const dateFormat = new Intl.DateTimeFormat("en-PH", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

export function LatestResults({ results }: { results: SavedResult[] }) {
  const [page, setPage] = useState(0);

  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        <Inbox className="size-6" aria-hidden />
        No results yet.
      </div>
    );
  }
  const pageCount = Math.ceil(results.length / PAGE_SIZE);
  // The list can shrink under a kept page index (a refresh after purging).
  const current = Math.min(page, pageCount - 1);
  const start = current * PAGE_SIZE;
  const visible = results.slice(start, start + PAGE_SIZE);
  return (
    <>
      <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
        {/* Fixed layout with set column widths, so the columns stay put from
            page to page instead of resizing to each page's longest value.
            Strand takes the space left over. */}
        <table className="w-full min-w-[56rem] table-fixed text-sm">
          <colgroup>
            <col className="w-36" />
            <col className="w-28" />
            <col className="w-28" />
            <col />
            <col className="w-16" />
            {TRAIT_ORDER.map((trait) => (
              <col key={trait} className="w-12" />
            ))}
          </colgroup>
          <thead>
            <tr className="text-left text-muted-foreground">
              <th scope="col" className="rounded-l-lg bg-muted px-3 py-2.5 font-semibold">Taken</th>
              <th scope="col" className="bg-muted px-3 py-2.5 font-semibold">Code</th>
              <th scope="col" className="bg-muted px-3 py-2.5 font-semibold">Grade</th>
              <th scope="col" className="bg-muted px-3 py-2.5 font-semibold">Strand</th>
              <th scope="col" className="bg-muted px-3 py-2.5 font-semibold">Age</th>
              {TRAIT_ORDER.map((trait, i) => (
                <th
                  key={trait}
                  scope="col"
                  className={cn(
                    "bg-muted px-3 py-2.5 text-right font-semibold",
                    i === TRAIT_ORDER.length - 1 && "rounded-r-lg",
                  )}
                  title={RIASEC_PATHWAYS[TRAIT_META[trait].letter].name}
                >
                  {TRAIT_META[trait].letter}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((result) => (
              <tr
                key={result.resultsId}
                className="border-b border-border/60 transition-colors duration-150 last:border-0 hover:bg-muted/50"
              >
                <td className="px-3 py-3 whitespace-nowrap text-foreground">
                  {dateFormat.format(new Date(`${result.takenOn}T00:00:00`))}
                </td>
                <td className="px-3 py-3">
                  {isUniformMarker(result.code) ? (
                    // All Yes / All No: words on a neutral pill, not a trait.
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap text-foreground">
                      {storedCodeLabel(result.code)}
                    </span>
                  ) : (
                  <span className="flex items-center gap-1">
                    <span className="sr-only">{storedCodeLabel(result.code)}</span>
                    {result.code.map((letter, i) => (
                      <span
                        key={i}
                        aria-hidden
                        className={cn(
                          "flex size-6 items-center justify-center rounded-full text-xs font-extrabold",
                          letterChip(letter),
                        )}
                      >
                        {letter}
                      </span>
                    ))}
                  </span>
                  )}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  {result.gradeLevel ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                      Grade {result.gradeLevel}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Not given</span>
                  )}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  {result.strand ? (
                    <span className="flex flex-col" title={strandLabel(result.strand) ?? undefined}>
                      <span className="font-medium text-foreground">
                        {strandShortName(result.strand)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {trackOfStrand(result.strand)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Not given</span>
                  )}
                </td>
                <td className="px-3 py-3 text-foreground tabular-nums">
                  {result.age ?? <span className="text-muted-foreground">N/A</span>}
                </td>
                {TRAIT_ORDER.map((trait) => {
                  const inCode = emphasizedLetters(result.code).includes(
                    TRAIT_META[trait].letter,
                  );
                  return (
                    <td
                      key={trait}
                      className={cn(
                        "px-3 py-3 text-right tabular-nums",
                        inCode
                          ? "font-bold text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {result.scores[trait]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col items-center gap-3 border-t border-border pt-4 sm:flex-row sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {(start + 1).toLocaleString()}–
            {(start + visible.length).toLocaleString()}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {results.length.toLocaleString()}
          </span>
        </p>
        {pageCount > 1 && (
          <nav aria-label="Results pages" className="flex items-center gap-2">
            <Button
              variant="outline"
              size="lg"
              className="rounded-full px-4"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft data-icon="inline-start" />
              <span className="max-sm:sr-only">Previous</span>
            </Button>
            <span className="px-1 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
              Page{" "}
              <span className="font-semibold text-foreground">{current + 1}</span>{" "}
              of {pageCount}
            </span>
            <Button
              variant="outline"
              size="lg"
              className="rounded-full px-4"
              disabled={current === pageCount - 1}
              onClick={() => setPage(current + 1)}
            >
              <span className="max-sm:sr-only">Next</span>
              <ChevronRight data-icon="inline-end" />
            </Button>
          </nav>
        )}
      </div>
    </>
  );
}
