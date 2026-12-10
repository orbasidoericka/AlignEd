// Copyright (c) 2026 EdTech. All rights reserved.

import { UNIFORM_MARKER, type ResultPattern } from "@/lib/riasec/scoring";
import type { RiasecLetter } from "@/lib/riasec/types";

// The results PDF opens with NICKNAME + the student's RIASEC code letters
// (one to three): e.g. MARI with code I-R-A gives MARIIRA. Nicknames are already
// uppercase letters and hyphens (sanitizeNickname), so the password is
// exactly what the student sees on screen. The all-Yes and all-No results
// show no code, so they end in ALL or NONE instead (MARIALL, MARINONE).

export function resultsPdfPassword(
  nickname: string,
  code: readonly RiasecLetter[],
  pattern: ResultPattern = "code",
): string {
  const suffix = pattern === "code" ? code.join("") : UNIFORM_MARKER[pattern];
  return `${nickname}${suffix}`;
}

// The date the results were taken: completion when recorded, else the last
// save (results saved before completedAt existed), else today. Printed on
// the PDF.
export function resultsTakenOn(
  completedAt: string | null,
  lastUpdated: string | null,
): Date {
  const stored = completedAt ?? lastUpdated;
  const date = stored ? new Date(stored) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}
