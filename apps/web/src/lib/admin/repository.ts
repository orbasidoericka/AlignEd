// Copyright (c) 2026 EdTech. All rights reserved.

import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { unusablePasswordHash } from "./password";

// Admin accounts and set-password tokens (migration 0009), read and written
// with the service role only. Staff data, never student data.

export interface AdminRecord {
  id: string;
  email: string;
  passwordHash: string;
  sessionVersion: number;
  failedAttempts: number;
  lockedUntil: Date | null;
}

export interface AdminListing {
  id: string;
  email: string;
  createdAt: string;
}

export type TokenPurpose = "reset" | "invite";

export const RESET_TOKEN_MS = 30 * 60 * 1000;
export const INVITE_TOKEN_MS = 48 * 60 * 60 * 1000;
const TOKEN_COOLDOWN_MS = 60 * 1000;

const COLUMNS =
  "id, email, password_hash, session_version, failed_attempts, locked_until";

interface AdminRow {
  id: string;
  email: string;
  password_hash: string;
  session_version: number;
  failed_attempts: number;
  locked_until: string | null;
}

function toRecord(row: AdminRow): AdminRecord {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    sessionVersion: row.session_version,
    failedAttempts: row.failed_attempts,
    lockedUntil: row.locked_until ? new Date(row.locked_until) : null,
  };
}

function client(): SupabaseClient {
  const db = createSupabaseAdminClient();
  if (!db) throw new Error("Supabase is not set up.");
  return db;
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function findAdminByEmail(email: string): Promise<AdminRecord | null> {
  const { data, error } = await client()
    .from("admin_users")
    .select(COLUMNS)
    .eq("email", email)
    .maybeSingle<AdminRow>();
  if (error) throw error;
  return data ? toRecord(data) : null;
}

export async function findAdminById(id: string): Promise<AdminRecord | null> {
  const { data, error } = await client()
    .from("admin_users")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle<AdminRow>();
  if (error) throw error;
  return data ? toRecord(data) : null;
}

export async function listAdmins(): Promise<AdminListing[]> {
  const { data, error } = await client()
    .from("admin_users")
    .select("id, email, created_at")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id as string,
    email: row.email as string,
    createdAt: row.created_at as string,
  }));
}

export async function countAdmins(): Promise<number> {
  const { count, error } = await client()
    .from("admin_users")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

export const LOCK_AFTER_FAILURES = 10;
export const LOCK_MS = 15 * 60 * 1000;

// Counts a wrong password; the tenth in a row locks the account for 15 min.
export async function recordFailure(admin: AdminRecord): Promise<void> {
  const failed = admin.failedAttempts + 1;
  const lock = failed >= LOCK_AFTER_FAILURES;
  const { error } = await client()
    .from("admin_users")
    .update({
      failed_attempts: lock ? 0 : failed,
      locked_until: lock ? new Date(Date.now() + LOCK_MS).toISOString() : null,
    })
    .eq("id", admin.id);
  if (error) throw error;
}

export async function clearFailures(admin: AdminRecord): Promise<void> {
  if (admin.failedAttempts === 0 && !admin.lockedUntil) return;
  const { error } = await client()
    .from("admin_users")
    .update({ failed_attempts: 0, locked_until: null })
    .eq("id", admin.id);
  if (error) throw error;
}

// Null when an admin already exists (including losing a race).
export async function bootstrapFirstAdmin(
  email: string,
  passwordHash: string,
): Promise<string | null> {
  const { data, error } = await client().rpc("bootstrap_first_admin", {
    p_email: email,
    p_hash: passwordHash,
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

// Adds an admin with no usable password; they set one from the emailed link.
// "exists" when the email is already an admin.
export async function createInvitedAdmin(
  email: string,
  createdBy: string,
): Promise<{ id: string } | "exists"> {
  const { data, error } = await client()
    .from("admin_users")
    .insert({ email, password_hash: unusablePasswordHash(), created_by: createdBy })
    .select("id")
    .single<{ id: string }>();
  if (error) {
    if (error.code === "23505") return "exists";
    throw error;
  }
  return data;
}

export async function removeAdmin(
  target: string,
  actor: string,
): Promise<"ok" | "self" | "last" | "missing"> {
  const { data, error } = await client().rpc("remove_admin", {
    p_target: target,
    p_actor: actor,
  });
  if (error) throw error;
  return data as "ok" | "self" | "last" | "missing";
}

// Sets a new password from a signed-in admin (change password). Bumps the
// session version, which signs every other session out. Returns the new one.
export async function setPassword(id: string, passwordHash: string): Promise<number> {
  const current = await findAdminById(id);
  if (!current) throw new Error("Admin not found.");
  const sessionVersion = current.sessionVersion + 1;
  const { error } = await client()
    .from("admin_users")
    .update({
      password_hash: passwordHash,
      session_version: sessionVersion,
      failed_attempts: 0,
      locked_until: null,
      password_changed_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
  return sessionVersion;
}

// Makes a set-password token and returns the raw value to email. Only its
// sha256 is stored. Null when one was made for this admin in the last minute,
// so the form cannot be used to flood an inbox.
export async function createResetToken(
  adminId: string,
  purpose: TokenPurpose,
): Promise<{ raw: string } | null> {
  const db = client();
  const since = new Date(Date.now() - TOKEN_COOLDOWN_MS).toISOString();
  const recent = await db
    .from("admin_password_resets")
    .select("id", { count: "exact", head: true })
    .eq("admin_id", adminId)
    .gt("created_at", since);
  if (recent.error) throw recent.error;
  if ((recent.count ?? 0) > 0) return null;

  // Tidy up spent and expired tokens as we go.
  await db
    .from("admin_password_resets")
    .delete()
    .or(`used_at.not.is.null,expires_at.lt.${new Date().toISOString()}`);

  const raw = randomBytes(32).toString("base64url");
  const ttl = purpose === "invite" ? INVITE_TOKEN_MS : RESET_TOKEN_MS;
  const { error } = await db.from("admin_password_resets").insert({
    admin_id: adminId,
    token_hash: hashToken(raw),
    purpose,
    expires_at: new Date(Date.now() + ttl).toISOString(),
  });
  if (error) throw error;
  return { raw };
}

// True when the token is real, unspent and unexpired. Does not spend it.
export async function peekResetToken(raw: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(raw)) return false;
  const { data, error } = await client()
    .from("admin_password_resets")
    .select("id")
    .eq("token_hash", hashToken(raw))
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

// Spends the token and sets the password in one database call.
export async function consumeResetToken(
  raw: string,
  newPasswordHash: string,
): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(raw)) return false;
  const { data, error } = await client().rpc("consume_admin_reset", {
    p_token_hash: hashToken(raw),
    p_new_hash: newPasswordHash,
  });
  if (error) throw error;
  return !!data;
}
