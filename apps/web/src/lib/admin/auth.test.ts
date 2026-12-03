// Copyright (c) 2026 EdTech. All rights reserved.

import { beforeEach, describe, expect, it, vi } from "vitest";

import { hashPassword } from "./password";

const repo = vi.hoisted(() => ({
  bootstrapFirstAdmin: vi.fn(),
  clearFailures: vi.fn(),
  countAdmins: vi.fn(),
  findAdminByEmail: vi.fn(),
  recordFailure: vi.fn(),
}));
vi.mock("./repository", () => repo);

import { authenticate, tryBootstrap } from "./auth";

const PASSWORD = "a long enough password";

async function admin(over: Record<string, unknown> = {}) {
  return {
    id: "id-1",
    email: "ana@example.com",
    passwordHash: await hashPassword(PASSWORD),
    sessionVersion: 2,
    failedAttempts: 0,
    lockedUntil: null,
    ...over,
  };
}

beforeEach(() => {
  Object.values(repo).forEach((fn) => fn.mockReset());
});

describe("authenticate", () => {
  it("signs in with the right email and password", async () => {
    repo.findAdminByEmail.mockResolvedValue(await admin());
    expect(await authenticate(" Ana@Example.com ", PASSWORD)).toEqual({
      id: "id-1",
      sessionVersion: 2,
    });
    expect(repo.findAdminByEmail).toHaveBeenCalledWith("ana@example.com");
    expect(repo.clearFailures).toHaveBeenCalled();
  });

  it("counts a wrong password", async () => {
    repo.findAdminByEmail.mockResolvedValue(await admin());
    expect(await authenticate("ana@example.com", "wrong password!!")).toBeNull();
    expect(repo.recordFailure).toHaveBeenCalled();
  });

  it("refuses an unknown or malformed email", async () => {
    repo.findAdminByEmail.mockResolvedValue(null);
    expect(await authenticate("nobody@example.com", PASSWORD)).toBeNull();
    expect(await authenticate("not an email", PASSWORD)).toBeNull();
  });

  it("refuses a locked account even with the right password", async () => {
    repo.findAdminByEmail.mockResolvedValue(
      await admin({ lockedUntil: new Date(Date.now() + 60_000) }),
    );
    expect(await authenticate("ana@example.com", PASSWORD)).toBeNull();
    expect(repo.recordFailure).not.toHaveBeenCalled();
  });

  it("refuses an invited admin who has not set a password", async () => {
    repo.findAdminByEmail.mockResolvedValue(await admin({ passwordHash: "locked$abc" }));
    expect(await authenticate("ana@example.com", PASSWORD)).toBeNull();
  });
});

describe("tryBootstrap", () => {
  const BOOT = "bootstrap-password-123";

  beforeEach(() => {
    vi.stubEnv("GMAIL_USER", "aligned@gmail.com");
    vi.stubEnv("ADMIN_PASSWORD", BOOT);
    repo.countAdmins.mockResolvedValue(0);
    repo.bootstrapFirstAdmin.mockResolvedValue("new-id");
  });

  it("creates the first admin from GMAIL_USER and ADMIN_PASSWORD", async () => {
    expect(await tryBootstrap("Aligned@gmail.com", BOOT)).toEqual({
      id: "new-id",
      sessionVersion: 1,
    });
    expect(repo.bootstrapFirstAdmin).toHaveBeenCalledWith(
      "aligned@gmail.com",
      expect.stringMatching(/^scrypt\$/),
    );
  });

  it("refuses a wrong email or password", async () => {
    expect(await tryBootstrap("other@gmail.com", BOOT)).toBeNull();
    expect(await tryBootstrap("aligned@gmail.com", "wrong")).toBeNull();
    expect(repo.bootstrapFirstAdmin).not.toHaveBeenCalled();
  });

  it("is ignored once an admin exists", async () => {
    repo.countAdmins.mockResolvedValue(1);
    expect(await tryBootstrap("aligned@gmail.com", BOOT)).toBeNull();
    expect(repo.bootstrapFirstAdmin).not.toHaveBeenCalled();
  });

  it("stays off when the env is unset or weak", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "short");
    expect(await tryBootstrap("aligned@gmail.com", "short")).toBeNull();
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(await tryBootstrap("aligned@gmail.com", "")).toBeNull();
  });

  it("treats a lost race as a failed sign-in", async () => {
    repo.bootstrapFirstAdmin.mockResolvedValue(null);
    expect(await tryBootstrap("aligned@gmail.com", BOOT)).toBeNull();
  });
});
