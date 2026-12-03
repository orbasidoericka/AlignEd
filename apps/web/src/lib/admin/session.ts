// Copyright (c) 2026 EdTech. All rights reserved.

import { cookies } from "next/headers";

import { findAdminById } from "./repository";
import {
  ADMIN_COOKIE,
  parseSession,
  sessionCookieOptions,
  signSession,
} from "./session-token";

// Who is signed in, for server components, route handlers and server
// actions. A valid cookie is not enough: the admin must still exist and the
// cookie's version must match their session_version, so removing an admin or
// changing a password ends their sessions at once.

export interface AdminIdentity {
  id: string;
  email: string;
  sessionVersion: number;
}

export async function getAdminIdentity(): Promise<AdminIdentity | null> {
  const store = await cookies();
  const claims = parseSession(store.get(ADMIN_COOKIE)?.value);
  if (!claims) return null;
  try {
    const admin = await findAdminById(claims.adminId);
    if (!admin || admin.sessionVersion !== claims.version) return null;
    return { id: admin.id, email: admin.email, sessionVersion: admin.sessionVersion };
  } catch (error) {
    // Database down or not set up: stay locked.
    console.error("admin: could not check the session:", error);
    return null;
  }
}

export async function hasAdminSession(): Promise<boolean> {
  return (await getAdminIdentity()) !== null;
}

// For server actions, which are public POST endpoints: every one that changes
// something starts here, whatever the page showed.
export async function requireAdmin(): Promise<AdminIdentity> {
  const identity = await getAdminIdentity();
  if (!identity) throw new Error("Not signed in.");
  return identity;
}

export async function startAdminSession(
  admin: Pick<AdminIdentity, "id" | "sessionVersion">,
): Promise<void> {
  (await cookies()).set(
    ADMIN_COOKIE,
    signSession({ adminId: admin.id, version: admin.sessionVersion }),
    sessionCookieOptions(),
  );
}

export async function endAdminSession(): Promise<void> {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
}
