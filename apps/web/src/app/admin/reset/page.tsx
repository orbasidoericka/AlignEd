// Copyright (c) 2026 EdTech. All rights reserved.

import type { Metadata } from "next";
import Link from "next/link";
import { LinkIcon } from "lucide-react";

import { ResetPasswordForm } from "@/components/admin/reset-password-form";
import { SignedOutShell } from "@/components/admin/signed-out-shell";
import { peekResetToken } from "@/lib/admin/repository";

// The page an emailed set-password link opens (PRD FR-10). The token is in
// the URL, so the page is noindex and sends no referrer. A dead link, a
// missing one and a database error all show the same message.

export const metadata: Metadata = {
  title: "Choose a password",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const raw = typeof token === "string" ? token : "";
  let valid = false;
  try {
    valid = raw !== "" && (await peekResetToken(raw));
  } catch (error) {
    console.error("admin: could not check a reset link:", error);
  }

  return (
    <SignedOutShell>
      {valid ? (
        <ResetPasswordForm token={raw} />
      ) : (
        <div className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-bento sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <LinkIcon className="size-5" aria-hidden />
            </span>
            <h1 className="font-heading text-xl font-bold text-foreground">Link not valid</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            This link has expired or was already used. Ask for a new one.
          </p>
          <Link
            href="/admin/forgot"
            className="self-start rounded-md text-sm font-semibold text-primary-strong underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Send a new link
          </Link>
        </div>
      )}
    </SignedOutShell>
  );
}
