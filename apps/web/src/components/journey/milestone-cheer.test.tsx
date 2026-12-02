// Copyright (c) 2026 EdTech. All rights reserved.
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MILESTONE_CHEERS } from "@/lib/riasec/encouragement";

const motionPrefs = vi.hoisted(() => ({ reduce: false }));

// The exit fade runs on animation frames, which fake timers never advance, so
// a dismissed bubble would linger in the DOM forever. The tests cover when the
// cheer shows and clears, not how it fades, so presence becomes a plain
// conditional render. Reduced motion is switchable per test.
vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return {
    ...actual,
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => (
      <>{children}</>
    ),
    useReducedMotion: () => motionPrefs.reduce,
  };
});

import { MilestoneCheer, TYPING_MS, VISIBLE_MS } from "./milestone-cheer";

// Lets Hexi finish "typing" so the words are in the bubble.
const finishTyping = () => act(() => vi.advanceTimersByTime(TYPING_MS));

describe("MilestoneCheer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    motionPrefs.reduce = false;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires each milestone once as the count crosses it", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={0} language="en" />,
    );
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    for (const cheer of MILESTONE_CHEERS) {
      rerender(<MilestoneCheer answeredCount={cheer.at} language="en" />);
      finishTyping();
      expect(screen.getByRole("status")).toHaveTextContent(cheer.en);
      // Let it clear so the next milestone is the only thing showing.
      act(() => vi.runAllTimers());
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    }
  });

  it("types first: dots, no words, until the typing beat ends", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={10} language="en" />,
    );
    rerender(<MilestoneCheer answeredCount={11} language="en" />);
    const status = screen.getByRole("status");
    expect(status).not.toBeEmptyDOMElement();
    expect(status).not.toHaveTextContent(MILESTONE_CHEERS[0].en);

    finishTyping();
    expect(status).toHaveTextContent(MILESTONE_CHEERS[0].en);
  });

  it("skips the typing beat under reduced motion", () => {
    motionPrefs.reduce = true;
    const { rerender } = render(
      <MilestoneCheer answeredCount={10} language="en" />,
    );
    rerender(<MilestoneCheer answeredCount={11} language="en" />);
    expect(screen.getByRole("status")).toHaveTextContent(
      MILESTONE_CHEERS[0].en,
    );

    act(() => vi.advanceTimersByTime(VISIBLE_MS));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("does not refire after the count dips back under a passed threshold", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={11} language="en" />,
    );
    // 11 was already passed on mount, so nothing fires (resume behaviour).
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    // The rapid-answer guard clears an answer, then the student re-answers.
    rerender(<MilestoneCheer answeredCount={10} language="en" />);
    rerender(<MilestoneCheer answeredCount={11} language="en" />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("resuming past earlier milestones never flashes them", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={30} language="en" />,
    );
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    // The next band still fires normally.
    rerender(<MilestoneCheer answeredCount={32} language="en" />);
    finishTyping();
    expect(screen.getByRole("status")).toHaveTextContent(
      MILESTONE_CHEERS[2].en,
    );
  });

  it("keeps the words up for the full visible window, then clears", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={10} language="en" />,
    );
    rerender(<MilestoneCheer answeredCount={11} language="en" />);
    finishTyping();

    act(() => vi.advanceTimersByTime(VISIBLE_MS - 1));
    expect(screen.getByRole("status")).toHaveTextContent(
      MILESTONE_CHEERS[0].en,
    );
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("flags Hexi as speaking for the whole bubble, typing included", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={10} language="en" />,
    );
    const status = screen.getByRole("status");
    expect(status).not.toHaveAttribute("data-speaking");

    rerender(<MilestoneCheer answeredCount={11} language="en" />);
    expect(status).toHaveAttribute("data-speaking");
    finishTyping();
    expect(status).toHaveAttribute("data-speaking");

    act(() => vi.advanceTimersByTime(VISIBLE_MS));
    expect(status).not.toHaveAttribute("data-speaking");
  });

  it("never flags Hexi as speaking while suppressed", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={10} language="en" />,
    );
    rerender(<MilestoneCheer answeredCount={11} language="en" suppressed />);
    expect(screen.getByRole("status")).not.toHaveAttribute("data-speaking");
  });

  it("renders nothing while suppressed", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={10} language="en" />,
    );
    rerender(<MilestoneCheer answeredCount={11} language="en" suppressed />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("shows Filipino copy with a lang attribute", () => {
    const { rerender } = render(
      <MilestoneCheer answeredCount={20} language="fil" />,
    );
    rerender(<MilestoneCheer answeredCount={21} language="fil" />);
    finishTyping();
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(MILESTONE_CHEERS[1].fil);
    expect(status.querySelector("[lang='fil']")).not.toBeNull();
  });
});
