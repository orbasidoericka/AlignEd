// Copyright (c) 2026 EdTech. All rights reserved.

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { CAREER_LOOK_TEXT_FIL } from "./looks-fil";

// PRD FR-11.2: the career look photo is never sent with the results email, so
// the dialog must not say it is, in either language.
describe("career look dialog copy", () => {
  it("does not promise an emailed photo", () => {
    const dialog = readFileSync(
      path.resolve(
        __dirname,
        "../../components/career-look/career-look-dialog.tsx",
      ),
      "utf8",
    );
    expect(dialog).not.toMatch(/added to your results email/i);
    expect(CAREER_LOOK_TEXT_FIL.dialogDescription).not.toMatch(/email/i);
  });
});
