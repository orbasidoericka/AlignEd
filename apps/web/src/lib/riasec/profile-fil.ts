// Copyright (c) 2026 EdTech. All rights reserved.

// Filipino translation of the Profile Setup screen. Mirrors questions-fil.ts:
// the stored values (profile.track, profile.strand, GradeLevel) always stay
// the English enums from types.ts, so saved records and the PDF never change
// shape. Track and strand names are the official curriculum-guide names and
// show in English in both languages.
export const PROFILE_TEXT_FIL = {
  heading: "Sabihin mo sa amin ang tungkol sa iyong sarili",
  subheading:
    "Isang palayaw at antas ng iyong grado para maitugma ka namin sa mga karera at programa sa kolehiyo. Hindi na kailangan ng totoong pangalan.",
  requiredNote: "Ang mga tanong na may * ay kinakailangan.",
  nicknameLabel: "Ano ang dapat naming itawag sa'yo?",
  nicknameHint: "Maglagay ng palayaw para magpatuloy.",
  gradeGroupLabel: "Antas ng grado",
  gradeLabel: "Anong baitang ka?",
  gradeOption: (grade: string) => `Baitang ${grade}`,
  gradeHint: "Pumili ng iyong antas ng grado para magpatuloy.",
  trackLabel: "Anong SHS track ka?",
  trackGroupLabel: "SHS track",
  trackHint: "Pumili ng iyong SHS track para magpatuloy.",
  strandLabel: "Ano ang strand mo?",
  strandPlaceholder: "Pumili ng iyong strand",
  strandPlaceholderNoTrack: "Pumili muna ng track",
  strandHint: "Pumili ng iyong strand para magpatuloy.",
  ageLabel: "Ilang taon ka na?",
  ageHint: "Ilagay ang iyong edad para magpatuloy.",
  ageRangeHint: (min: number) =>
    `Ilagay ang edad na ${min} pataas.`,
  continueButton: "Magpatuloy sa pagtatasa",
  resumeButton: "Ituloy ang pagtatasa",
  restartButton: "Bagong pagtatasa",
  restartTitle: "Magsimula ng bagong pagtatasa?",
  restartBody:
    "Buburahin nito ang lahat ng naisagot mo. Mananatili ang mga detalye mo sa itaas. Hindi na ito maibabalik.",
  restartClose: "Isara",
  continueNote: "Maaari kang bumalik at baguhin ito bago matapos ang pagtatasa.",
} as const;
