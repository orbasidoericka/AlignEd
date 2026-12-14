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
  it("gives no code when the scores tie, and never says top", () => {
    const { container } = render(<ScoringExample name="Mika" scores={MIKA} />);
    expect(
      screen.getByText("No Holland Code is given: the scores tied."),
    ).toBeInTheDocument();
    expect(screen.queryByText("A-I-S")).toBeNull();
    expect(container).not.toHaveTextContent(/top/i);
    expect(screen.queryByText(/\?/)).toBeNull();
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

  it("marks exactly the three traits in the code, and none for a tie", () => {
    const { container } = render(<ScoringExample name="Ana" scores={ANA} />);
    expect(container.querySelectorAll("li[data-in-code]")).toHaveLength(3);
    const tied = render(<ScoringExample name="Mika" scores={MIKA} />);
    expect(tied.container.querySelectorAll("li[data-in-code]")).toHaveLength(0);
  });

  it("explains that tied types are not put in order and get no code", () => {
    render(<ScoringExample name="Mika" scores={MIKA} />);
    expect(
      screen.getByText(
        /Investigative and Social were equally endorsed \(5\)\. When types tie, they are not put in order and no Holland Code is given\./,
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
    expect(screen.queryByText(/equally endorsed/)).toBeNull();
  });
});
