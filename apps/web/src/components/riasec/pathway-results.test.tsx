import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RIASEC_PATHWAYS } from "@/lib/riasec/career-pathways";
import { interestProfile } from "@/lib/riasec/profile";
import { TRAIT_META, TRAIT_ORDER, traitForLetter } from "@/lib/riasec/scoring";
import type { RiasecLetter } from "@/lib/riasec/types";
import {
  useAssessmentStore,
  type RiasecScores,
} from "@/store/useAssessmentStore";

import { PathwayResults } from "./pathway-results";

// The crown badge is a lucide <svg aria-hidden> as well, so the art is
// addressed by its own viewBox rather than by being decorative: the mascot
// keeps the authored 800x600 canvas, the emblem crops it to the badge.
const MASCOT = "svg[viewBox='0 0 800 600']";
const EMBLEM = "svg[viewBox='176 32 448 534']";

const LETTERS = TRAIT_ORDER.map((trait) => TRAIT_META[trait].letter);
const zero = (): RiasecScores => ({
  realistic: 0,
  investigative: 0,
  artistic: 0,
  social: 0,
  enterprising: 0,
  conventional: 0,
});

// A clear result: the given letters score 7, 6, 5 ... in that order, and the
// other types 3, 2, 1 ..., so every type sits on a score of its own.
function clear(top: readonly RiasecLetter[]) {
  const scores = zero();
  top.forEach((letter, i) => (scores[traitForLetter(letter)] = 7 - i));
  LETTERS.filter((letter) => !top.includes(letter)).forEach(
    (letter, i) => (scores[traitForLetter(letter)] = 3 - i),
  );
  return interestProfile(scores, 7);
}
const allYes = () =>
  interestProfile(
    Object.fromEntries(TRAIT_ORDER.map((trait) => [trait, 7])) as RiasecScores,
    7,
  );

describe("PathwayResults", () => {
  it("renders one card per top letter, in code order", () => {
    render(<PathwayResults profile={clear(["R", "I", "A"])} />);
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Realistic", "Investigative", "Artistic"]);
  });

  it("lists every major and related pathway for each letter, in sheet order", () => {
    render(<PathwayResults profile={clear(["R", "I", "A"])} />);
    for (const letter of ["R", "I", "A"] as const) {
      const profile = RIASEC_PATHWAYS[letter];
      const card = screen
        .getByRole("heading", { level: 2, name: profile.name })
        .closest("section");
      expect(card).not.toBeNull();
      const [majorsList, pathwaysList] = within(card!).getAllByRole("list");
      expect(
        within(majorsList!).getAllByRole("listitem").map((li) => li.textContent),
      ).toEqual([...profile.majors]);
      expect(
        within(pathwaysList!)
          .getAllByRole("listitem")
          .map((li) => li.textContent),
      ).toEqual([...profile.relatedPathways]);
      expect(card).toHaveTextContent(profile.description);
    }
  });

  it("shows all six types without any rank when unranked (all-Yes result)", () => {
    const { container } = render(
      <PathwayResults profile={allYes()} />,
    );
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual([
      "Realistic",
      "Investigative",
      "Artistic",
      "Social",
      "Enterprising",
      "Conventional",
    ]);
    expect(container).not.toHaveTextContent(/#\d|RIASEC type$|top RIASEC/);
    expect(screen.queryByRole("button", { name: /other/i })).toBeNull();
  });

  it("rotates through all six when there is no code, one front card at a time", () => {
    render(<PathwayResults profile={allYes()} />);
    const positions = () =>
      [...document.querySelectorAll("[data-position]")].map((slide) =>
        slide.getAttribute("data-position"),
      );
    expect(positions()).toEqual(["front", "left", "back", "back", "back", "right"]);
    for (let step = 1; step < 6; step++) {
      // The left arrow brings the next card to the front.
      fireEvent.click(screen.getAllByRole("button", { name: /^Show / })[0]!);
      expect(positions().indexOf("front")).toBe(step);
      expect(positions().filter((p) => p === "front")).toHaveLength(1);
    }
    expect(
      screen.getByRole("group", { name: "All six RIASEC types" }),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/Tied/);
  });

  it("says what each list of majors and pathways is based on", () => {
    for (const profile of [clear(["R", "I", "A"]), allYes()]) {
      const { unmount } = render(<PathwayResults profile={profile} />);
      expect(screen.getByTestId("pathway-basis")).toHaveTextContent(
        "Each list comes from that one type alone, as given in the RIASEC sheet. No list combines types, and none is ranked.",
      );
      unmount();
    }
  });

  it("omits letters outside the code", () => {
    const { container } = render(
      <PathwayResults profile={clear(["R", "I", "A"])} />,
    );
    for (const letter of ["S", "E", "C"] as const) {
      expect(container).not.toHaveTextContent(RIASEC_PATHWAYS[letter].name);
    }
  });

  // Careers are never ranked against each other, and no fake match score is
  // ever shown. The rank banner below is deliberately outside this rule: it
  // orders the student's own traits, which the page already reports with real
  // numbers, and says nothing about how well a career fits them.
  it("never labels match strength or shows percentages", () => {
    const { container } = render(
      <PathwayResults profile={clear(["S", "E", "C"])} />,
    );
    expect(container.textContent).not.toMatch(
      /match|strongest|weakest|top choice|best fit|%/i,
    );
  });

  it("gives each card the mascot cover and the emblem icon for its own letter", () => {
    const { container } = render(<PathwayResults profile={clear(["R", "I", "A"])} />);
    const cards = Array.from(container.querySelectorAll("section"));

    // Both paint from `currentColor`, so the letter -> trait token mapping is
    // the thing most likely to silently drift.
    const expected = ["var(--trait-r)", "var(--trait-i)", "var(--trait-a)"];
    cards.forEach((card, i) => {
      for (const selector of [MASCOT, EMBLEM]) {
        const art = card.querySelector(selector);
        expect(art).not.toBeNull();
        expect(art!.getAttribute("style")).toContain(expected[i]!);
      }
    });
  });

  it("shows no bare letter chip beside the trait name", () => {
    render(<PathwayResults profile={clear(["R", "I", "A"])} />);
    // The emblem replaced the letter; the heading is the only text label.
    for (const letter of ["R", "I", "A"]) {
      expect(screen.queryByText(letter, { exact: true })).toBeNull();
    }
  });

  it("keeps the art decorative, so the card reads the same aloud", () => {
    const { container } = render(<PathwayResults profile={clear(["R", "I", "A"])} />);
    const art = Array.from(container.querySelectorAll(`${MASCOT}, ${EMBLEM}`));
    expect(art).toHaveLength(6);
    for (const svg of art) {
      expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("never lets two cards share an SVG id", () => {
    const { container } = render(<PathwayResults profile={clear(["S", "E", "C"])} />);
    // Every mascot clips its neck with an id; unscoped, the three would
    // collide and two figures would clip against the wrong shape.
    const ids = Array.from(container.querySelectorAll("[id]"))
      .map((el) => el.id)
      .filter((id) => id.endsWith("neckclip") || id.endsWith("s-l"));
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps every cover the same height, so the cards' text lines up", () => {
    const { container } = render(<PathwayResults profile={clear(["R", "I", "A"])} />);
    const mascots = Array.from(container.querySelectorAll("section")).map(
      (card) => card.querySelector(MASCOT)!,
    );

    // The top trait is marked by its banner and colored edge, never by size.
    for (const mascot of mascots) {
      expect(mascot.parentElement!.className).toContain("h-32 sm:h-36");
    }
    expect(mascots[0]!.getAttribute("class")).toContain("drop-shadow-chip");
  });

  const positions = () =>
    [1, 2, 3].map(
      (n) =>
        screen
          .getByRole("group", { name: `${n} of 3` })
          .getAttribute("data-position"),
    );

  it("starts with the first letter in front, the second left, the third right", () => {
    render(<PathwayResults profile={clear(["R", "I", "A"])} />);

    expect(
      screen.getByRole("group", { name: "Your top three RIASEC types" }),
    ).toHaveAttribute("aria-roledescription", "carousel");
    expect(positions()).toEqual(["front", "left", "right"]);
  });

  it("rotates the side card it names into the front, and keeps going around", () => {
    render(<PathwayResults profile={clear(["R", "I", "A"])} />);

    fireEvent.click(screen.getByRole("button", { name: "Show Investigative" }));
    expect(positions()).toEqual(["right", "front", "left"]);

    fireEvent.click(screen.getByRole("button", { name: "Show Artistic" }));
    expect(positions()).toEqual(["left", "right", "front"]);

    fireEvent.click(screen.getByRole("button", { name: "Show Realistic" }));
    expect(positions()).toEqual(["front", "left", "right"]);
  });

  it("rotates once per horizontal scroll gesture and ignores vertical scrolling", () => {
    render(<PathwayResults profile={clear(["R", "I", "A"])} />);
    const slide = screen.getByRole("group", { name: "1 of 3" });

    fireEvent.wheel(slide, { deltaY: 80 });
    expect(positions()).toEqual(["front", "left", "right"]);

    fireEvent.wheel(slide, { deltaX: 80 });
    fireEvent.wheel(slide, { deltaX: 60 });
    expect(positions()).toEqual(["left", "right", "front"]);
  });

  it("banners each card with its rank, in code order", () => {
    render(<PathwayResults profile={clear(["R", "I", "A"])} />);

    const expected = [
      ["Realistic", "Your top RIASEC type", "#1"],
      ["Investigative", "Your second RIASEC type", "#2"],
      ["Artistic", "Your third RIASEC type", "#3"],
    ] as const;
    for (const [name, text, rank] of expected) {
      const banner = screen.getByText(text);
      expect(banner.closest("section")).toBe(
        screen.getByRole("heading", { level: 2, name }).closest("section"),
      );
      expect(banner.parentElement).toHaveTextContent(rank);
    }
  });

  it("translates the rank banner", () => {
    useAssessmentStore.setState({ language: "fil" });
    try {
      render(<PathwayResults profile={clear(["R", "I", "A"])} />);
      expect(screen.getByText("Pangunahin mong uri ng RIASEC")).toBeInTheDocument();
      expect(screen.queryByText("Your top RIASEC type")).toBeNull();
    } finally {
      useAssessmentStore.setState({ language: "en" });
    }
  });

  it("edges only the top card, in that letter's own color, without resizing it", () => {
    const { container } = render(
      <PathwayResults profile={clear(["S", "E", "C"])} />,
    );
    const frames = Array.from(container.querySelectorAll("section")).map(
      (card) => card.parentElement!.className,
    );

    expect(frames[0]).toContain("border-trait-s");
    expect(frames[0]).toContain("ring-trait-s");
    // A wider border would shrink the top card's content box.
    expect(frames[0]).not.toContain("border-2");
    for (const frame of frames.slice(1)) {
      expect(frame).not.toMatch(/(border|ring)-trait-/);
    }
  });

  describe("other types popup", () => {
    const renderWithOthers = () =>
      render(<PathwayResults profile={clear(["R", "I", "A"])} />);

    it("keeps the other types out of the page until the button is pressed", () => {
      renderWithOthers();
      for (const letter of ["S", "E", "C"] as const) {
        expect(screen.queryByText(RIASEC_PATHWAYS[letter].name)).toBeNull();
      }
      expect(
        screen.getByRole("button", { name: "See the other types" }),
      ).toBeInTheDocument();
    });

    it("shows each other type as a full card, with no rank or tie banner", async () => {
      renderWithOthers();
      fireEvent.click(screen.getByRole("button", { name: "See the other types" }));
      const dialog = await screen.findByRole("dialog", {
        name: "The other RIASEC types",
      });

      const cards = within(dialog).getAllByRole("region");
      expect(cards.map((card) => within(card).getByRole("heading", { level: 2 }).textContent))
        .toEqual(["Social", "Enterprising", "Conventional"]);
      for (const [index, letter] of (["S", "E", "C"] as const).entries()) {
        const profile = RIASEC_PATHWAYS[letter];
        const card = cards[index]!;
        const [majorsList, pathwaysList] = within(card).getAllByRole("list");
        expect(
          within(majorsList!).getAllByRole("listitem").map((li) => li.textContent),
        ).toEqual([...profile.majors]);
        expect(
          within(pathwaysList!).getAllByRole("listitem").map((li) => li.textContent),
        ).toEqual([...profile.relatedPathways]);
      }
      expect(dialog.textContent).not.toMatch(/#\d|RIASEC type\b(?!s)|tied/i);
      expect(dialog.textContent).not.toMatch(/%|best match|strong match/i);
      // Below lg, chips jump to each card.
      expect(
        within(dialog).getByRole("button", { name: "Enterprising" }),
      ).toBeInTheDocument();
      // Not a carousel: no slide controls inside.
      expect(within(dialog).queryByRole("button", { name: /^Show / })).toBeNull();
    });

    it("closes with Escape", async () => {
      renderWithOthers();
      fireEvent.click(screen.getByRole("button", { name: "See the other types" }));
      const dialog = await screen.findByRole("dialog");
      fireEvent.keyDown(dialog, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });
  });
});

describe("PathwayResults for results with ties", () => {
  const profileOf = (
    r: number,
    i: number,
    a: number,
    s: number,
    e: number,
    c: number,
  ) =>
    interestProfile(
      {
        realistic: r,
        investigative: i,
        artistic: a,
        social: s,
        enterprising: e,
        conventional: c,
      },
      7,
    );

  it("puts all six in the carousel for a tie, each code type with its place in words", () => {
    render(<PathwayResults profile={profileOf(7, 5, 5, 3, 2, 1)} />);
    expect(
      screen.getAllByRole("heading", { level: 2, hidden: true }).map((h) => h.textContent),
    ).toEqual(["Realistic", "Investigative", "Artistic", "Social", "Enterprising", "Conventional"]);
    expect(document.querySelectorAll("[data-position]")).toHaveLength(6);
    // T03: R keeps its lead; I and A share second place.
    expect(screen.getAllByText("Highest score")).toHaveLength(1);
    expect(screen.getAllByText("Tied for second place")).toHaveLength(2);
    expect(document.body).not.toHaveTextContent(/#\d|RIASEC type\b(?!s)|top/i);
    expect(screen.queryByRole("button", { name: "See the other types" })).toBeNull();
  });

  it("shows every type competing for the last places, without discarding any", () => {
    render(<PathwayResults profile={profileOf(7, 6, 5, 5, 2, 1)} />);
    expect(document.querySelectorAll("[data-position]")).toHaveLength(6);
    expect(screen.getAllByText("Highest score")).toHaveLength(1);
    expect(screen.getAllByText("Second place")).toHaveLength(1);
    expect(screen.getAllByText("Tied for third place")).toHaveLength(2);
    expect(document.body).not.toHaveTextContent(/#\d|top/i);
  });

  it("shows all six types with no banner when every score is equal", () => {
    render(<PathwayResults profile={profileOf(4, 4, 4, 4, 4, 4)} />);
    expect(document.querySelectorAll("[data-position]")).toHaveLength(6);
    expect(document.body).not.toHaveTextContent(/Tied|RIASEC type$|#\d/);
    expect(
      screen.getByRole("group", { name: "All six RIASEC types" }),
    ).toBeInTheDocument();
  });

  it("moves types with no Yes answers out of a tie's carousel into the other types", async () => {
    // Expert case: R, I and A at 1 tie for the highest score; S, E, C at 0.
    render(<PathwayResults profile={profileOf(1, 1, 1, 0, 0, 0)} />);
    const carousel = screen.getByRole("group", {
      name: "Your RIASEC types with Yes answers",
    });
    expect(
      within(carousel)
        .getAllByRole("heading", { level: 2, hidden: true })
        .map((h) => h.textContent),
    ).toEqual(["Realistic", "Investigative", "Artistic"]);
    expect(within(carousel).getAllByText("Tied for highest score")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "See the other types" }));
    const dialog = await screen.findByRole("dialog", {
      name: "The other RIASEC types",
    });
    const cards = within(dialog).getAllByRole("region");
    expect(
      cards.map((card) => within(card).getByRole("heading", { level: 2 }).textContent),
    ).toEqual(["Social", "Enterprising", "Conventional"]);
    // A 0 score is never called a tie.
    expect(within(dialog).queryByText("Tied")).toBeNull();
  });

  it("keeps ties among the other types, marked Tied with no place", async () => {
    render(<PathwayResults profile={profileOf(7, 6, 5, 2, 2, 0)} />);
    fireEvent.click(screen.getByRole("button", { name: "See the other types" }));
    const dialog = await screen.findByRole("dialog", {
      name: "The other RIASEC types",
    });
    const cards = within(dialog).getAllByRole("region");
    expect(
      cards.map((card) => within(card).getByRole("heading", { level: 2 }).textContent),
    ).toEqual(["Social", "Enterprising", "Conventional"]);
    expect(within(dialog).getAllByText("Tied")).toHaveLength(2);
    expect(dialog.textContent).not.toMatch(/#\d/);
  });
});
