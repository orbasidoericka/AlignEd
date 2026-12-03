// Copyright (c) 2026 EdTech. All rights reserved.

"use server";

import { createHash } from "node:crypto";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { authenticate, tryBootstrap } from "@/lib/admin/auth";
import { normalizeAdminEmail } from "@/lib/admin/email";
import { endAdminSession, startAdminSession } from "@/lib/admin/session";
import { callerKey, createWindowLimiter } from "@/lib/saved-results/ip-limiter";

// Sign-in and sign-out for /admin (PRD FR-10). Every attempt counts toward
// the limits, right or wrong. The password is never logged or sent back, and
// every failure reads the same, so the page never says which emails exist.

const perNetwork = createWindowLimiter(5, 15 * 60 * 1000);
const perEmail = createWindowLimiter(5, 15 * 60 * 1000);
const overall = createWindowLimiter(30, 60 * 60 * 1000);

export type SignInState = { error: string } | null;

const NOT_RIGHT = "That email or password is not right.";

export async function signIn(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const key = callerKey(await headers());
  const email = normalizeAdminEmail(formData.get("email"));
  const emailKey = createHash("sha256").update(email ?? "").digest("hex");
  // All limiters are hit on every attempt so none can be skipped.
  const networkLimited = perNetwork.hit(key);
  const emailLimited = perEmail.hit(emailKey);
  const overallLimited = overall.hit("all");
  if (networkLimited || emailLimited || overallLimited) {
    return { error: "Too many tries. Wait 15 minutes, then try again." };
  }

  const password = formData.get("password");
  if (!email || typeof password !== "string" || !password) {
    return { error: NOT_RIGHT };
  }

  let admin;
  try {
    admin = (await tryBootstrap(email, password)) ?? (await authenticate(email, password));
  } catch (error) {
    console.error("admin: sign-in failed:", error);
    return { error: "Sign-in is not available right now. Try again soon." };
  }
  if (!admin) return { error: NOT_RIGHT };

  await startAdminSession(admin);
  redirect("/admin");
}

export async function signOut(): Promise<void> {
  await endAdminSession();
  redirect("/admin");
}
