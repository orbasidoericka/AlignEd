// Copyright (c) 2026 EdTech. All rights reserved.

"use server";

import { revalidatePath } from "next/cache";

import { normalizeAdminEmail } from "@/lib/admin/email";
import { sendAdminEmail } from "@/lib/admin/reset-email";
import {
  createInvitedAdmin,
  createResetToken,
  removeAdmin as removeAdminRow,
} from "@/lib/admin/repository";
import { requireAdmin } from "@/lib/admin/session";
import { createWindowLimiter } from "@/lib/saved-results/ip-limiter";

// Add and remove admins (PRD FR-10). A new admin gets an emailed link to
// choose their own password, so nobody else ever sees it.

const addPerAdmin = createWindowLimiter(10, 60 * 60 * 1000);

export type AddAdminState = { error: string } | { added: string } | null;
export type RemoveAdminState = { error: string } | null;

export async function addAdmin(
  _previous: AddAdminState,
  formData: FormData,
): Promise<AddAdminState> {
  const identity = await requireAdmin();
  if (addPerAdmin.hit(identity.id)) {
    return { error: "Too many admins added this hour. Try again later." };
  }
  const email = normalizeAdminEmail(formData.get("email"));
  if (!email) return { error: "Enter a valid email address." };

  try {
    const created = await createInvitedAdmin(email, identity.id);
    if (created === "exists") return { error: "That email is already an admin." };
    const token = await createResetToken(created.id, "invite");
    const sent = token ? await sendAdminEmail(email, "invite", token.raw) : false;
    revalidatePath("/admin");
    return sent
      ? { added: email }
      : {
          error:
            "Added, but the email could not be sent. Remove them and add again, or use Forgot password for that address.",
        };
  } catch (error) {
    console.error("admin: could not add an admin:", error);
    return { error: "Could not add that admin. Try again soon." };
  }
}

export async function removeAdmin(
  _previous: RemoveAdminState,
  formData: FormData,
): Promise<RemoveAdminState> {
  const identity = await requireAdmin();
  const target = formData.get("id");
  if (typeof target !== "string") return { error: "Choose an admin to remove." };
  try {
    const result = await removeAdminRow(target, identity.id);
    if (result === "self") return { error: "You cannot remove yourself." };
    if (result === "last") return { error: "You cannot remove the last admin." };
    if (result === "missing") return { error: "That admin is already gone." };
  } catch (error) {
    console.error("admin: could not remove an admin:", error);
    return { error: "Could not remove that admin. Try again soon." };
  }
  revalidatePath("/admin");
  return null;
}
