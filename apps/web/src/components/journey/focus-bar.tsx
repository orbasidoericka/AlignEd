// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { useRef, useState, type ReactElement, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { CheckIcon, HouseIcon, RotateCcw } from "lucide-react";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogCornerClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Wordmark } from "@/components/blocks/wordmark";
import { LanguageToggle } from "@/components/journey/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useHydrated } from "@/hooks/use-hydrated";
import { useAssessmentStore } from "@/store/useAssessmentStore";

// Icon-only bar buttons name themselves with aria-label and show the same
// words as a tooltip, so dropping the visible text loses nothing.
function BarTooltip({
  trigger,
  children,
}: {
  trigger: ReactElement;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={trigger} />
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
}

const barIconButton = (label: string) => (
  <Button
    variant="ghost"
    size="icon"
    aria-label={label}
    className="text-muted-foreground hover:text-foreground"
  />
);

// Minimal Focus Mode top bar: brand, autosave state, guarded exit. Exit
// attempts get a reassurance dialog instead of silent data anxiety.
export function FocusBar() {
  const router = useRouter();
  // The exit dialog is controlled so the wordmark can open it too; when it
  // did, closing returns focus to the wordmark rather than the home button.
  const [exitOpen, setExitOpen] = useState(false);
  const [openedFromLogo, setOpenedFromLogo] = useState(false);
  const logoRef = useRef<HTMLAnchorElement>(null);
  const lastUpdated = useAssessmentStore((state) => state.lastUpdated);
  // Arriving on the quiz stamps lastUpdated on its own (it restarts the
  // session TTL), so the chip waits for an answer rather than claiming a save
  // the student has not made yet.
  const answeredCount = useAssessmentStore(
    (state) => Object.keys(state.answers).length,
  );
  // False on the server and during hydration, so the persisted "Saved" chip
  // never causes a hydration mismatch.
  const hydrated = useHydrated();
  const reset = useAssessmentStore((state) => state.reset);
  const pathname = usePathname();
  // Start over belongs to the quiz only; on Profile Setup there is nothing
  // answered to discard yet, and the form already starts from scratch.
  const onAssessment = pathname === "/assessment";
  // The language switch applies to both steps: it sets the statements'
  // language for the quiz ahead, and Profile Setup's own copy follows it too.
  const showLanguageToggle =
    pathname === "/assessment" || pathname === "/assessment/profile";

  const saved = hydrated && lastUpdated !== null && answeredCount > 0;

  // Wipes the whole session — profile and every answer — and drops the
  // student back at the start of the journey. Irreversible, so it is gated
  // behind a confirm.
  const startOver = () => {
    reset();
    router.push("/assessment/profile");
  };

  return (
    <TooltipProvider>
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4">
          <Link
            ref={logoRef}
            href="/"
            aria-label="Go to AlignEd home"
            // Mid-quiz the wordmark is an exit like the home button, so it asks
            // first with the same "Take a break?" dialog. Profile Setup has
            // nothing answered yet and navigates straight home.
            onClick={(event) => {
              if (!onAssessment) return;
              event.preventDefault();
              setOpenedFromLogo(true);
              setExitOpen(true);
            }}
            className="cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Wordmark className="h-7" priority />
          </Link>

          <div className="flex items-center gap-2">
            {saved && (
              <span
                className="flex items-center gap-1 text-sm font-medium text-positive"
                role="status"
              >
                <CheckIcon className="size-4" aria-hidden />
                Saved
              </span>
            )}

            {showLanguageToggle && <LanguageToggle />}
            <ThemeToggle />

            {onAssessment && (
              <AlertDialog>
                <BarTooltip
                  trigger={
                    <AlertDialogTrigger render={barIconButton("Start over")}>
                      <RotateCcw className="size-4" aria-hidden />
                    </AlertDialogTrigger>
                  }
                >
                  Start over
                </BarTooltip>
                <AlertDialogContent>
                  <AlertDialogCornerClose />
                  <AlertDialogHeader className="pr-10">
                    <AlertDialogTitle>Start over?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This erases your profile and every answer on this device
                      and takes you back to the beginning. It cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogClose
                      render={
                        <Button
                          variant="destructive"
                          size="lg"
                          onClick={startOver}
                        />
                      }
                    >
                      Confirm
                    </AlertDialogClose>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            <AlertDialog
              open={exitOpen}
              onOpenChange={(open) => {
                // Opened by the home button itself: focus goes back there.
                if (open) setOpenedFromLogo(false);
                setExitOpen(open);
              }}
            >
              <BarTooltip
                trigger={
                  <AlertDialogTrigger render={barIconButton("Exit to home")}>
                    <HouseIcon className="size-4" aria-hidden />
                  </AlertDialogTrigger>
                }
              >
                Exit to home
              </BarTooltip>
              <AlertDialogContent
                finalFocus={openedFromLogo ? logoRef : undefined}
              >
                <AlertDialogCornerClose />
                <AlertDialogHeader className="pr-10">
                  <AlertDialogTitle>Take a break?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your answers are saved on this device. You can come back
                    anytime and continue right where you left off.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogClose
                    render={
                      <Button
                        variant="destructive"
                        size="lg"
                        onClick={() => router.push("/")}
                      />
                    }
                  >
                    Exit to home
                  </AlertDialogClose>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </header>
    </TooltipProvider>
  );
}
