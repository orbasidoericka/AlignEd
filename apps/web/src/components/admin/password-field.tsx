// Copyright (c) 2026 EdTech. All rights reserved.

"use client";

import { useId, useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// A labelled password input with a show/hide toggle, shared by every admin
// form that takes a password.

export function PasswordField({
  label,
  name,
  autoComplete,
  disabled,
  autoFocus,
  invalid,
  describedBy,
  hint,
  minLength,
  inputRef,
}: {
  label: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  disabled?: boolean;
  autoFocus?: boolean;
  invalid?: boolean;
  describedBy?: string | undefined;
  hint?: string;
  minLength?: number;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
      </label>
      <div className="relative">
        <Input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={minLength}
          autoFocus={autoFocus}
          disabled={disabled}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={
            [describedBy, hint ? hintId : undefined].filter(Boolean).join(" ") || undefined
          }
          className="h-11 rounded-xl pr-12 text-base"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          className="absolute top-1 right-1 rounded-lg"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          disabled={disabled}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </Button>
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
