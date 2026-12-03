// Copyright (c) 2026 EdTech. All rights reserved.

import { createHash, timingSafeEqual } from "node:crypto";

import { normalizeAdminEmail } from "./email";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password";
import {
  bootstrapFirstAdmin,
  clearFailures,
  countAdmins,
  findAdminByEmail,
  recordFailure,
} from "./repository";

// Admin sign-in (PRD FR-10). Both entry points return the admin on success
// and null on any failure, so callers show one generic error and never say
// whether the email exists.

export interface SignedInAdmin {
  id: string;
  sessionVersion: number;
}

// The first-sign-in secret: ADMIN_PASSWORD, only while no admin exists.
export const MIN_BOOTSTRAP_PASSWORD_LENGTH = 16;

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export async function authenticate(
  rawEmail: unknown,
  password: string,
): Promise<SignedInAdmin | null> {
  const email = normalizeAdminEmail(rawEmail);
  const admin = email ? await findAdminByEmail(email) : null;
  if (!admin) return verifyAgainstDummy(password);

  // Locked: spend the same time, then refuse, right password or not.
  if (admin.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
    return verifyAgainstDummy(password);
  }
  if (!(await verifyPassword(password, admin.passwordHash))) {
    await recordFailure(admin);
    return null;
  }
  await clearFailures(admin);
  return { id: admin.id, sessionVersion: admin.sessionVersion };
}

// First sign-in on a fresh install: while admin_users is empty, GMAIL_USER
// with ADMIN_PASSWORD creates the first admin. Once any admin exists this
// never runs again and ADMIN_PASSWORD is ignored.
export async function tryBootstrap(
  rawEmail: unknown,
  password: string,
): Promise<SignedInAdmin | null> {
  const expectedEmail = normalizeAdminEmail(process.env.GMAIL_USER);
  const expectedPassword = process.env.ADMIN_PASSWORD;
  const email = normalizeAdminEmail(rawEmail);
  if (
    !email ||
    !expectedEmail ||
    !expectedPassword ||
    expectedPassword.length < MIN_BOOTSTRAP_PASSWORD_LENGTH
  ) {
    return null;
  }
  if ((await countAdmins()) > 0) return null;

  // Hash both sides so the comparison takes the same time whatever the input.
  const emailOk = timingSafeEqual(digest(email), digest(expectedEmail));
  const passwordOk = timingSafeEqual(digest(password), digest(expectedPassword));
  if (!emailOk || !passwordOk) return null;

  const id = await bootstrapFirstAdmin(email, await hashPassword(password));
  // Null: another sign-in won the race. Treated as a normal failure.
  return id ? { id, sessionVersion: 1 } : null;
}
