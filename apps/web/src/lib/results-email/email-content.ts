// Copyright (c) 2026 EdTech. All rights reserved.

import { interestProfile } from "@/lib/riasec/profile";
import type { RiasecLetter } from "@/lib/riasec/types";
import {
  isRecord,
  validateScoredResults,
  type ScoredResults,
} from "@/lib/riasec/validate-results";

export { parseTakenOn } from "@/lib/riasec/validate-results";

// Server-side logic for emailing results (PRD FR-8): request validation,
// rate-limit rules, and the email itself. The email and its PDF attachment
// are built on the server from structured results (letters, numbers, a
// date), never from text the browser sends, so the route cannot be used to
// mail arbitrary content or attachments.

export interface ResultsPayload extends ScoredResults {
  nickname: string;
  // The student's optional order for a tied result (PRD FR-4.2). Only
  // letters; lib/riasec/profile.ts ignores it unless it fits the scores.
  tieOrder?: RiasecLetter[];
}

const LETTER_SET: ReadonlySet<string> = new Set(["R", "I", "A", "S", "E", "C"]);

// Absent is fine; present must be up to three distinct RIASEC letters.
function parseTieOrder(value: unknown): RiasecLetter[] | undefined | null {
  if (value === undefined) return undefined;
  if (
    !Array.isArray(value) ||
    value.length > 3 ||
    !value.every((letter) => typeof letter === "string" && LETTER_SET.has(letter)) ||
    new Set(value).size !== value.length
  ) {
    return null;
  }
  return value as RiasecLetter[];
}

export interface SendResultsRequest {
  email: string;
  consent: true;
  // Honeypot: a hidden field people never see. Bots that fill it are
  // answered as if the email went out, and nothing is sent.
  website: string;
  results: ResultsPayload;
}

export type Validation =
  | { ok: true; value: SendResultsRequest }
  | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateRequest(body: unknown): Validation {
  if (!isRecord(body)) return { ok: false, error: "Body must be a JSON object." };

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (email.length === 0 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (body.consent !== true) {
    return { ok: false, error: "Consent is required to send your results." };
  }
  const website = typeof body.website === "string" ? body.website : "";

  const results = body.results;
  if (!isRecord(results)) return { ok: false, error: "Missing results." };

  const nickname = typeof results.nickname === "string" ? results.nickname : "";
  if (!/^[A-Z-]{0,8}$/.test(nickname)) {
    return { ok: false, error: "Invalid nickname." };
  }

  const scored = validateScoredResults(results);
  if (!scored.ok) return scored;

  const tieOrder = parseTieOrder(results.tieOrder);
  if (tieOrder === null) return { ok: false, error: "Invalid tie order." };

  return {
    ok: true,
    value: {
      email,
      consent: true,
      website,
      results: {
        ...scored.value,
        nickname,
        ...(tieOrder ? { tieOrder } : {}),
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Rate limits (PRD FR-8.4)

export const RATE_LIMITS = {
  // The same address, per rolling day.
  perEmailPerDay: 3,
  // One network per rolling hour. A school lab shares one IP, so this is
  // generous.
  perIpPerHour: 20,
} as const;

// ---------------------------------------------------------------------------
// The email: a short note with the locked results PDF attached, and
// nothing else. The results themselves stay inside
// the PDF, so the body never shows the Holland Code or scores, and never
// the password: only how it is made.

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface ResultsEmail {
  subject: string;
  html: string;
  text: string;
  attachmentName: string;
}

const NAVY = "#1b2a4a";
const MUTED = "#5c6475";

export function buildResultsEmail(results: ResultsPayload): ResultsEmail {
  const greeting = results.nickname ? `Hi ${results.nickname},` : "Hi,";
  const attached = "Your AlignEd results are attached as a PDF.";
  // The password ends in the code letters for a clear result, the letters
  // shown for a tied one, or ALL / NONE (PRD FR-7.3). The hint covers every
  // case without saying which applies.
  const clear =
    interestProfile(results.scores, results.maxScore, results.tieOrder)
      .status === "clear";
  const passwordHint =
    "To open it, use your password: your nickname followed by the letters shown on your results screen (your code letters, the types shown if your scores were tied, or ALL or NONE), in capital letters. For example, nickname JUAN and code S-E-C gives JUANSEC.";
  const closing = clear
    ? "Talk your results over with your guidance counselor or family. Your code is a starting point for exploring, not a final answer."
    : "Talk your results over with your guidance counselor or family. Your results are a starting point for exploring, not a final answer.";

  const text = [
    greeting,
    "",
    attached,
    "",
    passwordHint,
    "",
    closing,
    "",
    "You asked AlignEd to email your results. We sent this once and did not keep your address.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;background:#f4f5f8">
<div style="max-width:600px;margin:0 auto;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:${NAVY};background:#ffffff">
  <p style="margin:0 0 16px;font-size:18px;font-weight:700">AlignEd</p>
  <p style="margin:0 0 12px">${escapeHtml(greeting)}</p>
  <p style="margin:0 0 12px">${escapeHtml(attached)}</p>
  <p style="margin:0 0 12px;padding:12px;background:#f1f3f7;border-radius:8px">${escapeHtml(passwordHint)}</p>
  <p style="margin:0 0 12px;color:${MUTED};font-style:italic">${escapeHtml(closing)}</p>
  <p style="margin:24px 0 0;font-size:12px;color:${MUTED}">You asked AlignEd to email your results. We sent this once and did not keep your address.</p>
</div>
</body></html>`;

  return {
    subject: "Your AlignEd results (PDF)",
    html,
    text,
    attachmentName: `AlignEd-results-${results.nickname || "student"}.pdf`,
  };
}
