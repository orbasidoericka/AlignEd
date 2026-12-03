// Copyright (c) 2026 EdTech. All rights reserved.

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/admin/reset-actions", () => ({ requestReset: vi.fn() }));

import { ForgotPasswordForm } from "./forgot-password-form";

function submit(email: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "Send link" }));
}

describe("ForgotPasswordForm", () => {
  it("removes the email field and button after an error", async () => {
    const action = vi.fn(async () => ({ error: "This email does not exist in our records." }));
    render(<ForgotPasswordForm action={action} />);
    submit("nobody@example.com");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This email does not exist in our records.",
    );
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.queryByRole("button", { name: /send link/i })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("shows the sent message and no field after success", async () => {
    const action = vi.fn(async () => ({ sent: true as const }));
    render(<ForgotPasswordForm action={action} />);
    submit("ana@example.com");

    expect(await screen.findByRole("status")).toHaveTextContent("on its way");
    expect(screen.queryByLabelText("Email")).toBeNull();
  });
});
