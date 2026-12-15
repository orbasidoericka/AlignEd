import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { RiasecScores } from "@/store/useAssessmentStore";

import { POINTS_PER_TRAIT, ScoringExample } from "./scoring-example";

const MIKA: RiasecScores = {
  realistic: 2,
  investigative: 5,
  artistic: 6,
  social: 5,
  enterprising: 3,
  conventional: 1,
};

// The same answers with no tie: code A-I-S.
const ANA: RiasecScores = { ...MIKA, investigative: 4, social: 3, enterprising: 2 };

describe("ScoringExample", () => {
  it("gives a code by place when the scores tie, and never says top", () => {
    const { container } = render(<ScoringExample name="Mika" scores={MIKA} />);
    expect(screen.getByText("A-I/S")).toBeInTheDocument();
    expect(screen.queryByText("A-I-S")).toBeNull();
    expect(container).not.toHaveTextContent(/top/i);
    expect(screen.queryByText(/\?/)).toBeNull();
  });

  it("gives no code when all six scores are equal", () => {
    render(
      <ScoringExample
        name="Lia"
        scores={{ realistic: 4, investigative: 4, artistic: 4, social: 4, enterprising: 4, conventional: 4 }}
      />,
    );
    expect(
      screen.getByText("No Holland Code is given: the scores tied."),
    ).toBeInTheDocument();
  });

  it("shows the full code when nothing ties", () => {
    render(
      <ScoringExample name="Ana" scores={{ ...MIKA, investigative: 4, social: 3, enterprising: 2 }} />,
    );
    expect(screen.getByText("A-I-S")).toBeInTheDocument();
  });

  it("reads every trait's score out of seven", () => {
    render(<ScoringExample name="Ana" scores={ANA} />);
    expect(
      screen.getByText("Artistic: 6 out of 7, in the top three"),
    ).toBeInTheDocument();
    expect(screen.getByText("Realistic: 2 out of 7")).toBeInTheDocument();
  });

  it("draws seven pips per trait, filled for each point", () => {
    const { container } = render(<ScoringExample name="Mika" scores={MIKA} />);
    const rows = container.querySelectorAll("li");
    expect(rows).toHaveLength(6);
    const scores = Object.values(MIKA);
    rows.forEach((row, i) => {
      expect(row.querySelectorAll("svg[viewBox='0 0 10 11.5']")).toHaveLength(
        POINTS_PER_TRAIT,
      );
      expect(row.querySelectorAll("[data-filled]")).toHaveLength(scores[i]!);
    });
  });

  it("marks exactly the types in the code, tied ones included", () => {
    const { container } = render(<ScoringExample name="Ana" scores={ANA} />);
    expect(container.querySelectorAll("li[data-in-code]")).toHaveLength(3);
    const tied = render(<ScoringExample name="Mika" scores={MIKA} />);
    expect(tied.container.querySelectorAll("li[data-in-code]")).toHaveLength(3);
  });

  it("keeps the type ahead of the tie and says tied types are not put in order", () => {
    render(<ScoringExample name="Mika" scores={MIKA} />);
    expect(
      screen.getByText(
        /Artistic has your highest score \(6\)\. Investigative and Social are equally endorsed for second place \(5\)\. Tied types share one place: their order is not a ranking\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/R-I-A-S-E-C/)).toBeNull();
  });

  it("says nothing about ties when there are none in the code", () => {
    render(
      <ScoringExample
        name="Ana"
        scores={{ ...MIKA, investigative: 4, social: 3, enterprising: 2 }}
      />,
    );
    expect(screen.queryByText(/tied/i)).toBeNull();
  });
});
