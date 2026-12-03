// Copyright (c) 2026 EdTech. All rights reserved.

import nodemailer from "nodemailer";

// The school's Gmail sender, shared by the student results email and the
// admin set-password emails. Server-only settings (never NEXT_PUBLIC_):
//   GMAIL_USER          the Gmail address that sends
//   GMAIL_APP_PASSWORD  a 16-letter Google App Password for that account

export interface GmailConfig {
  user: string;
  pass: string;
}

// Null when either setting is missing, so callers can say "not configured".
export function getGmailConfig(): GmailConfig | null {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) return null;
  return { user, pass };
}

export function createGmailTransport({ user, pass }: GmailConfig) {
  return nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
}

// Gmail's error text can echo the recipient, so log only its code.
export function mailErrorCode(error: unknown): string {
  return typeof error === "object" && error && "code" in error
    ? String(error.code)
    : "unknown";
}
