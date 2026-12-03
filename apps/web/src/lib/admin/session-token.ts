// Copyright (c) 2026 EdTech. All rights reserved.

import { createHmac, timingSafeEqual } from "node:crypto";

// The admin session cookie value (PRD FR-10): "<adminId>.<expiryMs>.<version>.<sig>".
// The signature covers all three, keyed by ADMIN_SESSION_SECRET. The version
// is the admin's session_version, so a password change kills old sessions;
// the database row is still checked on every request (see session.ts).
//
// Server-only setting in apps/web/.env.local:
//   ADMIN_SESSION_SECRET  at least 32 characters, e.g. from
//                         node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

export const MIN_SESSION_SECRET_LENGTH = 32;
export const ADMIN_COOKIE = "aligned_admin";
export const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;

export interface SessionClaims {
  adminId: string;
  version: number;
}

function usable(secret: string | undefined): secret is string {
  return !!secret && secret.length >= MIN_SESSION_SECRET_LENGTH;
}

function sign(adminId: string, expires: number, version: number, secret: string): string {
  return createHmac("sha256", secret)
    .update(`admin-session:${adminId}|${expires}|${version}`)
    .digest("base64url");
}

export function signSession(
  { adminId, version }: SessionClaims,
  now = Date.now(),
  secret: string | undefined = process.env.ADMIN_SESSION_SECRET,
): string {
  if (!usable(secret)) throw new Error("ADMIN_SESSION_SECRET is not set up.");
  const expires = now + ADMIN_SESSION_MS;
  return `${adminId}.${expires}.${version}.${sign(adminId, expires, version, secret)}`;
}

const SHAPE =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(\d{1,16})\.(\d{1,9})\.([A-Za-z0-9_-]{43})$/;

// The claims when the value is genuine and unexpired, otherwise null.
export function parseSession(
  value: string | undefined,
  now = Date.now(),
  secret: string | undefined = process.env.ADMIN_SESSION_SECRET,
): SessionClaims | null {
  if (!value || !usable(secret)) return null;
  const match = SHAPE.exec(value);
  if (!match) return null;
  const [, adminId, expiresText, versionText, signature] = match;
  const expires = Number(expiresText);
  const version = Number(versionText);
  // Expired, or further out than any session this server issues.
  if (!(expires > now && expires <= now + ADMIN_SESSION_MS)) return null;
  const expected = Buffer.from(sign(adminId!, expires, version, secret));
  const given = Buffer.from(signature!);
  if (expected.length !== given.length || !timingSafeEqual(given, expected)) return null;
  return { adminId: adminId!, version };
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: ADMIN_SESSION_MS / 1000,
  };
}
