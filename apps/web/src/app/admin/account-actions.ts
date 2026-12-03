// Copyright (c) 2026 EdTech. All rights reserved.

"use server";

import { hashPassword, validateNewPassword, verifyPassword } from "@/lib/admin/password";
import { findAdminById, setPassword } from "@/lib/admin/repository";
import { requireAdmin, startAdminSession } from "@/lib/admin/session";
import { createWindowLimiter } from "@/lib/saved-results/ip-limiter";

// Change password for the signed-in admin (PRD FR-10). Other sessions end;
// this one is re-issued so the admin stays signed in.

const perAdmin = createWindowLimiter(5, 15 * 60 * 1000);

export type ChangePasswordState = { error: string } | { done: true } | null;

export async function changePassword(
  _previous: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const identity = await requireAdmin();
  if (perAdmin.hit(identity.id)) {
    return { error: "Too many tries. Wait 15 minutes, then try again." };
  }

  const current = formData.get("current");
  const next = formData.get("password");
  const confirm = formData.get("confirm");
  if (typeof current !== "string" || typeof next !== "string") {
    return { error: "Fill in every field." };
  }
  const problem = validateNewPassword(next);
  if (problem) return { error: problem };
  if (next !== confirm) return { error: "The two new passwords do not match." };
  if (next === current) return { error: "Choose a password you have not used here." };

  try {
    const admin = await findAdminById(identity.id);
    if (!admin || !(await verifyPassword(current, admin.passwordHash))) {
      return { error: "Your current password is not right." };
    }
    const sessionVersion = await setPassword(identity.id, await hashPassword(next));
    await startAdminSession({ id: identity.id, sessionVersion });
  } catch (error) {
    console.error("admin: could not change the password:", error);
    return { error: "Could not save the password. Try again soon." };
  }
  return { done: true };
}
