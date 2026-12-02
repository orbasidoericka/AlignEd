import { render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QUESTIONS } from "@/lib/riasec/questions";
import { useAssessmentStore } from "@/store/useAssessmentStore";

import { ResultsDashboard } from "./results-dashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const saveResults = vi.hoisted(() => vi.fn());
vi.mock("@/lib/saved-results/client", () => ({ saveResults }));

function completeAssessment(nickname: string) {
  const { reset, setProfile, setAnswer } = useAssessmentStore.getState();
  reset();
  setProfile({ nickname, gradeLevel: "11" });
  for (const question of QUESTIONS) {
    setAnswer(question.id, { trait: question.trait, value: 1 });
  }
}

describe("ResultsDashboard greeting", () => {
  beforeEach(() => {
    useAssessmentStore.getState().reset();
    saveResults.mockReset();
    saveResults.mockResolvedValue({ ok: true, value: "ALGN-7KQ2-MX9P" });
  });

  it("saves the finished result once, silently, and stores its results ID", async () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    await waitFor(() => {
      expect(useAssessmentStore.getState().resultsId).toBe("ALGN-7KQ2-MX9P");
    });
    expect(saveResults).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("results-id")).toBeNull();
  });

  it("greets the student by the nickname they chose", () => {
    completeAssessment("MARI-EL");
    render(<ResultsDashboard />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent("Here are your results, MARI-EL");
  });

  it("is the page's only h1, so every card sits beneath it as an h2", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    // The Holland Code card is the payoff, but it is still a section of the
    // page, not a second title for it.
    expect(
      screen.getByRole("heading", { level: 2, name: /You are an/ }),
    ).toBeInTheDocument();
  });

  it("offers the career look from the Holland Code card", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    expect(
      screen.getByRole("button", { name: /Try your career look/ }),
    ).toBeInTheDocument();
  });

  it("puts the keepsake actions in the Holland Code card as named icon buttons", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    const codeCard = screen
      .getByRole("heading", { level: 2, name: /You are an/ })
      .closest("section")!;
    for (const name of [
      "Download PDF",
      "Email me my results",
      "Share my results",
    ]) {
      const button = within(codeCard).getByRole("button", { name });
      // Icon only: the name comes from aria-label, not visible text.
      expect(button.textContent).toBe("");
    }
    // Retake moved to the site navbar.
    expect(
      within(codeCard).queryByRole("button", { name: "Retake assessment" }),
    ).toBeNull();
  });

  it("centers each trait name under its own emblem", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    const codeCard = screen
      .getByRole("heading", { level: 2, name: /You are an/ })
      .closest("section")!;
    const items = within(codeCard).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    for (const item of items) {
      expect(item.querySelector("svg")).not.toBeNull();
      expect(item.className).toContain("items-center");
    }
  });

  it("names the emblems and the graph legend by RIASEC type", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    const card = (name: RegExp | string) =>
      screen.getByRole("heading", { level: 2, name }).closest("section")!;
    expect(
      within(card(/You are an/))
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Realistic", "Investigative", "Artistic"]);

    const radar = card("Your six RIASEC types");
    expect(radar).toHaveTextContent("Blue shape: your scores");
    const legend = [...radar.querySelectorAll("ul > li")];
    expect(legend).toHaveLength(6);
    expect(legend.at(-1)).toHaveTextContent(/^Conventional\d+ \/ 7/);
  });

  it("shows all six bars beside the graph, the code's in their type's color", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    // One card for the graph and the bars; the old breakdown card is gone.
    expect(
      screen.queryByRole("heading", { name: "What your code means" }),
    ).toBeNull();
    const fills = screen
      .getByRole("heading", { level: 2, name: "Your six RIASEC types" })
      .closest("section")!
      .querySelectorAll('[data-slot="progress-indicator"]');
    expect([...fills].map((fill) => fill.className)).toEqual([
      ...["r", "i", "a"].map((letter) =>
        expect.stringContaining(`bg-trait-${letter}`),
      ),
      ...[0, 1, 2].map(() => expect.stringContaining("bg-muted-foreground")),
    ]);
  });

  it("puts the disclaimer after the RIASEC type cards", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    const disclaimer = screen.getByRole("heading", { name: "Disclaimer" });
    const topCard = screen.getByRole("heading", { level: 2, name: "Realistic" });
    expect(
      topCard.compareDocumentPosition(disclaimer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("drops the name, not the greeting, when there is no nickname", () => {
    // A v1-v3 payload that predates the nickname field rehydrates with "".
    const { reset, setAnswer } = useAssessmentStore.getState();
    reset();
    for (const question of QUESTIONS) {
      setAnswer(question.id, { trait: question.trait, value: 1 });
    }
    render(<ResultsDashboard />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent("Here are your results");
    expect(heading.textContent).not.toMatch(/,\s*$/);
  });
});
