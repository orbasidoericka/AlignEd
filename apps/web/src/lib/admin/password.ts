// Copyright (c) 2026 EdTech. All rights reserved.

import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// Admin password hashing (PRD FR-10). scrypt with a per-password salt; the
// stored form is "scrypt$N$r$p$salt$hash" (salt and hash base64url) so the
// cost can be raised later without breaking old hashes.

export {
  MAX_ACCOUNT_PASSWORD_LENGTH,
  MIN_ACCOUNT_PASSWORD_LENGTH,
  validateNewPassword,
} from "./password-rules";

const N = 2 ** 15;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

function derive(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
): Promise<Buffer> {
  // scrypt needs 128 * N * r bytes; leave headroom over that.
  const options: ScryptOptions = { N: n, r, p, maxmem: 128 * n * r * 2 };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(plain, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

// False for a wrong password and for any malformed stored value; never throws.
export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  try {
    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;
    const [, n, r, p, salt, hash] = parts;
    const params = [n, r, p].map(Number);
    if (params.some((value) => !Number.isInteger(value) || value < 1)) return false;
    const expected = Buffer.from(hash!, "base64url");
    if (expected.length !== KEY_LENGTH) return false;
    const key = await derive(
      plain,
      Buffer.from(salt!, "base64url"),
      params[0]!,
      params[1]!,
      params[2]!,
    );
    return timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}

// A real hash of a throwaway value. Checking a candidate against it costs the
// same as a real check, so an unknown email takes as long as a wrong password.
let dummy: Promise<string> | undefined;
export async function verifyAgainstDummy(plain: string): Promise<null> {
  dummy ??= hashPassword(randomBytes(16).toString("hex"));
  await verifyPassword(plain, await dummy);
  return null;
}

// A hash nobody can match, for an invited admin who has not set a password.
export function unusablePasswordHash(): string {
  return `locked$${randomBytes(32).toString("base64url")}`;
}
