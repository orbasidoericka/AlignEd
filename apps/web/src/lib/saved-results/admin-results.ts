// Copyright (c) 2026 EdTech. All rights reserved.

import { unstable_cache } from "next/cache";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { listResults, type SavedResult } from "./repository";

// The admin dashboard's one database read, cached. The page filters by period
// and grade in memory, so every filter change used to re-run the same query
// (the newest rows plus an exact count) just to throw most of it away. Now the
// rows are read once and each period or grade switch reuses them.
//
// cacheComponents is off, so this is unstable_cache, like the landing tally.
// Fresh enough for a stats page: the save route expires the tag at once after
// every new result, and the entry also lapses after a minute (which also lets
// rows that just passed their expiry drop out). A failed read throws and is
// not cached, so the page shows its error notice and the next load retries.
//
// Only ever called after the admin session check: the cache is server side and
// keyed by limit alone, so it must never be reachable without one.
export const SAVED_RESULTS_TAG = "saved-results";

const REVALIDATE_SECONDS = 60;

export const loadAdminResults = unstable_cache(
  async (limit: number): Promise<{ results: SavedResult[]; total: number }> => {
    const db = createSupabaseAdminClient();
    if (!db) throw new Error("Supabase is not configured");
    return listResults(db, limit);
  },
  ["admin-saved-results"],
  { revalidate: REVALIDATE_SECONDS, tags: [SAVED_RESULTS_TAG] },
);
