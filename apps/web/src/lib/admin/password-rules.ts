// Copyright (c) 2026 EdTech. All rights reserved.

// Password rules with no Node imports, so forms can show them too.

export const MIN_ACCOUNT_PASSWORD_LENGTH = 12;
export const MAX_ACCOUNT_PASSWORD_LENGTH = 128;

// A message for the form, or null when the password is acceptable.
export function validateNewPassword(plain: string): string | null {
  if (plain.length < MIN_ACCOUNT_PASSWORD_LENGTH) {
    return `Use at least ${MIN_ACCOUNT_PASSWORD_LENGTH} characters.`;
  }
  if (plain.length > MAX_ACCOUNT_PASSWORD_LENGTH) {
    return `Use at most ${MAX_ACCOUNT_PASSWORD_LENGTH} characters.`;
  }
  return null;
}
