// Copyright (c) 2026 EdTech. All rights reserved.
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QUESTIONS } from "@/lib/riasec/questions";
import { useAssessmentStore } from "@/store/useAssessmentStore";

import { SiteHeader } from "./site-header";

const pathname = vi.hoisted(() => ({ current: "/results" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => pathname.current,
}));

function completeAssessment() {
  const { reset, setProfile, setAnswer } = useAssessmentStore.getState();
  reset();
  setProfile({ nickname: "FERF", gradeLevel: "11" });
  for (const question of QUESTIONS) {
    setAnswer(question.id, { trait: question.trait, value: 1 });
  }
}

describe("SiteHeader retake", () => {
  beforeEach(() => {
    useAssessmentStore.getState().reset();
    pathname.current = "/results";
  });

  it("puts Retake in the navbar on the results page", () => {
    completeAssessment();
    render(<SiteHeader />);
    // Desktop bar and mobile bar each carry one.
    const buttons = screen.getAllByRole("button", { name: "Retake assessment" });
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) expect(button.textContent).toBe("");
  });

  it("has no Retake anywhere else", () => {
    completeAssessment();
    pathname.current = "/";
    render(<SiteHeader />);
    expect(
      screen.queryByRole("button", { name: "Retake assessment" }),
    ).toBeNull();
  });

  it("has no Retake before there are results", () => {
    render(<SiteHeader />);
    expect(
      screen.queryByRole("button", { name: "Retake assessment" }),
    ).toBeNull();
  });
});
