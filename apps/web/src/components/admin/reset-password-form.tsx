// Copyright (c) 2026 EdTech. All rights reserved.

"use client";

import { useActionState, useId } from "react";
import { KeyRound } from "lucide-react";

import { resetPassword, type ResetPasswordState } from "@/app/admin/reset-actions";
import { PasswordField } from "@/components/admin/password-field";
import { Button } from "@/components/ui/button";
import { MIN_ACCOUNT_PASSWORD_LENGTH } from "@/lib/admin/password-rules";

// Choose a password from an emailed link (reset or invite, PRD FR-10). The
// token rides in a hidden field; it is checked again on submit.

export function ResetPasswordForm({
  token,
  action = resetPassword,
}: {
  token: string;
  action?: (state: ResetPasswordState, formData: FormData) => Promise<ResetPasswordState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const errorId = `${useId()}-error`;

  return (
    <form
      action={formAction}
      className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-bento sm:p-8"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <h1 className="font-heading text-xl font-bold text-foreground">Choose a password</h1>
      </div>

      <input type="hidden" name="token" value={token} />

      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        hint={`At least ${MIN_ACCOUNT_PASSWORD_LENGTH} characters.`}
        minLength={MIN_ACCOUNT_PASSWORD_LENGTH}
        autoFocus
        disabled={pending}
        invalid={!!state?.error}
        describedBy={state?.error ? errorId : undefined}
      />
      <div className="flex flex-col gap-2">
        <PasswordField
          label="Confirm new password"
          name="confirm"
          autoComplete="new-password"
          disabled={pending}
          invalid={!!state?.error}
          describedBy={state?.error ? errorId : undefined}
        />
        {state?.error && (
          <p id={errorId} role="alert" className="text-sm font-semibold text-destructive">
            {state.error}
          </p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="h-11 rounded-full text-base font-bold hover:bg-primary/85"
      >
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
