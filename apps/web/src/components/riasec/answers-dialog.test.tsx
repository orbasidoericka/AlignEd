// Copyright (c) 2026 EdTech. All rights reserved.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { QUESTIONS } from "@/lib/riasec/questions";
import { useAssessmentStore } from "@/store/useAssessmentStore";

import { AnswersDialog } from "./answers-dialog";

describe("AnswersDialog", () => {
  beforeEach(() => {
    const { reset, setAnswer } = useAssessmentStore.getState();
    reset();
    // q1 (Realistic) Yes, q2 (Investigative) No, the rest left open except q42.
    setAnswer("q1", { trait: "realistic", value: 1 });
    setAnswer("q2", { trait: "investigative", value: 0 });
    setAnswer("q42", { trait: "enterprising", value: 1 });
  });

  it("keeps the list out of the page until the button is pressed", () => {
    render(<AnswersDialog />);
    expect(screen.queryByText("I like to work on cars")).toBeNull();
    expect(screen.getByRole("button", { name: "See your answers" })).toBeInTheDocument();
  });

  it("lists every statement in printed order with the answer and its type", async () => {
    render(<AnswersDialog />);
    fireEvent.click(screen.getByRole("button", { name: "See your answers" }));
    const dialog = await screen.findByRole("dialog", { name: "Your answers" });
    const rows = within(dialog).getAllByRole("listitem");
    expect(rows).toHaveLength(QUESTIONS.length);

    expect(rows[0]).toHaveTextContent("1.I like to work on cars");
    expect(rows[0]).toHaveTextContent("Yes");
    expect(rows[0]).toHaveTextContent("(Realistic)");
    expect(within(rows[0]!).getByText("Yes").className).toContain("text-success-strong");

    expect(rows[1]).toHaveTextContent("I like to do puzzles");
    expect(rows[1]).toHaveTextContent("No");
    expect(rows[1]).toHaveTextContent("(Investigative)");
    expect(within(rows[1]!).getByText("No").className).toContain("text-destructive");

    expect(rows[2]).toHaveTextContent("Not answered");
    expect(rows[41]).toHaveTextContent("42.I like to give speeches");
    expect(rows[41]).toHaveTextContent("(Enterprising)");
  });
});
