// Copyright (c) 2026 EdTech. All rights reserved.

import type {
  CanvasRect,
  Content,
  TDocumentDefinitions,
} from "pdfmake/interfaces";

import { pathwaysForCode } from "@/lib/riasec/career-pathways";
import {
  codeTiers,
  formatTieredCode,
  interestProfile,
} from "@/lib/riasec/profile";
import {
  clearResultMessage,
  PATHWAY_BASIS_NOTE,
  resultStatusLabel,
  statusNote,
  tiedResultMessage,
} from "@/lib/riasec/profile-copy";
import { shortCodeNote } from "@/lib/riasec/short-code";
import {
  formatHollandCode,
  TRAIT_META,
  traitForLetter,
  UNIFORM_RESULT_MESSAGE,
} from "@/lib/riasec/scoring";
import type { RiasecLetter } from "@/lib/riasec/types";
import type { RiasecScores } from "@/store/useAssessmentStore";

import { ALIGNED_WORDMARK_PNG } from "./logo";

// The results PDF as a pdfmake document: the same facts as the results
// page (Holland Code, six trait scores, majors and pathways per letter),
// laid out as real text so it is searchable and small. Encrypted with
// AES-256 (PDF 1.7 ext 3) under the student's password; see password.ts.

export interface ResultsPdfInput {
  nickname: string;
  gradeLevel: string | null;
  strand: string | null;
  age: string;
  scores: RiasecScores;
  maxScore: number;
  takenOn: Date;
  password: string;
  // Guards the permissions below. Nobody needs to know it: pass a random
  // one per file. Without it PDFKit forbids printing and copying even for
  // the student.
  ownerPassword: string;
}

const NAVY = "#1b2a4a";
const MUTED = "#5c6475";
const TRACK = "#e8ebf0";
const WHITE = "#ffffff";

// Saturated twins of the pastel --trait-* tokens in globals.css: same hue per
// letter as the screen, taken up to full strength so the print still reads as
// AlignEd but carries on paper, where the on-screen pastels wash out.
//
// R, A and S are rose, beige and light blue on screen, which would wash out on
// white paper, so their print twins are the deep rose, tan and steel blue of
// the same hues (4.29 / 4.13 / 4.68:1 on white, as text and as bars).
const TRAIT_COLOR: Record<RiasecLetter, string> = {
  R: "#d94452",
  I: "#7c3aed",
  A: "#9a7740",
  S: "#3b79a8",
  E: "#ea580c",
  C: "#0d9488",
};

const BAR_WIDTH = 132;

function longDate(date: Date): string {
  return date.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// Small letterspaced caps that open each section, in place of heavier
// headings: the colour does the work, so the type can stay quiet.
function eyebrow(text: string): Content {
  return { text: text.toUpperCase(), style: "eyebrow" };
}

// One letter of the Holland Code as a filled tile.
function codeTile(letter: RiasecLetter): Content {
  return {
    fillColor: TRAIT_COLOR[letter],
    margin: [0, 12, 0, 12],
    stack: [
      {
        text: letter,
        fontSize: 34,
        bold: true,
        color: WHITE,
        alignment: "center",
        characterSpacing: 1,
        lineHeight: 1,
      },
      {
        text: TRAIT_META[traitForLetter(letter)].label,
        fontSize: 9.5,
        color: WHITE,
        alignment: "center",
        margin: [0, 4, 0, 0],
      },
    ],
  };
}

// Score as a rounded track with the trait's colour filled across it.
function scoreBar(letter: RiasecLetter, score: number, max: number): Content {
  const filled = max > 0 ? Math.max(0, Math.min(1, score / max)) : 0;
  const bars: CanvasRect[] = [
    { type: "rect", x: 0, y: 0, w: BAR_WIDTH, h: 7, r: 3.5, color: TRACK },
  ];
  // A hairline sliver reads as a smudge rather than a score, so a zero is
  // left as bare track.
  if (filled > 0) {
    bars.push({
      type: "rect",
      x: 0,
      y: 0,
      w: Math.max(7, BAR_WIDTH * filled),
      h: 7,
      r: 3.5,
      color: TRAIT_COLOR[letter],
    });
  }
  return { canvas: bars, margin: [0, 3, 0, 0] };
}

export function buildResultsPdf(input: ResultsPdfInput): TDocumentDefinitions {
  const { nickname, gradeLevel, strand, age, scores, maxScore } = input;
  // Derived from the scores alone, exactly as on the results page (PRD FR-4):
  // an ordered code only when the top three can be told apart; ties shown as
  // ties; all Yes / all No with the fixed paragraph and no code (FR-4.4);
  // a tie in the top places with its code by place (R-I/A) and a line per
  // place (FR-4.2); undifferentiated with the tie statement and no code.
  const profile = interestProfile(scores, maxScore);
  const code = profile.code ?? [];
  // The letters set in bold and given pathway blocks.
  const shown: readonly RiasecLetter[] = profile.shown;

  const who = [
    nickname || "Student",
    age ? `${age} years old` : null,
    gradeLevel ? `Grade ${gradeLevel}` : null,
    strand || null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Highest score first; types on the same score sit together and say so.
  const traitRows: Content[][] = profile.tiers
    .flatMap((tier) => tier.letters.map((letter) => ({ letter, tier })))
    .map(({ letter, tier }) => {
    const trait = traitForLetter(letter);
    const { label } = TRAIT_META[trait];
    const inCode = shown.includes(letter);
    return [
      { text: letter, bold: true, color: TRAIT_COLOR[letter], fontSize: 12 },
      {
        text: tier.tied ? `${label} (tied)` : label,
        bold: inCode,
        margin: [0, 1, 0, 0],
      },
      scoreBar(letter, scores[trait], maxScore),
      {
        text: `${scores[trait]} / ${maxScore}`,
        alignment: "right",
        bold: inCode,
        color: inCode ? NAVY : MUTED,
        margin: [0, 1, 0, 0],
      },
    ];
  });

  // Each letter of the code gets its own block, hung off a colour bar in that
  // trait's colour so the three sections stay told apart at a glance.
  const pathways: Content[] = pathwaysForCode(shown).map((profile) => ({
    table: {
      widths: [3, "*"],
      body: [
        [
          { text: "", fillColor: TRAIT_COLOR[profile.letter] },
          {
            margin: [10, 0, 0, 0],
            stack: [
              {
                text: `${profile.letter}: ${profile.name} (${TRAIT_META[traitForLetter(profile.letter)].label})`,
                fontSize: 12,
                bold: true,
                color: TRAIT_COLOR[profile.letter],
                margin: [0, 0, 0, 3],
              },
              { text: profile.description, color: MUTED, margin: [0, 0, 0, 7] },
              {
                columns: [
                  {
                    width: "*",
                    stack: [
                      { text: "College majors", style: "listLabel" },
                      { ul: [...profile.majors], markerColor: TRAIT_COLOR[profile.letter] },
                    ],
                  },
                  {
                    width: "*",
                    stack: [
                      { text: "Related pathways", style: "listLabel" },
                      {
                        ul: [...profile.relatedPathways],
                        markerColor: TRAIT_COLOR[profile.letter],
                      },
                    ],
                  },
                ],
                columnGap: 16,
              },
            ],
          },
        ],
      ],
    },
    layout: "noBorders",
    margin: [0, 0, 0, 14],
    // Keeps a letter's heading, colour bar and lists on one page instead of
    // splitting the bar and orphaning the heading at a page end.
    unbreakable: true,
  }));

  // What each list below is based on (guideline 18).
  const basisNote: Content = {
    text: PATHWAY_BASIS_NOTE,
    color: MUTED,
    margin: [0, 0, 0, 10],
  };

  // One row of up to three code tiles.
  const tileRows = (letters: readonly RiasecLetter[]): Content[][] => [
    [0, 1, 2].flatMap((i): Content[] => [
      ...(i > 0 ? [{ text: "" }] : []),
      letters[i] ? codeTile(letters[i]!) : { text: "" },
    ]),
  ];

  const uniform =
    profile.status === "all" || profile.status === "none"
      ? profile.status
      : null;
  const tieCode = profile.status === "tied" || profile.status === "unresolved";
  // Every result without a code has a fixed statement in its place.
  const statement = uniform
    ? UNIFORM_RESULT_MESSAGE[uniform]
    : tiedResultMessage(profile);
  const codeSection: Content[] = tieCode
    ? [
        {
          text: formatTieredCode(codeTiers(profile) ?? []),
          fontSize: 30,
          bold: true,
          characterSpacing: 1,
          margin: [0, 0, 0, 6],
        },
        {
          text: statement ?? "",
          fontSize: 12.5,
          lineHeight: 1.35,
        },
      ]
    : statement !== null
      ? [
          {
            text: statement,
            fontSize: 12.5,
            bold: true,
            lineHeight: 1.35,
          },
        ]
      : [
          {
            table: {
              widths: ["*", 10, "*", 10, "*"],
              // A one- or two-letter code keeps the tile size: the unused
              // columns stay empty.
              body: tileRows(code),
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingTop: () => 0,
              paddingBottom: () => 0,
            },
          },
          {
            text:
              code.length === 3
                ? `Your Holland Code is ${formatHollandCode(code)}: the three types with your highest scores.`
                : `Your Holland Code is ${formatHollandCode(code)}. ${shortCodeNote(code)}`,
            color: MUTED,
            margin: [0, 8, 0, 0],
          },
          // Each code place with its score (expert review 2026-12-15, T01).
          {
            text: clearResultMessage(profile) ?? "",
            fontSize: 12.5,
            lineHeight: 1.35,
            margin: [0, 6, 0, 0],
          },
        ];

  return {
    info: {
      title: `AlignEd results for ${nickname || "student"}`,
      author: "AlignEd",
      subject: "RIASEC Holland Code results",
    },
    userPassword: input.password,
    ownerPassword: input.ownerPassword,
    // The student may print and copy their own results; editing stays off.
    permissions: {
      printing: "highResolution",
      copying: true,
      contentAccessibility: true,
      modifying: false,
      annotating: false,
      fillingForms: false,
      documentAssembly: false,
    },
    version: "1.7ext3",
    pageSize: "A4",
    // Top margin clears the wordmark the header parks in the corner.
    pageMargins: [48, 76, 48, 56],
    defaultStyle: { font: "Roboto", fontSize: 10.5, color: NAVY, lineHeight: 1.25 },
    styles: {
      h1: { fontSize: 23, bold: true, margin: [0, 0, 0, 4] },
      eyebrow: {
        fontSize: 8.5,
        bold: true,
        color: MUTED,
        characterSpacing: 1.2,
        margin: [0, 18, 0, 7],
      },
      listLabel: { fontSize: 9, bold: true, color: MUTED, margin: [0, 0, 0, 3] },
    },
    header: () => ({
      image: ALIGNED_WORDMARK_PNG,
      width: 92,
      alignment: "right",
      margin: [0, 26, 48, 0],
    }),
    footer: (page, pages) => ({
      columns: [
        { text: `AlignEd · taken ${longDate(input.takenOn)}`, color: MUTED },
        { text: `Page ${page} of ${pages}`, alignment: "right", color: MUTED },
      ],
      fontSize: 8,
      margin: [48, 20, 48, 0],
    }),
    content: [
      { text: "Your AlignEd results", style: "h1" },
      { text: who, color: MUTED },
      { text: `Assessment taken ${longDate(input.takenOn)}`, color: MUTED },

      eyebrow("Your Holland Code"),
      // The kind of result, so tied, undifferentiated and inconclusive
      // results are told apart (PRD FR-4.6).
      ...(resultStatusLabel(profile)
        ? [{ text: resultStatusLabel(profile)!, bold: true, color: MUTED, margin: [0, 0, 0, 6] as [number, number, number, number] }]
        : []),
      ...codeSection,

      eyebrow("Your six RIASEC types"),
      {
        table: { widths: [14, "*", BAR_WIDTH, 44], body: traitRows },
        layout: {
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingTop: () => 5,
          paddingBottom: () => 5,
          paddingLeft: () => 0,
          paddingRight: (i: number) => (i === 1 || i === 2 ? 10 : 0),
        },
      },

      ...(pathways.length > 0
        ? [
            eyebrow(
              profile.status === "all" || profile.status === "undifferentiated"
                ? "Majors and pathways for all six types"
                : profile.status === "clear" || tieCode
                  ? "Majors and pathways for your code"
                  : "Majors and pathways for the types shown",
            ),
            basisNote,
            ...pathways,
          ]
        : []),

      ...[
        statusNote(profile),
        "These results show your interests. They do not measure general intelligence or academic aptitude, decide admission eligibility, or guarantee career success. Scores are provisional indicators of the interests you expressed: this online Yes/No version adapts the printed test, and the two have not been formally compared.",
      ].flatMap((text) =>
        text ? [{ text, color: MUTED, margin: [0, 0, 0, 4] as [number, number, number, number] }] : [],
      ),

      {
        text:
          profile.status === "clear"
            ? "Talk these options over with your guidance counselor or family. Your code is a starting point for exploring, not a final answer."
            : "Talk your results over with your guidance counselor or family. Your results are a starting point for exploring, not a final answer.",
        italics: true,
        color: MUTED,
        margin: [0, 4, 0, 0],
      },
    ],
  };
}
