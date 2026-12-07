-- Saved results: switch strand to the strengthened SHS curriculum. A student
-- now picks a track (Academic or Tech-Pro) and then one cluster or
-- specialization under it. Only that strand is stored; its track is derived
-- in the app (each strand belongs to exactly one track), so no new column.
--
-- The old list (ABM, STEM, HUMSS, GAS, Arts and Design, Sports, AFA, HE, IA,
-- ICT, Others) has no clean one-to-one match with the new one, so existing
-- strands are cleared to null and those rows read as "not given".
--
-- The allowed values mirror SHS_STRANDS in apps/web/src/lib/riasec/types.ts;
-- change both together. Run this before deploying the app version that
-- sends the new values.

alter table public.saved_results
  drop constraint if exists saved_results_strand_check;

update public.saved_results
  set strand = null
  where strand is not null;

alter table public.saved_results
  add constraint saved_results_strand_check check (strand in (
    -- Academic
    'Arts, Social Science, and Humanities Cluster',
    'Business and Entrepreneurship Cluster',
    'Science, Technology, Engineering, and Mathematics Cluster',
    'Sports, Health, and Wellness Cluster',
    'Field Experience',
    -- Tech-Pro
    'Aesthetic, Wellness, and Human Care',
    'Agri-Fishery Business and Food Innovation',
    'Artisanry and Creative Enterprise',
    'Automotive and Small Engine Technologies',
    'Construction and Building Technology',
    'Creative Arts and Design Technology',
    'Hospitality and Tourism',
    'ICT Support and Computer Programming Technologies',
    'Industrial Technologies',
    'Maritime'
  ));
