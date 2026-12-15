// Copyright (c) 2026 EdTech. All rights reserved.

import { afterEach, describe, expect, it } from "vitest";

import {
  flagIncompleteResults,
  incompleteResultsMessage,
  INCOMPLETE_RESULTS_FLAG,
  takeIncompleteResultsFlag,
} from "./incomplete-results-notice";

describe("incomplete results notice", () => {
  afterEach(() => window.sessionStorage.clear());

  it("says how many statements are left before results appear", () => {
    expect(incompleteResultsMessage(3, 42)).toBe(
      "3 statements are still open. Answer them to see your results.",
    );
    expect(incompleteResultsMessage(1, 42)).toBe(
      "1 statement is still open. Answer it to see your results.",
    );
    expect(incompleteResultsMessage(42, 42)).toBe(
      "Your results appear once you answer all 42 statements.",
    );
  });

  it("never calls an incomplete attempt invalid", () => {
    for (let n = 1; n <= 42; n++) {
      expect(incompleteResultsMessage(n, 42)).not.toMatch(/invalid|error|fail/i);
    }
  });

  it("shows once per redirect", () => {
    expect(takeIncompleteResultsFlag()).toBe(false);
    flagIncompleteResults();
    expect(window.sessionStorage.getItem(INCOMPLETE_RESULTS_FLAG)).toBe("1");
    expect(takeIncompleteResultsFlag()).toBe(true);
    expect(takeIncompleteResultsFlag()).toBe(false);
  });
});
