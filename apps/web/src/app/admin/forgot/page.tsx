// Copyright (c) 2026 EdTech. All rights reserved.

import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/components/admin/forgot-password-form";
import { SignedOutShell } from "@/components/admin/signed-out-shell";

// Ask for an emailed set-password link (PRD FR-10). Needs no session.

export const metadata: Metadata = {
  title: "Forgot password",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ForgotPasswordPage() {
  return (
    <SignedOutShell>
      <ForgotPasswordForm />
    </SignedOutShell>
  );
}
