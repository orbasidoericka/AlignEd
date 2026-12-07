// Copyright (c) 2026 EdTech. All rights reserved.

import type { RiasecTrait } from "@/store/useAssessmentStore";

export type { RiasecTrait };

export type RiasecLetter = "R" | "I" | "A" | "S" | "E" | "C";

// Senior High School only (PRD audience: Grade 11-12). Junior High options
// (7-10) removed from the picker. Migration tests for old localStorage
// payloads still assert grades 7-10 pass through unchanged, since `migrate`
// takes `unknown` and never validates against this list.
export const GRADE_LEVELS = ["11", "12"] as const;

export type GradeLevel = (typeof GRADE_LEVELS)[number];

// Strengthened SHS curriculum: a student is in one of two tracks, then in one
// cluster or specialization under it. The profile asks the track first, then
// offers that track's list. Only the strand is sent to the server; its track
// is derived from it (each strand belongs to exactly one track).
export const SHS_TRACKS = ["Academic", "Tech-Pro"] as const;

export type ShsTrack = (typeof SHS_TRACKS)[number];

export const SHS_STRANDS_BY_TRACK = {
  Academic: [
    "Arts, Social Science, and Humanities Cluster",
    "Business and Entrepreneurship Cluster",
    "Science, Technology, Engineering, and Mathematics Cluster",
    "Sports, Health, and Wellness Cluster",
    "Field Experience",
  ],
  "Tech-Pro": [
    "Aesthetic, Wellness, and Human Care",
    "Agri-Fishery Business and Food Innovation",
    "Artisanry and Creative Enterprise",
    "Automotive and Small Engine Technologies",
    "Construction and Building Technology",
    "Creative Arts and Design Technology",
    "Hospitality and Tourism",
    "ICT Support and Computer Programming Technologies",
    "Industrial Technologies",
    "Maritime",
  ],
} as const satisfies Record<ShsTrack, readonly string[]>;

// Every strand, Academic first, in curriculum-guide order. The database check
// (migration 0010) mirrors this list; change both together.
export const SHS_STRANDS = [
  ...SHS_STRANDS_BY_TRACK.Academic,
  ...SHS_STRANDS_BY_TRACK["Tech-Pro"],
] as const;

export type ShsStrand = (typeof SHS_STRANDS)[number];

// Short names for tight spaces like table cells.
export const STRAND_SHORT_NAME: Readonly<Record<ShsStrand, string>> = {
  "Arts, Social Science, and Humanities Cluster": "Arts, SocSci & Humanities",
  "Business and Entrepreneurship Cluster": "Business",
  "Science, Technology, Engineering, and Mathematics Cluster": "STEM",
  "Sports, Health, and Wellness Cluster": "Sports & Wellness",
  "Field Experience": "Field Experience",
  "Aesthetic, Wellness, and Human Care": "Human Care",
  "Agri-Fishery Business and Food Innovation": "Agri-Fishery",
  "Artisanry and Creative Enterprise": "Artisanry",
  "Automotive and Small Engine Technologies": "Automotive",
  "Construction and Building Technology": "Construction",
  "Creative Arts and Design Technology": "Creative Arts",
  "Hospitality and Tourism": "Hospitality",
  "ICT Support and Computer Programming Technologies": "ICT",
  "Industrial Technologies": "Industrial",
  Maritime: "Maritime",
};

export function isShsStrand(value: unknown): value is ShsStrand {
  return (SHS_STRANDS as readonly unknown[]).includes(value);
}

export function isShsTrack(value: unknown): value is ShsTrack {
  return (SHS_TRACKS as readonly unknown[]).includes(value);
}

export function trackOfStrand(strand: ShsStrand): ShsTrack {
  return (SHS_STRANDS_BY_TRACK.Academic as readonly string[]).includes(strand)
    ? "Academic"
    : "Tech-Pro";
}

export function isStrandInTrack(track: ShsTrack, strand: ShsStrand): boolean {
  return (SHS_STRANDS_BY_TRACK[track] as readonly string[]).includes(strand);
}

// What to print for the student's strand ("Tech-Pro: Maritime"), null when
// none is chosen.
export function strandLabel(strand: ShsStrand | null): string | null {
  if (strand === null) return null;
  return `${trackOfStrand(strand)}: ${strand}`;
}

export function strandShortName(strand: ShsStrand): string {
  return STRAND_SHORT_NAME[strand];
}

export interface StudentProfile {
  nickname: string;
  gradeLevel: GradeLevel;
  track: ShsTrack;
  strand: ShsStrand;
  age: string;
}

export const NICKNAME_MAX_LENGTH = 8;

// Senior High ages: Grade 11 is usually 16, and 15 still admits students who
// started school early. No upper limit, so late enrollees and returning
// learners of any age can take it; AGE_MAX is only the two-digit field's
// ceiling. The database check (0008) is 10-99, a wider bound.
export const AGE_MIN = 15;
export const AGE_MAX = 99;

// The profile's age field holds digits only (sanitized per keystroke), so a
// whole number from AGE_MIN up is all there is to check.
export function isValidAge(age: string): boolean {
  if (!/^\d+$/.test(age)) return false;
  const value = Number(age);
  return value >= AGE_MIN && value <= AGE_MAX;
}

// Nicknames are uppercase letters and hyphens only (PRD FR-2). Applied on
// every keystroke, so typing a digit or symbol simply produces nothing.
export function sanitizeNickname(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z-]/g, "")
    .slice(0, NICKNAME_MAX_LENGTH);
}
