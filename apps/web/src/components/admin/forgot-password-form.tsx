// Copyright (c) 2026 EdTech. All rights reserved.

"use client";

import { useActionState, useId } from "react";
import Link from "next/link";
import { MailQuestion } from "lucide-react";

import { requestReset, type RequestResetState } from "@/app/admin/reset-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Ask for a set-password link (PRD FR-10). An email that is not an admin's
// gets an error and the email field disappears.

export function ForgotPasswordForm({
  action = requestReset,
}: {
  action?: (state: RequestResetState, formData: FormData) => Promise<RequestResetState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const id = useId();
  const errorId = `${id}-error`;
  const error = state && "error" in state ? state.error : null;
  const sent = state && "sent" in state;

  return (
    <form
      action={formAction}
      className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-bento sm:p-8"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <MailQuestion className="size-5" aria-hidden />
        </span>
        <h1 className="font-heading text-xl font-bold text-foreground">Forgot password</h1>
      </div>

      {sent ? (
        <p role="status" className="text-sm text-foreground">
          A link to choose a new password is on its way. It works once and expires in 30
          minutes.
        </p>
      ) : error ? (
        // After an error the email field is gone, so the form cannot be used to
        // guess one address after another. Reloading brings it back; the server
        // limits are what actually stop guessing.
        <p id={errorId} role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Enter your admin email and we will send a link to choose a new password.
          </p>
          <div className="flex flex-col gap-2">
            <label htmlFor={id} className="text-sm font-semibold text-foreground">
              Email
            </label>
            <Input
              id={id}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              autoFocus
              disabled={pending}
              className="h-11 rounded-xl text-base"
            />
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={pending}
            className="h-11 rounded-full text-base font-bold hover:bg-primary/85"
          >
            {pending ? "Sending…" : "Send link"}
          </Button>
        </>
      )}

      <Link
        href="/admin"
        className="self-center rounded-md text-sm font-semibold text-primary-strong underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Back to sign in
      </Link>
    </form>
  );
}
