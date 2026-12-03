// Copyright (c) 2026 EdTech. All rights reserved.

// Admin emails are compared lowercase. Null when the text is not a plausible
// address; a real check is the mail arriving.
export function normalizeAdminEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length > 254) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
