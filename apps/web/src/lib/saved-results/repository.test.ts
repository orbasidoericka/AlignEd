// Copyright (c) 2026 EdTech. All rights reserved.

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { listResults, saveResult } from "./repository";

describe("listResults", () => {
  it("skips expired rows, because the purge now runs after the page is sent", async () => {
    const query = {
      select: vi.fn(() => query),
      gt: vi.fn(() => query),
      order: vi.fn(() => query),
      limit: vi.fn(() => query),
      returns: vi.fn(async () => ({ data: [], error: null, count: 0 })),
    };
    const db = { from: () => query } as unknown as SupabaseClient;

    await expect(listResults(db, 10)).resolves.toEqual({ results: [], total: 0 });
    expect(query.gt).toHaveBeenCalledWith("expires_at", expect.any(String));
  });
});

describe("saveResult", () => {
  const scoresOf = (
    r: number,
    i: number,
    a: number,
    s: number,
    e: number,
    c: number,
  ) => ({
    realistic: r,
    investigative: i,
    artistic: a,
    social: s,
    enterprising: e,
    conventional: c,
  });

  async function savedCode(scores: ReturnType<typeof scoresOf>) {
    const insert = vi.fn(async () => ({ error: null }));
    const db = { from: () => ({ insert }) } as unknown as SupabaseClient;
    await saveResult(db, {
      gradeLevel: "11",
      scores,
      maxScore: 7,
      takenOn: "2026-09-30",
      age: 16,
      strand: null,
    });
    return (insert.mock.calls[0] as unknown as [{ holland_code: string }])[0]
      .holland_code;
  }

  it("works the stored code out from the scores alone", async () => {
    expect(await savedCode(scoresOf(5, 7, 4, 0, 0, 0))).toBe("IRA");
    expect(await savedCode(scoresOf(3, 0, 0, 2, 0, 0))).toBe("RS");
    expect(await savedCode(scoresOf(7, 7, 7, 7, 7, 7))).toBe("ALL");
    expect(await savedCode(scoresOf(0, 0, 0, 0, 0, 0))).toBe("NONE");
  });

  it("stores TIED, never a made-up code, when scores tie across the top three", async () => {
    expect(await savedCode(scoresOf(7, 5, 5, 3, 2, 1))).toBe("TIED");
    expect(await savedCode(scoresOf(7, 6, 5, 5, 2, 1))).toBe("TIED");
    expect(await savedCode(scoresOf(4, 4, 4, 4, 4, 4))).toBe("TIED");
  });
});
