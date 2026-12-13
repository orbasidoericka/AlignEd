import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QUESTIONS } from "@/lib/riasec/questions";
import { UNIFORM_RESULT_MESSAGE } from "@/lib/riasec/scoring";
import { useAssessmentStore } from "@/store/useAssessmentStore";

import { ResultsDashboard } from "./results-dashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const saveResults = vi.hoisted(() => vi.fn());
vi.mock("@/lib/saved-results/client", () => ({ saveResults }));

// Yes counts per type: R 7, I 6, A 5, S 4, E 3, C 0, an ordinary result
// with no tie, whose code is R-I-A. `yesPerType` overrides it, e.g. all Yes,
// all No, or a tie.
const ORDINARY = {
  realistic: 7,
  investigative: 6,
  artistic: 5,
  social: 4,
  enterprising: 3,
  conventional: 0,
};

function completeAssessment(
  nickname: string,
  yesPerType: Record<string, number> = ORDINARY,
) {
  const { reset, setProfile, setAnswer } = useAssessmentStore.getState();
  reset();
  setProfile({ nickname, gradeLevel: "11" });
  const given: Record<string, number> = {};
  for (const question of QUESTIONS) {
    given[question.trait] = (given[question.trait] ?? 0) + 1;
    const value = given[question.trait]! <= (yesPerType[question.trait] ?? 0) ? 1 : 0;
    setAnswer(question.id, { trait: question.trait, value });
  }
}

const every = (count: number) => ({
  realistic: count,
  investigative: count,
  artistic: count,
  social: count,
  enterprising: count,
  conventional: count,
});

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

  it("swaps the code for the all-Yes paragraph and lists all six types unranked", () => {
    completeAssessment("FERF", every(7));
    render(<ResultsDashboard />);

    expect(screen.getByTestId("uniform-result")).toHaveTextContent(
      UNIFORM_RESULT_MESSAGE.all,
    );
    expect(screen.queryByRole("heading", { name: /You are an/ })).toBeNull();
    expect(screen.queryByText("R-I-A")).toBeNull();
    expect(screen.queryByRole("button", { name: /Try your career look/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeInTheDocument();
    expect(screen.getAllByRole("group", { name: "All six RIASEC types" })[0]).toBeInTheDocument();
    expect(screen.queryByText(/Your top RIASEC type/)).toBeNull();
  });

  it("swaps the code for the all-No paragraph and lists no pathways", () => {
    completeAssessment("FERF", every(0));
    render(<ResultsDashboard />);

    expect(screen.getByTestId("uniform-result")).toHaveTextContent(
      UNIFORM_RESULT_MESSAGE.none,
    );
    expect(screen.queryByRole("heading", { name: /You are an/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Try your career look/ })).toBeNull();
    expect(screen.queryByRole("group", { name: /RIASEC types/ })).toBeNull();
    expect(screen.queryByText("College majors")).toBeNull();
  });

  it("shows a two-letter code when only two types got Yes answers", () => {
    completeAssessment("FERF", {
      realistic: 3,
      investigative: 0,
      artistic: 0,
      social: 2,
      enterprising: 0,
      conventional: 0,
    });
    render(<ResultsDashboard />);

    const heading = screen.getByRole("heading", { level: 2, name: /You are an/ });
    expect(heading).toHaveTextContent("R-S");
    expect(heading).not.toHaveTextContent("R-S-");
    expect(
      screen.getByText("Only Realistic and Social got Yes answers, so your code has two letters."),
    ).toBeInTheDocument();
    const codeCard = heading.closest("section")!;
    expect(within(codeCard).getAllByRole("listitem")).toHaveLength(2);
    expect(
      screen.getAllByRole("group", { name: "Your top RIASEC types" })[0],
    ).toBeInTheDocument();
    expect(screen.queryByText("It's a tie!")).toBeNull();
  });

  it("shows a one-letter code when only one type got Yes answers", () => {
    completeAssessment("FERF", {
      realistic: 0,
      investigative: 0,
      artistic: 4,
      social: 0,
      enterprising: 0,
      conventional: 0,
    });
    render(<ResultsDashboard />);

    expect(
      screen.getByRole("heading", { level: 2, name: /You are an/ }),
    ).toHaveTextContent(/You are an\s*A$/);
    expect(
      screen.getByText("Only Artistic got Yes answers, so your code has one letter."),
    ).toBeInTheDocument();
  });

  it("adds no note to a three-letter code", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);
    expect(screen.queryByText(/so your code has/)).toBeNull();
  });

  it("shows no inconclusive note on an ordinary result", () => {
    completeAssessment("FERF");
    render(<ResultsDashboard />);

    expect(screen.getByText(/does not decide admission eligibility/)).toBeInTheDocument();
    expect(screen.queryByText(/inconclusive/)).toBeNull();
  });

  it("calls six equal scores an undifferentiated profile: no code, a note, and a way to retake", async () => {
    completeAssessment("FERF", every(4));
    render(<ResultsDashboard />);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("heading", { name: /You are an/ })).toBeNull();
    expect(
      screen.getByRole("heading", { level: 2, name: "Your top interests" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("no-code-summary")).toHaveTextContent(
      "All six types were equally endorsed (4), so your interest profile is undifferentiated",
    );
    // No separate note card on screen (the PDF keeps the status note).
    expect(screen.queryByTestId("status-note")).toBeNull();
    expect(screen.queryByRole("button", { name: /Retake/ })).toBeNull();
    expect(document.body).not.toHaveTextContent(/inconclusive|invalid/i);
    await waitFor(() => expect(saveResults).toHaveBeenCalledTimes(1));
    expect(saveResults.mock.calls[0]![0]).not.toHaveProperty("code");
  });

  describe("with types tied for the code", () => {
    // R 7, then S, E and C all on 5: three types compete for two places.
    const COMPETING = { realistic: 7, investigative: 2, artistic: 1, social: 5, enterprising: 5, conventional: 5 };
    // R 7, then I and A on 5, S 3: the top three are settled, with a tie inside.
    const INSIDE = { realistic: 7, investigative: 5, artistic: 5, social: 3, enterprising: 2, conventional: 1 };

    it("shows the leader plus open places under \"You are an\", lists every competitor, and asks for no choice", async () => {
      completeAssessment("FERF", COMPETING);
      render(<ResultsDashboard />);

      expect(screen.queryByRole("dialog")).toBeNull();
      // Never more than three places: Realistic, then two open places.
      expect(
        screen.getByRole("heading", { level: 2, name: /You are an\s+R-\?-\?/ }),
      ).toBeInTheDocument();
      expect(screen.getAllByTestId("open-place")).toHaveLength(2);
      // Every competitor is still listed, so none is dropped.
      expect(
        within(screen.getByTestId("competing-types"))
          .getAllByRole("listitem")
          .map((li) => li.textContent),
      ).toEqual(["Social", "Enterprising", "Conventional"]);
      expect(screen.queryByRole("heading", { name: "Your top interests" })).toBeNull();
      expect(screen.getByTestId("no-code-summary")).toHaveTextContent(
        "Social, Enterprising and Conventional were equally endorsed (5), so they compete for the last 2 places in your top three. No three-letter code is given",
      );
      // Realistic leads; the three tied types are all shown, none ranked.
      expect(screen.getByText("Your top RIASEC type")).toBeInTheDocument();
      expect(screen.getAllByText("Tied for second place")).toHaveLength(3);
      expect(document.body).not.toHaveTextContent(/#2|#3|Your second RIASEC type/);
      expect(screen.queryByTestId("status-note")).toBeNull();
      await waitFor(() => expect(saveResults).toHaveBeenCalledTimes(1));
      expect(saveResults.mock.calls[0]![0]).not.toHaveProperty("code");
    });

    it("shows a tie inside a settled top three as a code, with the tied types marked", () => {
      completeAssessment("FERF", INSIDE);
      render(<ResultsDashboard />);

      expect(
        screen.getByRole("heading", { level: 2, name: /You are an\s+R-I-A/ }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Your top interests" })).toBeNull();
      expect(screen.getByTestId("no-code-summary")).toHaveTextContent(
        "Investigative and Artistic were equally endorsed (5), so they are tied: their order in your code is not a ranking.",
      );
      // The emblems mark the two tied types, and only those.
      const card = screen.getByRole("heading", { level: 2, name: /You are an/ })
        .parentElement!;
      expect(within(card).getAllByText("Tied")).toHaveLength(2);
      expect(screen.queryByTestId("status-note")).toBeNull();
      expect(screen.getAllByText("Tied for second place")).toHaveLength(2);
    });

    it("lists tied scores together in the score bars, highest first", () => {
      completeAssessment("FERF", INSIDE);
      const { container } = render(<ResultsDashboard />);
      const bars = Array.from(container.querySelectorAll("ul[aria-hidden] > li")).map(
        (li) => li.textContent ?? "",
      );
      const names = ["Realistic", "Investigative", "Artistic", "Social", "Enterprising", "Conventional"];
      expect(bars).toHaveLength(6);
      names.forEach((name, i) => expect(bars[i]!.startsWith(name)).toBe(true));
      expect(bars[1]).toContain("Tied");
      expect(bars[2]).toContain("Tied");
      expect(bars[0]).not.toContain("Tied");
    });

    it("asks nothing for all Yes or all No", () => {
      completeAssessment("FERF", every(7));
      render(<ResultsDashboard />);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    describe("optional arranging (FR-4.2)", () => {
      const arrange = () =>
        screen.getByRole("button", { name: "Arrange tied types" });

      it("offers an icon button on any tie, and nothing else", () => {
        for (const yes of [INSIDE, COMPETING]) {
          completeAssessment("FERF", yes);
          const view = render(<ResultsDashboard />);
          expect(arrange()).toBeInTheDocument();
          // Icon only: the accessible name is the label, there is no text.
          expect(arrange()).toHaveTextContent("");
          view.unmount();
        }

        for (const yes of [ORDINARY, every(4), every(7)]) {
          completeAssessment("FERF", yes);
          const view = render(<ResultsDashboard />);
          expect(
            screen.queryByRole("button", { name: "Arrange tied types" }),
          ).toBeNull();
          view.unmount();
        }
      });

      it("changes nothing when the dialog is closed without choosing", () => {
        completeAssessment("FERF", INSIDE);
        render(<ResultsDashboard />);
        fireEvent.click(arrange());
        const dialog = screen.getByRole("dialog");
        fireEvent.click(within(dialog).getByRole("button", { name: /Artistic/ }));
        fireEvent.keyDown(dialog, { key: "Escape" });

        expect(useAssessmentStore.getState().tieOrder).toEqual([]);
        expect(
          screen.getByRole("heading", { level: 2, name: /You are an\s+R-I-A/ }),
        ).toBeInTheDocument();
        expect(screen.queryByTestId("chosen-order-note")).toBeNull();
      });

      it("turns the student's order into the code, keeping the tie on the score bars", async () => {
        completeAssessment("FERF", INSIDE);
        const { container } = render(<ResultsDashboard />);
        fireEvent.click(arrange());
        const dialog = screen.getByRole("dialog");
        expect(dialog).toHaveTextContent("This is optional.");
        fireEvent.click(within(dialog).getByRole("button", { name: /Artistic/ }));
        expect(screen.getByTestId("tie-order-preview")).toHaveTextContent("R-A-I");
        fireEvent.click(screen.getByRole("button", { name: "Use this order" }));

        expect(useAssessmentStore.getState().tieOrder).toEqual(["R", "A", "I"]);
        expect(
          screen.getByRole("heading", { level: 2, name: /You are an\s+R-A-I/ }),
        ).toBeInTheDocument();
        expect(screen.getByTestId("chosen-order-note")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Change order" })).toBeInTheDocument();
        expect(screen.queryAllByText("Tied for second place")).toHaveLength(0);
        const bars = Array.from(container.querySelectorAll("ul[aria-hidden] > li")).map(
          (li) => li.textContent ?? "",
        );
        expect(bars[1]).toContain("Tied");
        // The saved row is derived on the server from the scores: still TIED.
        await waitFor(() => expect(saveResults).toHaveBeenCalledTimes(1));
        expect(saveResults.mock.calls[0]![0]).not.toHaveProperty("tieOrder");
      });

      it("lets a student pick which competing types take the open places", () => {
        // R 7, then S, E and C on 5 compete for two places.
        completeAssessment("FERF", COMPETING);
        render(<ResultsDashboard />);
        expect(
          screen.getByRole("heading", { level: 2, name: /You are an\s+R-\?-\?/ }),
        ).toBeInTheDocument();
        fireEvent.click(arrange());
        const dialog = screen.getByRole("dialog");
        fireEvent.click(within(dialog).getByRole("button", { name: /Enterprising/ }));
        fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Conventional/ }));
        expect(screen.getByTestId("tie-order-preview")).toHaveTextContent("R-E-C");
        fireEvent.click(screen.getByRole("button", { name: "Use this order" }));

        expect(useAssessmentStore.getState().tieOrder).toEqual(["R", "E", "C"]);
        expect(
          screen.getByRole("heading", { level: 2, name: /You are an\s+R-E-C/ }),
        ).toBeInTheDocument();
        expect(screen.queryByTestId("status-note")).toBeNull();
      });

      it("goes back to the tied view with Show as tied", () => {
        completeAssessment("FERF", INSIDE);
        useAssessmentStore.getState().setTieOrder(["R", "A", "I"]);
        render(<ResultsDashboard />);
        fireEvent.click(screen.getByRole("button", { name: "Change order" }));
        fireEvent.click(screen.getByRole("button", { name: "Show as tied" }));

        expect(useAssessmentStore.getState().tieOrder).toEqual([]);
        expect(
          screen.getByRole("heading", { level: 2, name: /You are an\s+R-I-A/ }),
        ).toBeInTheDocument();
        expect(screen.getByTestId("no-code-summary")).toBeInTheDocument();
        expect(arrange()).toBeInTheDocument();
      });
    });
  });
});
