// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import { ADMIN_SESSION_MS, parseSession, signSession } from "./session-token";

const SECRET = "k3J9xQ2mP7vR4tW8k3J9xQ2mP7vR4tW8";
const NOW = 1_800_000_000_000;
const CLAIMS = { adminId: "0b6e8a52-3a5f-4c0e-9f6a-6a1b2c3d4e5f", version: 3 };

describe("admin session token", () => {
  const value = signSession(CLAIMS, NOW, SECRET);

  it("round-trips until it expires", () => {
    expect(parseSession(value, NOW, SECRET)).toEqual(CLAIMS);
    expect(parseSession(value, NOW + ADMIN_SESSION_MS - 1, SECRET)).toEqual(CLAIMS);
    expect(parseSession(value, NOW + ADMIN_SESSION_MS, SECRET)).toBeNull();
  });

  it("rejects an edited id, expiry, version or signature", () => {
    const [a, b, c, d] = [value.slice(0, 36), ...value.slice(37).split(".")];
    const flipped = d!.slice(0, -1) + (d!.endsWith("A") ? "B" : "A");
    const other = "1b6e8a52-3a5f-4c0e-9f6a-6a1b2c3d4e5f";
    expect(parseSession(`${other}.${b}.${c}.${d}`, NOW, SECRET)).toBeNull();
    expect(parseSession(`${a}.${Number(b) + 1000}.${c}.${d}`, NOW, SECRET)).toBeNull();
    expect(parseSession(`${a}.${b}.${Number(c) + 1}.${d}`, NOW, SECRET)).toBeNull();
    expect(parseSession(`${a}.${b}.${c}.${flipped}`, NOW, SECRET)).toBeNull();
  });

  it("rejects a session claiming to last longer than any issued", () => {
    const far = signSession(CLAIMS, NOW + ADMIN_SESSION_MS, SECRET);
    expect(parseSession(far, NOW, SECRET)).toBeNull();
  });

  it("rejects a different secret", () => {
    expect(parseSession(value, NOW, `${SECRET}x`)).toBeNull();
  });

  it("fails closed without a usable secret, and rejects garbage", () => {
    expect(parseSession(value, NOW, undefined)).toBeNull();
    expect(parseSession(value, NOW, "short")).toBeNull();
    expect(() => signSession(CLAIMS, NOW, "short")).toThrow();
    for (const bad of [undefined, "", "abc", "1.2.3.4", `${CLAIMS.adminId}.${NOW}.1.`]) {
      expect(parseSession(bad, NOW, SECRET)).toBeNull();
    }
  });
});
