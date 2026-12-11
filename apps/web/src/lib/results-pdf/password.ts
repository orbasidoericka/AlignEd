// Copyright (c) 2026 EdTech. All rights reserved.

import { passwordSuffix, type InterestProfile } from "@/lib/riasec/profile";

// The results PDF opens with NICKNAME + the letters on the student's results
// (PRD FR-7.3): the code letters for a clear result (e.g. MARI with code I-R-A
// gives MARIIRA), the types shown for a tied, unresolved or undifferentiated
// one (MARIRIA), and ALL / NONE for the all-Yes and all-No results (MARIALL,
// MARINONE). Nicknames are already uppercase letters and hyphens
// (sanitizeNickname), so the password is exactly what the student sees on
// screen.
export function resultsPdfPassword(
  nickname: string,
  profile: InterestProfile,
): string {
  return `${nickname}${passwordSuffix(profile)}`;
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
