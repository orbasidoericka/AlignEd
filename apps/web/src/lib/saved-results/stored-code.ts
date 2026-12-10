// Copyright (c) 2026 EdTech. All rights reserved.

import {
  resultPattern,
  TRAIT_META,
  TRAIT_ORDER,
  UNIFORM_MARKER,
} from "@/lib/riasec/scoring";
import type { RiasecLetter } from "@/lib/riasec/types";
import type { RiasecScores } from "@/store/useAssessmentStore";

// What saved_results.holland_code holds (migration 0011): three RIASEC
// letters, or a marker for the two answer sets with no code: ALL (every
// statement Yes) and NONE (every statement No). Shared by the save path, the
// admin page and the Excel export.

export type UniformMarker = "ALL" | "NONE";

const LETTERS: readonly RiasecLetter[] = TRAIT_ORDER.map(
  (trait) => TRAIT_META[trait].letter,
);
// One to three letters (a short code when only one or two types scored).
export type StoredCode = readonly RiasecLetter[] | UniformMarker;

// How staff see a marker, in place of letter chips.
export const UNIFORM_LABEL: Record<UniformMarker, string> = {
  ALL: "All Yes",
  NONE: "All No",
};

export function isUniformMarker(code: StoredCode | string): code is UniformMarker {
  return code === "ALL" || code === "NONE";
}

// The column value for a save. Derived from the scores on the server, so a
// marker never depends on what the browser claims.
export function storedCodeFor(
  code: readonly RiasecLetter[],
  scores: RiasecScores,
  maxScore: number,
): string {
  const pattern = resultPattern(scores, maxScore);
  return pattern === "code" ? code.join("") : UNIFORM_MARKER[pattern];
}

export function parseStoredCode(raw: string): StoredCode {
  if (isUniformMarker(raw)) return raw;
  return raw.split("") as RiasecLetter[];
}

// "I-R-A", or "All Yes" / "All No".
export function storedCodeLabel(code: StoredCode): string {
  return isUniformMarker(code) ? UNIFORM_LABEL[code] : code.join("-");
}

// The letters of a label that are shown as trait chips, or null when the
// label is a marker's ("All Yes" / "All No") and shows as plain text.
export function labelLetters(label: string): RiasecLetter[] | null {
  const letters = label.split("-");
  return letters.length >= 1 &&
    letters.length <= 3 &&
    letters.every((letter) => LETTERS.includes(letter as RiasecLetter))
    ? (letters as RiasecLetter[])
    : null;
}

// The letters whose scores are set in bold: the code's three, every letter
// for ALL (all at the ceiling), none for NONE.
export function emphasizedLetters(code: StoredCode): readonly RiasecLetter[] {
  if (code === "ALL") return LETTERS;
  if (code === "NONE") return [];
  return code;
}
