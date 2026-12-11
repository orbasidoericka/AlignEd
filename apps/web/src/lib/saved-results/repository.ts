// Copyright (c) 2026 EdTech. All rights reserved.

import type { SupabaseClient } from "@supabase/supabase-js";

import { TRAIT_ORDER } from "@/lib/riasec/scoring";
import type { ScoredResults } from "@/lib/riasec/validate-results";
import {
  isShsStrand,
  type GradeLevel,
  type ShsStrand,
} from "@/lib/riasec/types";
import type { RiasecScores } from "@/store/useAssessmentStore";

import { generateResultsId } from "./results-id";
import { interestProfile, storedCodeValue } from "@/lib/riasec/profile";

import { parseStoredCode, type StoredCode } from "./stored-code";

// Reads and writes public.saved_results (supabase/migrations/0003). Server
// only: every call needs the service role client.

const TABLE = "saved_results";

export interface SavedResult {
  resultsId: string;
  // One to three letters, or ALL / NONE / TIED when there is no ordered code.
  code: StoredCode;
  scores: RiasecScores;
  maxScore: number;
  gradeLevel: GradeLevel | null;
  strand: ShsStrand | null;
  age: number | null;
  takenOn: string; // YYYY-MM-DD
  createdAt: string; // ISO
}

// What the save route stores: the scored results plus the student's age
// and strand.
export type SaveInput = ScoredResults & {
  age: number | null;
  strand: ShsStrand | null;
};

interface Row {
  results_id: string;
  realistic: number;
  investigative: number;
  artistic: number;
  social: number;
  enterprising: number;
  conventional: number;
  max_score: number;
  holland_code: string;
  grade_level: GradeLevel | null;
  strand: string | null;
  age: number | null;
  taken_on: string;
  created_at: string;
}

const COLUMNS =
  "results_id, realistic, investigative, artistic, social, enterprising, conventional, max_score, holland_code, grade_level, strand, age, taken_on, created_at";

export function fromRow(row: Row): SavedResult {
  const scores = {} as RiasecScores;
  for (const trait of TRAIT_ORDER) scores[trait] = row[trait];
  return {
    resultsId: row.results_id,
    code: parseStoredCode(row.holland_code),
    scores,
    maxScore: row.max_score,
    gradeLevel: row.grade_level,
    // Migration 0010 cleared retired strand names; anything outside the
    // current list still reads as not given rather than breaking the page.
    strand: isShsStrand(row.strand) ? row.strand : null,
    age: row.age,
    takenOn: row.taken_on,
    createdAt: row.created_at,
  };
}

// Postgres unique_violation: the random ID was already taken.
const UNIQUE_VIOLATION = "23505";

export async function saveResult(
  db: SupabaseClient,
  results: SaveInput,
): Promise<string> {
  // A clash in 2^40 is very unlikely; three tries makes it a non-event.
  for (let attempt = 1; ; attempt++) {
    const resultsId = generateResultsId();
    const { error } = await db.from(TABLE).insert({
      results_id: resultsId,
      ...results.scores,
      max_score: results.maxScore,
      holland_code: storedCodeValue(
        interestProfile(results.scores, results.maxScore),
      ),
      grade_level: results.gradeLevel,
      strand: results.strand,
      age: results.age,
      taken_on: results.takenOn,
    });
    if (!error) return resultsId;
    if (error.code !== UNIQUE_VIOLATION || attempt === 3) throw error;
  }
}

// Rows past their one-year retention. Run on admin page loads, so expired
// data is gone even without a scheduled job; reads already skip it.
export async function purgeExpired(db: SupabaseClient): Promise<void> {
  const { error } = await db
    .from(TABLE)
    .delete()
    .lte("expires_at", new Date().toISOString());
  if (error) throw error;
}

// Every saved row, newest first, for the admin export. Read a page at a
// time, since Supabase caps how many rows one request returns (1000 by
// default).
export async function listAllResults(
  db: SupabaseClient,
  pageSize = 1000,
): Promise<SavedResult[]> {
  const all: SavedResult[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await db
      .from(TABLE)
      .select(COLUMNS)
      .order("created_at", { ascending: false })
      .order("results_id")
      .range(from, from + pageSize - 1)
      .returns<Row[]>();
    if (error) throw error;
    all.push(...(data ?? []).map(fromRow));
    if ((data ?? []).length < pageSize) return all;
  }
}

export async function listResults(
  db: SupabaseClient,
  limit: number,
): Promise<{ results: SavedResult[]; total: number }> {
  const { data, error, count } = await db
    .from(TABLE)
    .select(COLUMNS, { count: "exact" })
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<Row[]>();
  if (error) throw error;
  return { results: (data ?? []).map(fromRow), total: count ?? 0 };
}
