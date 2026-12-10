// Copyright (c) 2026 EdTech. All rights reserved.

import { RIASEC_PATHWAYS } from "./career-pathways";
import { PATHWAY_NAME_FIL } from "./career-pathways-fil";
import type { RiasecLetter } from "./types";

// Why a code has fewer than three letters (PRD FR-4.1): only types with a Yes
// answer enter it, and only these got one. Empty for a three-letter code.
export function shortCodeNote(
  code: readonly RiasecLetter[],
  language: "en" | "fil" = "en",
): string {
  if (code.length === 0 || code.length >= 3) return "";
  const fil = language === "fil";
  const names = code.map((letter) =>
    fil ? PATHWAY_NAME_FIL[letter] : RIASEC_PATHWAYS[letter].name,
  );
  if (fil) {
    return code.length === 1
      ? `${names[0]} lang ang may sagot na Oo, kaya isang letra ang iyong code.`
      : `${names[0]} at ${names[1]} lang ang may sagot na Oo, kaya dalawang letra ang iyong code.`;
  }
  return code.length === 1
    ? `Only ${names[0]} got Yes answers, so your code has one letter.`
    : `Only ${names[0]} and ${names[1]} got Yes answers, so your code has two letters.`;
}
