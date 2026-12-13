// Copyright (c) 2026 EdTech. All rights reserved.

import type { GradeLevel, RiasecLetter } from "@/lib/riasec/types";
import type { RiasecScores } from "@/store/useAssessmentStore";

// Calls the app's own /api/send-results route. Only letters, numbers, the
// nickname, grade and a date are sent: the server builds the email and its
// locked PDF itself, and never stores the address.

export type SendOutcome =
  | "sent"
  | "rate_limited"
  | "invalid"
  | "failed"
  | "not_configured";

export interface SendResultsInput {
  email: string;
  consent: boolean;
  // Honeypot field value; always "" for real students.
  website: string;
  nickname: string;
  gradeLevel: GradeLevel | null;
  scores: RiasecScores;
  maxScore: number;
  // The student's optional order for a tied result (PRD FR-4.2); empty when
  // it is shown as tied.
  tieOrder?: readonly RiasecLetter[];
  // When the assessment was finished; printed on the PDF.
  takenOn: Date;
}

// The student's own calendar date, so the emailed PDF shows the same date
// as Download PDF, whatever the server's time zone.
function localDate(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

export async function sendResultsEmail(
  input: SendResultsInput,
): Promise<SendOutcome> {
  let response: Response;
  try {
    response = await fetch("/api/send-results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: input.email,
        consent: input.consent,
        website: input.website,
        results: {
          nickname: input.nickname,
          gradeLevel: input.gradeLevel,
          scores: input.scores,
          maxScore: input.maxScore,
          ...(input.tieOrder && input.tieOrder.length > 0
            ? { tieOrder: input.tieOrder }
            : {}),
          takenOn: localDate(input.takenOn),
        },
      }),
    });
  } catch {
    return "failed"; // offline or the server is unreachable
  }

  if (response.ok) return "sent";
  if (response.status === 429) return "rate_limited";
  if (response.status === 400) return "invalid";
  if (response.status === 500) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    if (body?.error === "not_configured") return "not_configured";
  }
  return "failed";
}
