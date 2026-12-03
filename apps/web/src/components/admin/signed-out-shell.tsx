// Copyright (c) 2026 EdTech. All rights reserved.

import { Wordmark } from "@/components/blocks/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";

// The frame for admin pages shown without a session (forgot and reset
// password): the header bar, Hexi, and the card, centred. Matches the
// signed-out look of /admin.

export function SignedOutShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-chrome-border bg-chrome">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Wordmark className="h-7" priority />
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
              Admin
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-12 sm:px-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- Hexi animates
            itself and respects reduced motion from inside the SVG, which only
            an <img> keeps. */}
        <img
          src="/hexi.svg"
          alt=""
          aria-hidden
          width={800}
          height={600}
          className="pointer-events-none h-auto w-40 shrink-0 select-none sm:w-48"
        />
        {children}
      </main>
    </div>
  );
}
