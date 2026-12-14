<!-- Copyright (c) 2026 EdTech. All rights reserved. -->

# AlignEd — Backend

Server routes, data, secrets, and privacy controls. Client code lives in `FRONTEND.md`. Privacy limits come from the PRD (no accounts, no PII at rest, RA 10173) and override convenience.

## API routes (`apps/web/src/app/api`)

| Route | Method | Does | Limits |
| :--- | :--- | :--- | :--- |
| `/api/results` | POST | Save a finished result (six scores, code, grade, strand, age, date), then bump the `tests_taken` site counter and mark the landing tally stale (`revalidateTag`). Returns a results ID (`ALGN-XXXX-XXXX`), kept in the client store only (not printed in the PDF); no route exposes a lookup or delete by ID, and the client has no UI for either. A counter failure is logged and never fails the save. | 200 / hour per network |
| `/api/send-results` | POST | Email the encrypted results PDF, and nothing else, via Gmail SMTP (nodemailer), then discard the address. A `photo` or `results.tieOrder` field from an older page is ignored. The PDF and its password are derived from the scores alone (tied results end in `TIED`). | 3 per address per rolling day, 20 per network per rolling hour (salted hashes) |

- Rate limiters (`lib/results-email/rate-limiter.ts`, `lib/saved-results/ip-limiter.ts`) are in-memory, keyed by salted hashes with a per-process random salt. They reset on restart and count per server instance.
- Inputs validated server-side with `lib/riasec/validate-results.ts`; email content in `lib/results-email/email-content.ts`.
- Server PDF: `lib/results-pdf/render-results-pdf.ts` (Node only; `pdfmake` is in `serverExternalPackages`).

## Admin

`/admin`: per-admin email + password accounts (PRD FR-10). Tables `admin_users` and `admin_password_resets` (migration `0009`, RLS on, no policies, service role only) hold staff data only; nothing links to students. Passwords are scrypt hashes (`lib/admin/password.ts`, N=2^15, per-password salt, `scrypt$N$r$p$salt$hash`); 12 to 128 characters (`password-rules.ts`). The form posts to the `signIn` server action (`app/admin/actions.ts`), which counts the attempt against three in-memory `createWindowLimiter`s (5 per network per 15 min, keyed by `callerKey`; 5 per hashed email per 15 min; 30 per hour overall), then runs `tryBootstrap` and `authenticate` (`lib/admin/auth.ts`). Every failure returns the same message; an unknown email or locked account still pays for a dummy scrypt check, so timing does not leak which emails exist. 10 wrong passwords in a row lock the account 15 min (`failed_attempts`, `locked_until`). **First admin:** while `admin_users` is empty, `GMAIL_USER` + `ADMIN_PASSWORD` (16+ chars) creates it through the `bootstrap_first_admin` SQL function (advisory lock, inserts only if empty); after that `ADMIN_PASSWORD` is never read. **Session:** cookie `aligned_admin` = `<adminId>.<expiry ms>.<session_version>.<HMAC-SHA256>` keyed by `ADMIN_SESSION_SECRET` (32+ chars; unset or short = nobody signs in), HttpOnly, SameSite=Strict, Secure in production, path `/admin`, 8 hours (`lib/admin/session-token.ts`). `getAdminIdentity()` (`lib/admin/session.ts`) also loads the admin row and requires the cookie's version to equal `session_version`, so a password change or removal ends sessions at once (one indexed read per admin request). `hasAdminSession()` (re-exported from `lib/saved-results/admin-session.ts`) gates the page and the export; every mutating server action starts with `requireAdmin()` because server actions are public POST endpoints. `signOut` deletes the cookie. Old `/admin/<token>` links are plain 404s. The in-memory limits are per server instance, so the DB lock, the 60 s reset-token cooldown and token entropy are the real backstops; a deliberate lock can briefly keep a known admin out (a reset clears it).

**Change password** (`app/admin/account-actions.ts`): `requireAdmin`, 5 tries per 15 min per admin, checks the current password, `setPassword` bumps `session_version`, and the cookie is re-issued so this browser stays signed in. **Reset** (`app/admin/reset-actions.ts`, pages `/admin/forgot`, `/admin/reset?token=`): `requestReset` looks the email up and answers "This email does not exist in our records." when it is not an admin's, so it can reveal which emails are admins; limits: 5 per 15 min per network, 3 per hour per email, 20 per hour overall (a limited request gets a "Too many tries" error). The token and send happen in `after()`. `createResetToken` (`lib/admin/repository.ts`) stores only the sha256 of 32 random bytes, 30 min (reset) or 48 h (invite), and refuses a second token for the same admin within 60 s. The email (`lib/admin/reset-email.ts`, shared Gmail transport `lib/mail/gmail-transport.ts`) links to `ADMIN_BASE_URL`, never a request header. `resetPassword` spends the token and sets the hash in one `consume_admin_reset` call (single use, bumps `session_version`, clears the lock, kills the admin's other tokens), then redirects to `/admin?reset=1` to sign in. The reset page is noindex, `no-referrer`, and shows one message for any bad link. **Manage admins** (`app/admin/admins-actions.ts`): `addAdmin` creates a row with an unusable hash and emails an invite link (10 per hour per admin), so nobody else sees the password; `removeAdmin` calls `remove_admin`, which refuses self and the last admin under the same lock. **Recovery** if the last admin is locked out and mail is broken: delete the `admin_users` rows in Supabase; the next sign-in with `GMAIL_USER` and `ADMIN_PASSWORD` creates the first admin again.

The session is checked before anything is sent, then the dashboard streams inside a `Suspense` boundary (unkeyed: the skeleton shows on first load only; grade and period changes keep the current dashboard up while the next renders). Its rows come from `loadAdminResults` (`lib/saved-results/admin-results.ts`): `listResults` wrapped in `unstable_cache`, 60 s revalidate, tag `SAVED_RESULTS_TAG` (`saved-results`), which `/api/results` expires with `revalidateTag(tag, { expire: 0 })` after each save (failures swallowed, never failing the save). Period and grade filter that cached set in memory, so switching them does not touch Supabase. Do not add a `loading.tsx` to this route: it would stream the page frame before the session check. `purgeExpired` runs in `after()`, once the page is sent, and `listResults` filters on `expires_at` so expired rows never show.

Filters: `?grade=11|12` and `?period=30d|3m|6m|1y|3y|5y|10y` or `?period=custom&from=YYYY-MM-DD&to=YYYY-MM-DD` (`lib/saved-results/periods.ts`: `parsePeriod`, `withinPeriod`, `adminHref`; a preset keeps rows whose `created_at` is within 30, 91, 182, 365, 1096, 1826 or 3652 days of the request; a custom range keeps whole days in Philippine time (UTC+8), both ends included, either end may be open, reversed ends are swapped, invalid dates are dropped; anything else is all time). The page narrows the loaded rows by period, then grade, before `summarize()`; with a period chosen the "Last 30 days" card becomes "In this period". The export route applies the same two filters, the sheet subtitles name them, and the file name carries them (`aligned-results-grade-11-30d-<date>.xlsx`).

`/admin/export` (same session check, 404 without it) downloads the current view as an Excel workbook, built by `lib/saved-results/export-xlsx.ts` with no library, in the classic Excel table look: blue (#4472C4) header rows with white bold text, light-blue banded rows, thin grey borders on every table cell, bold Total rows, gridlines on. Sheet 1, Summary, repeats the admin page from the same `summarize()` totals: an Overview table (saved results, each grade with its share, last 30 days, average age, most common code), then strongest interest area (trait-coloured letter cells), most common codes (top 10), track (Academic, Tech-Pro), strand (named "Track · short name", grouped by track) and age, each with Students and Share ("0%", same rounding as the page) and, except the codes, a Total row. Sheet 2, Latest results, is the admin table: Taken, Code over three trait-coloured cells, Grade, Track, Strand (short name), Age, R to C scores with the code's letters bold and the rest grey; real dates, frozen header, filters; missing values read "Not given". Styles are collected per workbook by a small `StyleSheet` class, so cells only describe how they look. The file is a hand-written zip of the OOXML parts using `node:zlib`, so the route needs the Node runtime.

## Database (Supabase Postgres)

| Migration | Contents |
| :--- | :--- |
| `0001_init.sql` | `careers`, `courses`, `course_careers` (public read), anonymous `assessments` (insert-only), `match_courses` RPC. |
| `0002_universities.sql` | University directory. **Out of scope per PRD**; slated for removal (Implementation Plan 1.2). |
| `0003_saved_results.sql` | `saved_results`: results ID, six scores, `max_score`, code, grade, date; expires after one year. RLS on with no policies, so only the service role (server routes) can touch it. |
| `0004_saved_results_age.sql` | Adds nullable `age` (10–30). |
| `0005_saved_results_strand.sql` | Adds nullable `strand`, limited to the `SHS_STRANDS` list. |
| `0006_site_counters.sql` | `site_counters` (key, value, updated_at; RLS on, no policies), seeded with `tests_taken` from the existing row count, and `increment_site_counter(p_key)`: one atomic `security definer` upsert, execute granted to the service role only. The counter only goes up, so deleting or purging a saved result never lowers the public figure. |
| `0007_saved_results_strand_others.sql` | Widens the `strand` check to also allow `'Others'`. Only the word is stored; a typed strand never reaches the server. Run it before deploying the Others option. |
| `0008_saved_results_age_no_max.sql` | Widens the `age` check to 10–99 (was 10–30). `/api/results` accepts 15–99 (`AGE_MIN` 15, `AGE_MAX` 99, the two-digit field), so there is no product maximum. |
| `0010_saved_results_strand_tracks.sql` | Replaces the `strand` check with the 15 Academic and Tech-Pro strands (mirrors `SHS_STRANDS`) and clears every existing strand to null (the old list has no clean match). No track column: the app derives the track from the strand. `fromRow` reads any value outside the list as null. Run it before deploying the track step. |
| `0013_saved_results_tied_marker.sql` | Widens the `holland_code` check to one to three letters or `ALL` / `NONE` / `TIED` (tied or unresolved profiles with no ordered code, PRD FR-4.2). Derived on the server from the scores. Run it before deploying the tie change. |
| `0012_saved_results_short_codes.sql` | Widens the `holland_code` check to one to three RIASEC letters (`^[RIASEC]{1,3}$`) or `ALL` / `NONE`: a code holds only types scored above 0 (PRD FR-4.1). Existing rows are untouched. `validateScoredResults` (shared by `/api/results` and `/api/send-results`) accepts 1-3 distinct letters. Run it before deploying the app that sends short codes. |
| `0011_saved_results_uniform_markers.sql` | Widens the `holland_code` check to three RIASEC letters **or** `ALL` / `NONE` (all 42 Yes / all 42 No, PRD FR-4.4) and moves existing all-max / all-zero rows from `RIA` to the markers. The marker is derived from the scores on the server (`lib/saved-results/stored-code.ts`, `storedCodeFor`), never taken from the client; `/api/results` and `validateScoredResults` are unchanged. Run it before deploying the app that sends markers. |

- Clients: `lib/supabase/client.ts` (anon, browser) and `lib/supabase/admin.ts` (service role, server only). Repositories: `lib/saved-results/repository.ts` and `lib/site-counters/repository.ts`.
- Landing tally: `lib/site-counters/tests-taken.ts` reads `tests_taken` through `unstable_cache` (`cacheComponents` is off in `next.config.ts`, so this is the classic caching model), revalidated every 300 s or on the `TESTS_TAKEN_TAG` tag after a save. It returns `null` when Supabase is unconfigured or the read fails, and the landing page then shows nothing.
- Reference data: `data/*.csv` → `npm run seed:build` (`scripts/build-seed.mjs`) → `supabase/seed.sql`.
- Never stored: name, nickname, school, email, photo, individual answers.

## Environment (`apps/web/.env.local`)

| Var | Scope |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | server only |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | server only (Google App Password) |
| `ADMIN_PASSWORD` | server only, ≥16 random chars; first sign-in only (with `GMAIL_USER`), ignored once any admin exists |
| `ADMIN_SESSION_SECRET` | server only, ≥32 random chars; signs the admin cookie; changing it signs everyone out |
| `ADMIN_BASE_URL` | server only, the site's public origin, used in emailed set-password links |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` | public, optional |

Server secrets never take the `NEXT_PUBLIC_` prefix.

## Security headers

Set in `apps/web/next.config.ts` for every path: `X-Frame-Options: DENY`, `nosniff`, `strict-origin-when-cross-origin`, `Permissions-Policy` with `camera=(self)` (career look) and everything else off. A strict nonce CSP is deferred to hardening, and would go in `proxy.ts`.

## Known gaps

- `assessments` table and `match_courses` RPC (`0001`) are unused; `0002_universities.sql` is out of scope. Both await a cleanup migration.
- Rate limiters are in memory: reset on restart, counted per instance. Shared store needed before multi-instance deploys.
- No strict CSP yet; no Playwright specs yet; no Supabase contract test for `saved_results` constraints vs `validate-results.ts`.

## Changelog
- 2026-12-14 · api · `/api/send-results` no longer reads `results.tieOrder` (ignored if an older page sends it); the emailed PDF password for a tied result ends in `TIED`, and the email hint reads "your code letters, or TIED, ALL or NONE". Saved row unchanged (`TIED`). · PRD FR-4.2, FR-7.3, FR-8.3.
- 2026-12-13 · api · `/api/send-results` accepts an optional `results.tieOrder` (validated in `email-content.ts`) and passes it to `renderResultsPdf` and the password; `/api/results` and the saved row are unchanged (still `TIED`). · PRD FR-4.2 optional tie arranging.
- 2026-12-11 · database · Migration `0013_saved_results_tied_marker`: `holland_code` also allows `TIED` (tied, unresolved and undifferentiated results have no ordered code). The server derives the stored value from the scores with `interestProfile` and ignores any browser-sent `code` (`/api/results`, `/api/send-results`); the PDF password is nickname + letters shown. Admin shows "Tied (no code)", a Tied results count, and leaves `TIED` out of Most common codes. Run it before deploying. · PRD FR-9.1.
- 2026-12-10 · database · Migration `0012_saved_results_short_codes`: `holland_code` accepts 1-3 letters; `validateScoredResults` accepts 1-3 distinct letters (4 letters, repeats or empty rejected); stored-code parsing, admin labels/chips and the Excel export handle short codes; PDF password is nickname + however many letters; email hint says "the letters of your RIASEC code". · PRD FR-4.1, E3b.
- 2026-12-10 · database · Migration `0011_saved_results_uniform_markers`: `holland_code` accepts `ALL` / `NONE`, backfills all-max / all-zero rows; `saveResult` derives the marker from scores (`stored-code.ts`); summary leaves markers out of the strongest-letter totals and ranks them as "All Yes" / "All No"; admin shows a neutral pill; Excel writes the label across the three code cells (merged) with all / no scores bold; `/api/send-results` password and email hint follow FR-7.3. · PRD FR-4.4: no code for all-Yes / all-No.
- 2026-12-07 · database · Migration `0010_saved_results_strand_tracks` limits `saved_results.strand` to the new Academic and Tech-Pro strands and nulls old values; `parseStrand` rejects the retired list and "Others"; Excel Summary adds a Track table and groups strands by track, Latest results gains a Track column. · Strengthened SHS curriculum; old strands do not map one-to-one.
- 2026-12-03 · admin · `requestReset` returns "This email does not exist in our records." for an unknown email and "Too many tries" when limited (was an identical "sent" answer, with the lookup in `after()`) · requested.
- 2026-12-03 · admin · Per-admin accounts: migration `0009_admin_users` (tables + `bootstrap_first_admin`, `remove_admin`, `consume_admin_reset`), `lib/admin/*`, email + password `signIn`, DB-checked session cookie signed by `ADMIN_SESSION_SECRET`, change password, emailed reset/invite links, add/remove admins; `ADMIN_BASE_URL` added; `ADMIN_PASSWORD` is first sign-in only; Gmail transport extracted to `lib/mail/gmail-transport.ts` (`send-results` unchanged) · the shared password could not be rotated without a redeploy or tell admins apart.
- 2026-12-02 · admin · Admin rows cached via `unstable_cache` (`loadAdminResults`, 60 s, tag `saved-results` expired on each save); Suspense no longer keyed by filter · date and grade changes re-ran the full query and flashed the skeleton each time.
- 2026-11-25 · api · `/api/results` accepts ages 15–99 (`AGE_MAX` is now the two-digit field ceiling); migration `0008_saved_results_age_no_max.sql` widens the DB check to 10–99 · age upper limit removed.
- 2026-11-25 · admin · `?period=` adds `30d|3m|6m|3y` and `custom` with `from`/`to` (Manila whole days); export file name carries the range (`…-2026-01-01-to-2026-11-25-…`) · the team asked for finer and custom ranges.
- 2026-11-25 · admin · `?period=` is now `1y|5y|10y` (365, 1826, 3652 days); `7d|30d|3m|6m` removed and fall back to all time · the team asked for yearly periods.

Newest first. Format: `- YYYY-MM-DD · area · what changed · why`.

- 2026-11-24 · api · `/api/results` rejects ages under 15 (was under 10) via the shared `AGE_MIN`; DB check unchanged at 10–30 · Senior High age range.
- 2026-11-23 · admin · `?period=1y` (365 days) on the admin page and `/admin/export` · the team asked for a yearly option.
- 2026-11-23 · backend · `/api/send-results` no longer accepts or prints a `resultsId`; the emailed PDF carries no school or results ID. The saved row and the returned ID are unchanged. · Results ID removed from the PDF.
- 2026-11-22 · admin · `?period=` filter (`periods.ts`) on the admin page and `/admin/export`, combined with `?grade=` · the team asked to filter results by when they were saved.
- 2026-11-22 · admin · Excel Summary Strand table leaves out results saved before strands were collected (no "Not given" row; its Total is the sum of listed strands, Share still over all results) · matches the admin page.
- 2026-11-20 · backend/admin · The admin table and the Excel export no longer show the results ID column (`latest-results.tsx`, `export-xlsx.ts`); the ID is still stored and printed on the student's PDF. · Not needed on the admin page.
- 2026-11-20 · backend · Removed the Known-gaps note about the policy's Delete saved copy wording: the policy text was corrected (v3.2). Saved records still expire after one year; there is no delete or lookup route. · Site copy aligned with the backend.
- 2026-11-20 · docs · Added `0006_site_counters.sql`, the `tests_taken` bump in `/api/results`, the cached landing tally, email rate-limit numbers; noted the privacy copy's "Delete saved copy" wording has no matching feature. · Docs audit: every statement checked against the shipped site; the site was not changed.
- 2026-11-15 · admin · Excel export restyled as classic Excel tables (blue header, banded rows, cell borders, Total rows, Overview table) with a per-workbook style registry · admins found the earlier layout hard to scan in Sheets/Excel.
- 2026-11-15 · admin · Excel export keeps Excel's gridlines and gives table cells thin grey grid borders instead of blue row lines and white gaps · it should still look like a spreadsheet.
- 2026-11-15 · admin · Excel export adds a first "Summary" sheet built from `summarize()` (the page's cards and charts as numbers); the table moves to a second "Latest results" sheet · admins wanted the overview in the file too.
- 2026-11-15 · email · `/api/send-results` attaches only the PDF; `parsePhoto`/`MAX_PHOTO_BYTES` and the photo attachment removed · requested: the email carries only the results PDF.
- 2026-11-15 · admin · Excel export laid out like the admin table (trait-coloured code cells, short strands, R to C score columns, letter key, no gridlines) · the first version was readable but did not match the page.
- 2026-11-15 · admin · Password sign-in replaces the secret-link token: `signIn`/`signOut` server actions, stateless HMAC session cookie (8 h), 5 per 15 min per network and 30 per hour global attempt limits, `ADMIN_PASSWORD` replaces `ADMIN_TOKEN`, export moved to `/admin/export` · a link-as-key leaks through history, logs and forwarding.
- 2026-11-15 · admin · Export is now a formatted Excel workbook (`export-xlsx.ts`, `.xlsx`) instead of a CSV; "Saved at (UTC)" and the constant "Max score per area" columns became a title and a note · the CSV opened in Excel as narrow columns and `########` dates.
- 2026-11-10 · admin · `purgeExpired` on the admin page moved to `after()`, and `listResults` filters out expired rows · the page no longer waits on a delete before showing anything.
- 2026-11-09 · api · Removed `/api/results/[id]` entirely (GET and DELETE) and `getResult`/`deleteResult` from the repository. `POST /api/results` still saves one row per session for the admin stats page; nothing reads or deletes a row by ID anymore. · Requested removal of the results-ID feature from the Results page.
- 2026-11-09 · api · Removed `GET /api/results/[id]` and `getResult` from the repository; the compare-by-ID feature is gone, `DELETE /api/results/[id]` is unchanged. · Comparing was cut from the results page.
- 2026-11-04 · database · Migration 0007 allows `'Others'` in `saved_results.strand`; `parseStrand` accepts it via `SHS_STRANDS`. · Students with an unlisted strand can still be saved, with no free text on the server.
- 2026-10-27 · docs · PRD and Implementation Plan aligned to this file; Known gaps corrected (grades 11–12 are intended: SHS only). · Code is the plan of record.
- 2026-10-27 · docs · Created this file from the current code. · Split backend notes out of the PRD and Implementation Plan.
