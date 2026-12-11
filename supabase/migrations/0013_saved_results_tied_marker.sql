-- Saved results: a result with no ordered code is stored as 'TIED'. This is
-- the result where types share a score across the top three places (a tie
-- inside a settled top three, four or more types competing for the top three,
-- or all six types equal from 1 to 6). The student is shown those types as
-- tied and no Holland Code is made up (PRD FR-4.2), so the admin page counts
-- them apart and leaves them out of "Most common codes" and "Strongest
-- interest area".
--
-- Existing rows keep what they hold: they record what the student was shown
-- when they saved. 'ALL' and 'NONE' from 0011 stay.
--
-- The app derives the value from the scores on the server
-- (apps/web/src/lib/riasec/profile.ts, storedCodeValue); change both
-- together. Run this before deploying the app version that saves 'TIED'.

alter table public.saved_results
  drop constraint if exists saved_results_holland_code_check;

alter table public.saved_results
  add constraint saved_results_holland_code_check
  check (
    holland_code ~ '^[RIASEC]{1,3}$'
    or holland_code in ('ALL', 'NONE', 'TIED')
  );
