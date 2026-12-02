// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import {
  MILESTONE_CHEERS,
  type MilestoneCheerEntry,
} from "@/lib/riasec/encouragement";
import type { QuestionLanguage } from "@/lib/riasec/questions";

// Hexi "types" for this long before the words appear, then the words stay for
// the full visible window. Reduced motion skips the typing beat.
export const TYPING_MS = 700;
export const VISIBLE_MS = 4000;

interface MilestoneCheerProps {
  answeredCount: number;
  language: QuestionLanguage;
  /** True while the open-questions notice is up, so the two never stack. */
  suppressed?: boolean;
}

// Hexi's chat bubble at 25/50/75% answered. Rendered inside the Hexi wrapper
// and absolutely positioned where hexi.svg draws its "..." thought bubble, so
// Hexi's thought turns into speech. While it shows, the wrapper's
// data-speaking flag makes AssessmentRunner crossfade Hexi to hexi-talk.svg,
// which has no thought bubble, sparkles or hop to move under the words, and
// back again as the bubble fades. Each milestone fires once per session: the
// rapid-answer guard clearing an answer may dip the count back under a
// threshold, but the cheer never replays.
export function MilestoneCheer({
  answeredCount,
  language,
  suppressed = false,
}: MilestoneCheerProps) {
  const reduceMotion = useReducedMotion();

  // Milestones already behind the student on arrival never fire: resuming at
  // statement 30 is not the moment to celebrate the first quarter.
  const fired = useRef<Set<number> | null>(null);
  if (fired.current === null) {
    fired.current = new Set(
      MILESTONE_CHEERS.filter((m) => m.at <= answeredCount).map((m) => m.at),
    );
  }

  const [cheer, setCheer] = useState<MilestoneCheerEntry | null>(null);
  const [typing, setTyping] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unfired = MILESTONE_CHEERS.filter(
      (m) => m.at <= answeredCount && !fired.current!.has(m.at),
    );
    if (unfired.length === 0) return;
    for (const m of unfired) fired.current!.add(m.at);

    const typeFirst = !reduceMotion;
    setCheer(unfired[unfired.length - 1]!);
    setTyping(typeFirst);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (typeFirst) {
      typingTimer.current = setTimeout(() => setTyping(false), TYPING_MS);
    }
    hideTimer.current = setTimeout(
      () => setCheer(null),
      (typeFirst ? TYPING_MS : 0) + VISIBLE_MS,
    );
    // reduceMotion is read at fire time only; a change mid-cheer need not
    // restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answeredCount]);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (typingTimer.current) clearTimeout(typingTimer.current);
    },
    [],
  );

  const speaking = cheer !== null && !suppressed;

  return (
    // Always mounted so the cheer is announced politely when it appears; it
    // queues behind the focused statement rather than interrupting it. Sits at
    // Hexi's head, to the right, where the SVG draws its "..." bubble. w-max so
    // the narrow Hexi wrapper does not squeeze the bubble. data-speaking drops
    // as the exit starts, so Hexi turns back while the bubble fades.
    <div
      role="status"
      aria-atomic="true"
      data-speaking={speaking || undefined}
      className="pointer-events-none absolute top-[25%] left-[70%] w-max -translate-y-1/2 print:hidden"
    >
      <AnimatePresence>
        {cheer && !suppressed && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            // Matches Hexi's 200ms crossfade back to its idle loop.
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            style={{ transformOrigin: "left center" }}
            lang={language === "fil" ? "fil" : undefined}
            className="relative max-w-[min(13rem,calc(50vw-3.5rem))] rounded-2xl rounded-bl-sm bg-stage-assessment px-3 py-1.5 text-left text-xs leading-4 font-bold text-pretty text-stage-assessment-foreground shadow-chip sm:px-4 sm:py-2 sm:text-sm sm:leading-5 lg:pointer-fine:max-w-60"
          >
            {/* The tail, pointing back at Hexi. */}
            <span
              aria-hidden
              className="absolute bottom-1.5 -left-1 size-3 rotate-45 rounded-xs bg-stage-assessment"
            />
            {typing ? (
              <span
                aria-hidden
                className="relative flex h-4 items-center gap-1 px-1 sm:h-5"
              >
                <span className="size-1.5 rounded-full bg-current motion-safe:animate-typing-dot" />
                <span className="size-1.5 rounded-full bg-current motion-safe:animate-typing-dot motion-safe:[animation-delay:120ms]" />
                <span className="size-1.5 rounded-full bg-current motion-safe:animate-typing-dot motion-safe:[animation-delay:240ms]" />
              </span>
            ) : (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
                className="relative block"
              >
                {language === "fil" ? cheer.fil : cheer.en}
              </motion.span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
