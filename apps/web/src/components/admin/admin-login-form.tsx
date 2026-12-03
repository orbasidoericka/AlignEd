// Copyright (c) 2026 EdTech. All rights reserved.

"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";

import { signIn, type SignInState } from "@/app/admin/actions";
import { PasswordField } from "@/components/admin/password-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// The admin page's sign-in (PRD FR-10): email and password. `notice` shows a
// plain line above the form, e.g. after a password reset.

export function AdminLoginForm({
  action = signIn,
  notice,
}: {
  action?: (state: SignInState, formData: FormData) => Promise<SignInState>;
  notice?: string | undefined;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const password = useRef<HTMLInputElement>(null);
  const id = useId();
  const errorId = `${id}-error`;

  // After a wrong try, put the cursor back so the next one is quick.
  useEffect(() => {
    if (state?.error) password.current?.select();
  }, [state]);

  return (
    <form
      action={formAction}
      className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-bento sm:p-8"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <LockKeyhole className="size-5" aria-hidden />
        </span>
        {/* The page's only heading while signed out. */}
        <h1 className="font-heading text-xl font-bold text-foreground">
          Admin sign in
        </h1>
      </div>

      {notice && (
        <p role="status" className="text-sm font-semibold text-foreground">
          {notice}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-email`} className="text-sm font-semibold text-foreground">
          Email
        </label>
        <Input
          id={`${id}-email`}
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
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? errorId : undefined}
          className="h-11 rounded-xl text-base"
        />
      </div>

      <div className="flex flex-col gap-2">
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          disabled={pending}
          invalid={!!state?.error}
          describedBy={state?.error ? errorId : undefined}
          inputRef={password}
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
        {pending ? "Signing in…" : "Sign in"}
      </Button>

      <Link
        href="/admin/forgot"
        className="self-center rounded-md text-sm font-semibold text-primary-strong underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Forgot password?
      </Link>
    </form>
  );
}
