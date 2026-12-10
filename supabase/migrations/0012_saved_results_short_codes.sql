-- Saved results: a Holland Code holds only types that got at least one Yes.
-- A student whose Yes answers fall in just one or two types gets a one- or
-- two-letter code (e.g. 'R' or 'RS'); zero-score types are no longer added
-- to fill three letters. The all-Yes / all-No markers ('ALL' / 'NONE') from
-- 0011 stay.
--
-- Existing rows keep their stored three letters: they record what the student
-- was shown when they saved.
--
-- The app validates the same rule in
-- apps/web/src/lib/riasec/validate-results.ts; change both together. Run this
-- before deploying the app version that sends short codes.

alter table public.saved_results
  drop constraint if exists saved_results_holland_code_check;

alter table public.saved_results
  add constraint saved_results_holland_code_check
  check (holland_code ~ '^[RIASEC]{1,3}$' or holland_code in ('ALL', 'NONE'));
