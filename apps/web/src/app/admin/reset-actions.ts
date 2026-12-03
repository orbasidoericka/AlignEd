// Copyright (c) 2026 EdTech. All rights reserved.

"use server";

import { createHash } from "node:crypto";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { normalizeAdminEmail } from "@/lib/admin/email";
import { validateNewPassword, hashPassword } from "@/lib/admin/password";
import { sendAdminEmail } from "@/lib/admin/reset-email";
import {
  consumeResetToken,
  createResetToken,
  findAdminByEmail,
} from "@/lib/admin/repository";
import { callerKey, createWindowLimiter } from "@/lib/saved-results/ip-limiter";

// Forgot password and set password from an emailed link (PRD FR-10). The
// request says so when the email is not an admin's.

const requestPerNetwork = createWindowLimiter(5, 15 * 60 * 1000);
const requestPerEmail = createWindowLimiter(3, 60 * 60 * 1000);
const requestOverall = createWindowLimiter(20, 60 * 60 * 1000);
const resetPerNetwork = createWindowLimiter(10, 15 * 60 * 1000);

export type RequestResetState = { sent: true } | { error: string } | null;
export type ResetPasswordState = { error: string } | null;

const SENT = { sent: true } as const;

export async function requestReset(
  _previous: RequestResetState,
  formData: FormData,
): Promise<RequestResetState> {
  const email = normalizeAdminEmail(formData.get("email"));
  if (!email) return { error: "Enter the email address of your admin account." };

  const key = callerKey(await headers());
  const emailKey = createHash("sha256").update(email).digest("hex");
  const limited = [
    requestPerNetwork.hit(key),
    requestPerEmail.hit(emailKey),
    requestOverall.hit("all"),
  ].some(Boolean);
  if (limited) return { error: "Too many tries. Wait 15 minutes, then try again." };

  // Says outright when the email is not an admin's (the rate limits above are
  // what slow down anyone guessing). The send happens after the response.
  let admin;
  try {
    admin = await findAdminByEmail(email);
  } catch (error) {
    console.error("admin: could not look up a reset email:", error);
    return { error: "Could not send a link right now. Try again soon." };
  }
  if (!admin) return { error: "This email does not exist in our records." };

  after(async () => {
    try {
      const token = await createResetToken(admin.id, "reset");
      if (token) await sendAdminEmail(admin.email, "reset", token.raw);
    } catch (error) {
      console.error("admin: could not send a reset link:", error);
    }
  });
  return SENT;
}

export async function resetPassword(
  _previous: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  if (resetPerNetwork.hit(callerKey(await headers()))) {
    return { error: "Too many tries. Wait 15 minutes, then try again." };
  }
  const token = formData.get("token");
  const password = formData.get("password");
  const confirm = formData.get("confirm");
  if (typeof token !== "string" || typeof password !== "string") {
    return { error: DEAD_LINK };
  }
  const problem = validateNewPassword(password);
  if (problem) return { error: problem };
  if (password !== confirm) return { error: "The two passwords do not match." };

  let ok: boolean;
  try {
    ok = await consumeResetToken(token, await hashPassword(password));
  } catch (error) {
    console.error("admin: could not reset the password:", error);
    return { error: "Could not save the password. Try again soon." };
  }
  if (!ok) return { error: DEAD_LINK };
  // No auto sign-in: they sign in with the new password.
  redirect("/admin?reset=1");
}

const DEAD_LINK = "This link has expired or was already used. Ask for a new one.";
