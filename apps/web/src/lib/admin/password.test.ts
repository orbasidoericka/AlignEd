// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import {
  hashPassword,
  unusablePasswordHash,
  validateNewPassword,
  verifyAgainstDummy,
  verifyPassword,
} from "./password";

describe("hashPassword / verifyPassword", () => {
  it("accepts the right password and rejects others", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batterx", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it("salts: the same password hashes differently each time", async () => {
    expect(await hashPassword("same password here")).not.toBe(
      await hashPassword("same password here"),
    );
  });

  it("returns false for malformed or unusable stored values", async () => {
    for (const stored of ["", "nope", "scrypt$1$2$3", "scrypt$x$8$1$aa$bb", unusablePasswordHash()]) {
      expect(await verifyPassword("anything", stored)).toBe(false);
    }
  });

  it("the dummy check never passes", async () => {
    expect(await verifyAgainstDummy("anything")).toBeNull();
  });
});

describe("validateNewPassword", () => {
  it("enforces 12 to 128 characters", () => {
    expect(validateNewPassword("a".repeat(11))).not.toBeNull();
    expect(validateNewPassword("a".repeat(12))).toBeNull();
    expect(validateNewPassword("a".repeat(128))).toBeNull();
    expect(validateNewPassword("a".repeat(129))).not.toBeNull();
  });
});
