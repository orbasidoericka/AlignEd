// Copyright (c) 2026 EdTech. All rights reserved.

import {
  createGmailTransport,
  getGmailConfig,
  mailErrorCode,
} from "@/lib/mail/gmail-transport";

import type { TokenPurpose } from "./repository";

// The emailed set-password link for admins (reset and invite). The link is
// built from ADMIN_BASE_URL, never from a request header, so a forged Host
// header cannot point it at someone else's site.
//   ADMIN_BASE_URL  public origin of the site, e.g. https://aligned.example.ph

function baseUrl(): string | null {
  const raw = process.env.ADMIN_BASE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export function buildSetPasswordLink(token: string): string | null {
  const base = baseUrl();
  return base ? `${base}/admin/reset?token=${encodeURIComponent(token)}` : null;
}

export function buildAdminEmail(kind: TokenPurpose, link: string) {
  const invite = kind === "invite";
  const subject = invite
    ? "You have been added as an AlignEd admin"
    : "Reset your AlignEd admin password";
  const minutes = invite ? "48 hours" : "30 minutes";
  const lead = invite
    ? "You have been added as an AlignEd admin. Choose your password with the link below."
    : "Someone asked to reset the password for this AlignEd admin account. Choose a new one with the link below.";
  const text = `${lead}\n\n${link}\n\nThe link works once and expires in ${minutes}. If you did not expect this, ignore this email.`;
  const html = `<p>${lead}</p><p><a href="${link}">Choose a password</a></p><p>The link works once and expires in ${minutes}. If you did not expect this, ignore this email.</p>`;
  return { subject, text, html };
}

// Never throws: a failed send is logged by code only (Gmail can echo the
// recipient) and the caller's response stays the same either way.
export async function sendAdminEmail(
  to: string,
  kind: TokenPurpose,
  token: string,
): Promise<boolean> {
  const gmail = getGmailConfig();
  const link = buildSetPasswordLink(token);
  if (!gmail || !link) {
    console.error("admin email: set GMAIL_USER, GMAIL_APP_PASSWORD and ADMIN_BASE_URL.");
    return false;
  }
  const message = buildAdminEmail(kind, link);
  try {
    await createGmailTransport(gmail).sendMail({
      from: { name: "AlignEd", address: gmail.user },
      to,
      ...message,
    });
    return true;
  } catch (error) {
    console.error("admin email: Gmail rejected the email:", mailErrorCode(error));
    return false;
  }
}
