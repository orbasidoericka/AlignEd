-- Saved results: the all-Yes and all-No answer sets no longer get a Holland
-- Code. A student who answers Yes to all 42 statements (every trait at
-- max_score) is stored as 'ALL'; one who answers No to all 42 (every trait 0)
-- as 'NONE'. Every other result keeps its three letters.
--
-- Existing rows with those scores were saved as the tie-break code RIA; they
-- are moved to the markers so the admin totals agree with what the student
-- was shown from now on.
--
-- The app derives the marker in apps/web/src/lib/saved-results/stored-code.ts;
-- change both together. Run this before deploying the app version that
-- sends the markers.

alter table public.saved_results
  drop constraint if exists saved_results_holland_code_check;

update public.saved_results
  set holland_code = 'ALL'
  where max_score > 0
    and realistic = max_score
    and investigative = max_score
    and artistic = max_score
    and social = max_score
    and enterprising = max_score
    and conventional = max_score;

update public.saved_results
  set holland_code = 'NONE'
  where realistic = 0
    and investigative = 0
    and artistic = 0
    and social = 0
    and enterprising = 0
    and conventional = 0;

alter table public.saved_results
  add constraint saved_results_holland_code_check check (
    holland_code ~ '^[RIASEC]{3}$' or holland_code in ('ALL', 'NONE')
  );
