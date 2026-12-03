// @vitest-environment node
// Copyright (c) 2026 EdTech. All rights reserved.

import { beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();
vi.mock("nodemailer", () => ({
  default: { createTransport: vi.fn(() => ({ sendMail })) },
}));

import { buildAdminEmail, buildSetPasswordLink, sendAdminEmail } from "./reset-email";

beforeEach(() => {
  sendMail.mockReset().mockResolvedValue({});
  vi.stubEnv("GMAIL_USER", "aligned@gmail.com");
  vi.stubEnv("GMAIL_APP_PASSWORD", "abcd efgh ijkl mnop");
  vi.stubEnv("ADMIN_BASE_URL", "https://aligned.example.ph/some/path");
});

describe("admin set-password email", () => {
  it("builds the link from ADMIN_BASE_URL's origin", () => {
    expect(buildSetPasswordLink("tok_en-1")).toBe(
      "https://aligned.example.ph/admin/reset?token=tok_en-1",
    );
    vi.stubEnv("ADMIN_BASE_URL", "");
    expect(buildSetPasswordLink("x")).toBeNull();
  });

  it("differs between reset and invite, with no em dashes", () => {
    const reset = buildAdminEmail("reset", "https://x/y");
    const invite = buildAdminEmail("invite", "https://x/y");
    expect(reset.subject).not.toBe(invite.subject);
    for (const part of [reset, invite]) {
      expect(part.text).toContain("https://x/y");
      expect(`${part.subject}${part.text}${part.html}`).not.toContain("—");
    }
  });

  it("sends to the admin and reports success", async () => {
    expect(await sendAdminEmail("ana@example.com", "reset", "tok")).toBe(true);
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({ to: "ana@example.com" });
  });

  it("never throws: a Gmail failure or missing setting returns false", async () => {
    sendMail.mockRejectedValue(Object.assign(new Error("x"), { code: "EAUTH" }));
    expect(await sendAdminEmail("ana@example.com", "reset", "tok")).toBe(false);
    vi.stubEnv("ADMIN_BASE_URL", "");
    expect(await sendAdminEmail("ana@example.com", "reset", "tok")).toBe(false);
  });
});
