// Copyright (c) 2026 EdTech. All rights reserved.

// Verification of the career and educational recommendation procedure
// (docs/VERIFICATION.md, Appendix B). Each test case drives the real journey:
// profile form, all 42 statements answered by tapping Yes or No, the finish
// pop-up, then the results page. Expected values come from the PRD (FR-4,
// FR-5), written out here by hand, not computed by the app's own code, so a
// scoring bug cannot hide behind its own output. The majors and pathways are
// compared against the transcribed sheet data, item by item, in sheet order.
//
// The save call (/api/results) is intercepted and never reaches Supabase:
// running this suite writes nothing to the real database.
//
// Screenshots land in docs/evidence/screenshots/ for the manual.

import path from "node:path";

import { expect, test, type Page, type Locator } from "@playwright/test";

import { RIASEC_PATHWAYS } from "../../src/lib/riasec/career-pathways";
import { QUESTIONS } from "../../src/lib/riasec/questions";
import type { RiasecLetter } from "../../src/lib/riasec/types";

const NICKNAME = "EVAL";

// Base UI radio cards (profile pickers, Yes / No answers).
const RADIO_CARD = '[data-slot="radio-card"]';

// INPUT_GUARD_MS (350) plus a margin.
const INPUT_GUARD_WAIT_MS = 450;

const LETTER_OF_TRAIT: Record<string, RiasecLetter> = {
  realistic: "R",
  investigative: "I",
  artistic: "A",
  social: "S",
  enterprising: "E",
  conventional: "C",
};

type Scores = Record<RiasecLetter, number>;

interface TestCase {
  id: string;
  title: string;
  scores: Scores;
  /** "You are an R-I-A" heading, for an ordered code only. */
  heading?: string;
  /** Short-code note under the heading (FR-4.1). */
  shortNote?: string;
  /** Result kind label beside "Your Holland Code" (FR-4.6). */
  statusLabel?: string;
  /** Text that must appear in the statement under the code. */
  statement?: string;
  statementTestId?: "code-interpretation" | "tied-result" | "uniform-result";
  /** Carousel label, or null when no type cards are listed (all No). */
  carousel: string | null;
  /** Type cards in carousel order. */
  cards: RiasecLetter[];
  /** Place banner per card, when the card carries one. */
  banners?: Partial<Record<RiasecLetter, string>>;
  /** PDF password (nickname + code letters, or TIED / ALL / NONE). */
  password: string;
  /** Types behind "See the other types", in order (none: no button). */
  otherTypes?: RiasecLetter[];
}

const CASES: TestCase[] = [
  {
    id: "TC01",
    title: "clear three-letter code",
    scores: { R: 7, I: 6, A: 5, S: 3, E: 2, C: 1 },
    heading: "You are an R-I-A",
    statement:
      "Realistic has your highest score (7). Investigative is in second place (6). Artistic is in third place (5).",
    statementTestId: "code-interpretation",
    carousel: "Your top three RIASEC types",
    cards: ["R", "I", "A"],
    banners: { R: "#1", I: "#2", A: "#3" },
    password: `${NICKNAME}RIA`,
    otherTypes: ["S", "E", "C"],
  },
  {
    id: "TC02",
    title: "two-letter code (only two types endorsed)",
    scores: { R: 5, I: 0, A: 0, S: 3, E: 0, C: 0 },
    heading: "You are an R-S",
    shortNote:
      "Only Realistic and Social got Yes answers, so your code has two letters.",
    statement:
      "Realistic has your highest score (5). Social is in second place (3).",
    statementTestId: "code-interpretation",
    carousel: "Your top RIASEC types",
    cards: ["R", "S"],
    password: `${NICKNAME}RS`,
  },
  {
    id: "TC03",
    title: "one-letter code (only one type endorsed)",
    scores: { R: 0, I: 0, A: 4, S: 0, E: 0, C: 0 },
    heading: "You are an A",
    shortNote: "Only Artistic got Yes answers, so your code has one letter.",
    statement: "Artistic has your highest score (4).",
    statementTestId: "code-interpretation",
    carousel: "Your top RIASEC types",
    cards: ["A"],
    password: `${NICKNAME}A`,
  },
  {
    id: "TC04",
    title: "tie for second place, code by place R-I/A",
    scores: { R: 7, I: 5, A: 5, S: 3, E: 2, C: 1 },
    statusLabel: "Tied result",
    statement:
      "Realistic has your highest score (7). Investigative and Artistic are equally endorsed for second place (5). Tied types share one place: their order is not a ranking.",
    statementTestId: "tied-result",
    carousel: "All six RIASEC types",
    cards: ["R", "I", "A", "S", "E", "C"],
    banners: {
      R: "Highest score",
      I: "Tied for second place",
      A: "Tied for second place",
    },
    password: `${NICKNAME}TIED`,
  },
  {
    id: "TC05",
    title: "tie across third place (unresolved), code by place R-I-A/S",
    scores: { R: 7, I: 6, A: 5, S: 5, E: 2, C: 1 },
    statusLabel: "Tied result",
    statement:
      "Realistic has your highest score (7). Investigative is in second place (6). Artistic and Social are equally endorsed for third place (5).",
    statementTestId: "tied-result",
    carousel: "All six RIASEC types",
    cards: ["R", "I", "A", "S", "E", "C"],
    banners: {
      R: "Highest score",
      I: "Second place",
      A: "Tied for third place",
      S: "Tied for third place",
    },
    password: `${NICKNAME}TIED`,
  },
  {
    id: "TC06",
    title: "undifferentiated (all six equal at 4)",
    scores: { R: 4, I: 4, A: 4, S: 4, E: 4, C: 4 },
    statusLabel: "Undifferentiated result",
    statement:
      "Your assessment results show an undifferentiated profile: all six types received the same score (4), so no type stands apart from the others and no Holland Code is given.",
    // Same place as the tie statement; "uniform-result" is all Yes / all No.
    statementTestId: "tied-result",
    carousel: "All six RIASEC types",
    cards: ["R", "I", "A", "S", "E", "C"],
    password: `${NICKNAME}TIED`,
  },
  {
    id: "TC07",
    title: "all 42 answered Yes",
    scores: { R: 7, I: 7, A: 7, S: 7, E: 7, C: 7 },
    statusLabel: "Inconclusive result",
    statement:
      "Your assessment results indicate broad interest endorsement across all six RIASEC dimensions. Since all dimensions received equal maximum scores, no distinct dominant interest can be identified. You are encouraged to explore careers and academic programs across all six interest dimensions.",
    statementTestId: "uniform-result",
    carousel: "All six RIASEC types",
    cards: ["R", "I", "A", "S", "E", "C"],
    password: `${NICKNAME}ALL`,
  },
  {
    id: "TC08",
    title: "all 42 answered No",
    scores: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
    statusLabel: "Inconclusive result",
    statement:
      "Your assessment results indicate that none of the listed activities were endorsed. Consequently, no dominant interest dimension can be identified. You are encouraged to explore other interest activities or seek guidance from a career counselor. You may also retake the assessment if you think your answers did not reflect your interests.",
    statementTestId: "uniform-result",
    carousel: null,
    cards: [],
    password: `${NICKNAME}NONE`,
  },
  {
    id: "TC09",
    title: "three types tied at 1, three at 0 (zero scores in other types)",
    scores: { R: 1, I: 1, A: 1, S: 0, E: 0, C: 0 },
    statusLabel: "Tied result",
    statement:
      "Realistic, Investigative and Artistic are equally endorsed for your highest score (1). Tied types share one place: their order is not a ranking.",
    statementTestId: "tied-result",
    carousel: "Your RIASEC types with Yes answers",
    cards: ["R", "I", "A"],
    banners: {
      R: "Tied for highest score",
      I: "Tied for highest score",
      A: "Tied for highest score",
    },
    password: `${NICKNAME}TIED`,
    otherTypes: ["S", "E", "C"],
  },
];

// Words that would rank or score a career or program (FR-5.3).
const RANKING_WORDS =
  /\bmatch(es|ed)?\b|%|\bbest\b|\bstrongest\b|\bweakest\b|\btop choice\b|\brecommended for you\b/i;

// Hidden in every capture: the Next.js dev-tools badge (dev server only).
const DEV_ONLY = "nextjs-portal { display: none !important; }";
// Section captures also hide the sticky site header, which would otherwise
// sit on top of whatever was scrolled under it.
const SECTION_ONLY = `${DEV_ONLY} header { visibility: hidden !important; }`;

// True once the element and every ancestor are fully opaque: its scroll-in
// fade (BlurFade) has finished.
async function fadedIn(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      if (getComputedStyle(n).opacity !== "1") return false;
    }
    return true;
  });
}

function screenshotPath(name: string): string {
  // testDir is apps/web/tests/e2e; the evidence folder sits in the repo's docs.
  return path.resolve(
    test.info().config.rootDir,
    "../../../../docs/evidence/screenshots",
    name,
  );
}

async function fillProfile(page: Page) {
  await page.goto("/assessment/profile");
  // "How your code is scored" opens first and must be acknowledged.
  const notice = page.getByRole("dialog");
  await expect(notice).toBeVisible();
  await notice.getByRole("button").click();
  await expect(notice).toBeHidden();
  await page.getByLabel("What should we call you?").fill(NICKNAME);
  await page.getByLabel("How old are you?").fill("17");
  await page.locator(RADIO_CARD).filter({ hasText: "Grade 11" }).click();
  await page.locator(RADIO_CARD).filter({ hasText: "Academic" }).click();
  await page
    .getByLabel("What is your strand?")
    .selectOption("Science, Technology, Engineering, and Mathematics Cluster");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Take Assessment" }).click();
  await expect(page).toHaveURL(/\/assessment$/);
  // A tap before hydration focuses the card but records nothing.
  await page.waitForLoadState("networkidle");
}

// Yes on the first `score` statements of each type, No on the rest, in the
// printed order, one tap per screen.
async function answerAll(page: Page, scores: Scores) {
  const given: Scores = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const [index, question] of QUESTIONS.entries()) {
    const letter = LETTER_OF_TRAIT[question.trait]!;
    // The outgoing statement fades out while the next fades in: wait until
    // only the current one is on screen.
    await expect(page.locator(`#statement-${question.id}`)).toHaveText(
      question.text,
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    // Taps in the first INPUT_GUARD_MS (350 ms, assessment-runner.tsx) after
    // a statement appears are ignored on purpose; wait it out like a reader.
    await page.waitForTimeout(INPUT_GUARD_WAIT_MS);
    const yes = given[letter] < scores[letter];
    if (yes) given[letter] += 1;
    await page.locator(RADIO_CARD).filter({ hasText: yes ? /^Yes/ : /^No/ }).click();
    if (index === QUESTIONS.length - 1) break;
  }
  expect(given).toEqual(scores);
  await expect(page.getByRole("heading", { name: "All done!" })).toBeVisible();
  await page.getByRole("button", { name: "See my results" }).click();
  await expect(page).toHaveURL(/\/results$/);
}

async function listItems(card: Locator, heading: string): Promise<string[]> {
  return card
    .getByRole("heading", { name: heading, exact: true })
    .locator("xpath=following-sibling::ul[1]/li")
    .allTextContents();
}

test.use({ viewport: { width: 360, height: 800 }, colorScheme: "light" });
// 42 taps per case, plus a cold dev-server compile on the first one.
test.setTimeout(180_000);

for (const tc of CASES) {
  test(`${tc.id} ${tc.title}`, async ({ page }) => {
    // Stable screenshots; reduced motion hides no content (DESIGN.md).
    await page.emulateMedia({ reducedMotion: "reduce" });

    // Intercept the anonymous save so no row reaches the real database, and
    // keep what the page sent: it must carry scores, never the nickname.
    const saved: unknown[] = [];
    await page.route("**/api/results", async (route) => {
      saved.push(route.request().postDataJSON());
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "not_configured" }),
      });
    });

    await fillProfile(page);
    await answerAll(page, tc.scores);

    const main = page.locator("main");

    // Holland Code card.
    if (tc.heading) {
      await expect(
        page.getByRole("heading", { level: 2, name: tc.heading }),
      ).toBeVisible();
    }
    if (tc.shortNote) await expect(main).toContainText(tc.shortNote);
    if (tc.statusLabel) {
      await expect(page.getByTestId("result-status")).toHaveText(
        tc.statusLabel,
      );
    } else {
      await expect(page.getByTestId("result-status")).toHaveCount(0);
    }
    if (tc.statement && tc.statementTestId) {
      await expect(page.getByTestId(tc.statementTestId)).toContainText(
        tc.statement,
      );
    }

    // The code card fades in; capture it once fully shown.
    await expect.poll(() => fadedIn(page.locator("#code-heading"))).toBe(true);
    await page.screenshot({
      path: screenshotPath(`${tc.id}-code.png`),
      style: DEV_ONLY,
    });

    // Majors and related pathways: every card, in order, every item in sheet
    // order, with nothing that ranks them.
    if (tc.carousel === null) {
      await expect(page.getByTestId("pathway-basis")).toHaveCount(0);
      await expect(
        page.locator('[aria-roledescription="carousel"]'),
      ).toHaveCount(0);
    } else {
      await expect(page.getByTestId("pathway-basis")).toHaveText(
        "Each list comes from that one type alone, as given in the RIASEC sheet. No list combines types, and none is ranked.",
      );
      const carousel = page.getByRole("group", { name: tc.carousel });
      const slides = carousel.locator('[aria-roledescription="slide"]');
      await expect(slides).toHaveCount(tc.cards.length);
      for (const [i, letter] of tc.cards.entries()) {
        const slide = slides.nth(i);
        const sheet = RIASEC_PATHWAYS[letter];
        await expect(slide.locator(`#pathway-${letter}-heading`)).toHaveText(
          sheet.name,
        );
        expect(await listItems(slide, "College majors")).toEqual([
          ...sheet.majors,
        ]);
        expect(await listItems(slide, "Related pathways")).toEqual([
          ...sheet.relatedPathways,
        ]);
        const banner = tc.banners?.[letter];
        if (banner) await expect(slide).toContainText(banner);
      }
      const cardsText = await carousel.innerText();
      expect(cardsText).not.toMatch(RANKING_WORDS);
      // No university or institution is named or linked (FR-6.2).
      expect(cardsText).not.toMatch(/universit/i);
      await expect(carousel.locator("a")).toHaveCount(0);

      // The basis note and the cards, as one section.
      const section = page.getByTestId("pathway-basis").locator("..");
      await section.scrollIntoViewIfNeeded();
      await expect.poll(() => fadedIn(section)).toBe(true);
      await section.screenshot({
        path: screenshotPath(`${tc.id}-recommendations.png`),
        style: SECTION_ONLY,
      });

      // Types outside the carousel: behind "See the other types", with no
      // rank, and a 0 score never called a tie.
      const otherButton = page.getByRole("button", {
        name: "See the other types",
      });
      if (tc.otherTypes) {
        await otherButton.click();
        const dialog = page.getByRole("dialog", {
          name: "The other RIASEC types",
        });
        const headings = dialog
          .getByRole("region")
          .getByRole("heading", { level: 2 });
        await expect(headings).toHaveText(
          tc.otherTypes.map((letter) => RIASEC_PATHWAYS[letter].name),
        );
        expect(await dialog.innerText()).not.toMatch(/#\d/);
        await expect.poll(() => fadedIn(headings.first())).toBe(true);
        await page.screenshot({
          path: screenshotPath(`${tc.id}-other-types.png`),
          style: DEV_ONLY,
        });
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
      } else {
        await expect(otherButton).toHaveCount(0);
      }
    }

    // PDF password names the code, or TIED / ALL / NONE (FR-7.3).
    await page.getByRole("button", { name: "Download PDF" }).first().click();
    await expect(page.getByTestId("pdf-password")).toHaveText(tc.password);
    await expect.poll(() => fadedIn(page.getByTestId("pdf-password"))).toBe(true);
    await page.screenshot({
      path: screenshotPath(`${tc.id}-password.png`),
      style: DEV_ONLY,
    });

    // The one server write: scores and profile fields, never the nickname.
    expect(saved).toHaveLength(1);
    const body = saved[0] as Record<string, unknown>;
    expect(JSON.stringify(body)).not.toContain(NICKNAME);
    expect(body).not.toHaveProperty("nickname");
    expect(body.scores).toEqual({
      realistic: tc.scores.R,
      investigative: tc.scores.I,
      artistic: tc.scores.A,
      social: tc.scores.S,
      enterprising: tc.scores.E,
      conventional: tc.scores.C,
    });

    // Every type card at once: the print layout stacks the carousel in full,
    // so one capture shows each card's majors and pathways.
    if (tc.carousel !== null) {
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("pdf-password")).toHaveCount(0);
      await page.emulateMedia({ media: "print", reducedMotion: "reduce" });
      await page.getByTestId("pathway-basis").locator("..").screenshot({
        path: screenshotPath(`${tc.id}-all-cards.png`),
        style: SECTION_ONLY,
      });
    }
  });
}
