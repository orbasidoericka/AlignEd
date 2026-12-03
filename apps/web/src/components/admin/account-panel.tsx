// Copyright (c) 2026 EdTech. All rights reserved.

"use client";

import { useActionState, useId } from "react";

import { changePassword, type ChangePasswordState } from "@/app/admin/account-actions";
import { PasswordField } from "@/components/admin/password-field";
import { Button } from "@/components/ui/button";
import { MIN_ACCOUNT_PASSWORD_LENGTH } from "@/lib/admin/password-rules";

// Change password for the signed-in admin (PRD FR-10). Everyone else signed
// in as this admin is signed out; this browser stays signed in.

export function AccountPanel({
  email,
  action = changePassword,
}: {
  email: string;
  action?: (state: ChangePasswordState, formData: FormData) => Promise<ChangePasswordState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const errorId = `${useId()}-error`;
  const error = state && "error" in state ? state.error : null;
  const done = state && "done" in state;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Signed in as <span className="font-semibold text-foreground">{email}</span>.
      </p>
      <PasswordField
        label="Current password"
        name="current"
        autoComplete="current-password"
        disabled={pending}
        invalid={!!error}
        describedBy={error ? errorId : undefined}
      />
      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        hint={`At least ${MIN_ACCOUNT_PASSWORD_LENGTH} characters.`}
        minLength={MIN_ACCOUNT_PASSWORD_LENGTH}
        disabled={pending}
        invalid={!!error}
        describedBy={error ? errorId : undefined}
      />
      <PasswordField
        label="Confirm new password"
        name="confirm"
        autoComplete="new-password"
        disabled={pending}
        invalid={!!error}
        describedBy={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="text-sm font-semibold text-foreground">
          Password changed. Other devices were signed out.
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="h-11 self-start rounded-full px-6 font-bold hover:bg-primary/85"
      >
        {pending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
