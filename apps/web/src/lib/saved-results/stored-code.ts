// Copyright (c) 2026 EdTech. All rights reserved.

import { TRAIT_META, TRAIT_ORDER } from "@/lib/riasec/scoring";
import type { RiasecLetter } from "@/lib/riasec/types";

// What saved_results.holland_code holds (migrations 0011, 0012, 0013): one to
// three RIASEC letters for a clear result, or a marker for a result with no
// ordered code: ALL (every statement Yes), NONE (every statement No) or TIED
// (types share a score for the top three, or all six are equal from 1 to 6).
// The value is worked out from the scores on the server (lib/riasec/profile.ts,
// storedCodeValue). Shared by the save path, the admin page and the Excel
// export.

export type UniformMarker = "ALL" | "NONE" | "TIED";

const LETTERS: readonly RiasecLetter[] = TRAIT_ORDER.map(
  (trait) => TRAIT_META[trait].letter,
);
// One to three letters (a short code when only one or two types scored).
export type StoredCode = readonly RiasecLetter[] | UniformMarker;

// How staff see a marker, in place of letter chips.
export const UNIFORM_LABEL: Record<UniformMarker, string> = {
  ALL: "All Yes",
  NONE: "All No",
  TIED: "Tied (no code)",
};

export function isUniformMarker(code: StoredCode | string): code is UniformMarker {
  return code === "ALL" || code === "NONE" || code === "TIED";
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

// The letters whose scores are set in bold: the code's letters, every letter
// for ALL (all at the ceiling), none for NONE or TIED.
export function emphasizedLetters(code: StoredCode): readonly RiasecLetter[] {
  if (code === "ALL") return LETTERS;
  if (code === "NONE" || code === "TIED") return [];
  return code;
}
