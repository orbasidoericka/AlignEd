// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { toast } from "sonner";

// An incomplete attempt never gets a result (PRD §5, FR-4.6, expert review
// item 14): opening Results before all statements are answered sends the
// student back to the quiz, and this says why. The guard runs in the site
// layout and the toaster lives in the focus layout, so the guard leaves a
// sessionStorage flag and the quiz shows the notice once it has mounted.
// Every storage failure is silent: the quiz's own "Still open" list remains.

export const INCOMPLETE_RESULTS_FLAG = "aligned.results-incomplete";
const TOAST_ID = "incomplete-results";

export function flagIncompleteResults(): void {
  try {
    window.sessionStorage.setItem(INCOMPLETE_RESULTS_FLAG, "1");
  } catch {
    // Silent.
  }
}

/** Reads and clears the flag, so the notice shows once per redirect. */
export function takeIncompleteResultsFlag(): boolean {
  try {
    const flagged = window.sessionStorage.getItem(INCOMPLETE_RESULTS_FLAG) !== null;
    if (flagged) window.sessionStorage.removeItem(INCOMPLETE_RESULTS_FLAG);
    return flagged;
  } catch {
    return false;
  }
}

/** The notice's words: what is left, and that results come after. */
export function incompleteResultsMessage(remaining: number, total: number): string {
  if (remaining >= total) {
    return `Your results appear once you answer all ${total} statements.`;
  }
  return remaining === 1
    ? "1 statement is still open. Answer it to see your results."
    : `${remaining} statements are still open. Answer them to see your results.`;
}

export function showIncompleteResultsToast(remaining: number, total: number) {
  toast.custom(
    () => (
      <div className="flex w-full items-start gap-3 rounded-2xl border border-notice-border bg-notice-surface px-4 py-3.5 text-notice-foreground shadow-overlay">
        <span
          aria-hidden
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-base leading-none font-extrabold text-primary-foreground"
        >
          i
        </span>
        <p className="text-sm leading-snug font-medium">
          {incompleteResultsMessage(remaining, total)}
        </p>
      </div>
    ),
    { id: TOAST_ID, duration: 7000 },
  );
}
