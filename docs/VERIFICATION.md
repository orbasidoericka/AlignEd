# AlignEd — Recommendation Procedure, System Verification, and Release Controls

This document answers expert feedback items 2, 3 and 4. It describes the recommendation procedure **as it is implemented**, shows the **actual test results and screenshots** that verify it, and gives the **final requirements mapping matrix** with its status counts.

The code is the source of truth. Every rule below names the file and function that carries it out, and the test that proves it.

| | |
| :--- | :--- |
| Verified build | commit `{{COMMIT}}` on branch `main` (repository `github.com/orbasidoericka/AlignEd`) |
| Verification date | {{DATE}} |
| Unit and component tests | {{UNIT_SUMMARY}} |
| End-to-end tests (recommendation procedure) | {{E2E_SUMMARY}} |
| Requirements matrix | 65 requirements: **37 Accepted, 14 Revised, 13 Unreviewed, 1 Superseded** (Appendix A) |

---

## 1. Career and Educational Recommendations

### 1.1 The procedure as implemented

The system turns 42 Yes/No answers into a Holland Code and then lists the college majors and career pathways for each type in that code. There are five steps. Each one is in the code and each one is tested.

| Step | Rule | Implemented in | Verified by |
| :--- | :--- | :--- | :--- |
| 1. Score | 42 statements, 7 per RIASEC type, in the printed order. Yes = 1 point, No = 0. A type's score is its number of Yes answers (0 to 7). Changing an answer replaces the old one; it is never counted twice. | `apps/web/src/lib/riasec/questions.ts` (`QUESTIONS`), `apps/web/src/store/useAssessmentStore.ts` (`setAnswer`) | `scoring.test.ts` (question bank: 42 items, 7 per type); `useAssessmentStore.test.ts` (Yes tallies, No scores 0, re-answer subtracts); E2E TC01 to TC09 (the score the page sent matches the answers tapped) |
| 2. Order the types | The six types are grouped by score, highest first. Types with the same score form one group. Inside a group, R-I-A-S-E-C is only the display order, never a rank. | `apps/web/src/lib/riasec/profile.ts` (`interestProfile`, `tiers`) | `profile.test.ts` ("interestProfile" block) |
| 3. Form the code | **Clear code:** if places 1 to 3 are each held by one type, the code is those three types, highest score first (e.g. `R-I-A`). Only types with a score above 0 can enter the code, so one or two endorsed types give a one- or two-letter code (`A`, `R-S`) with a note. **Tie:** if types share a place inside the top three, the result is a *code by place*: tied types share one place, joined by `/` (e.g. 7,5,5 gives `R-I/A`; 7,6,5,5 gives `R-I-A/S`). The tie is never broken by a fixed order or by the student. **Undifferentiated:** all six scores equal (1 to 6) gives no code. **All Yes / all No:** no code; a fixed paragraph is shown. | `profile.ts` (`interestProfile`, `codeTiers`, `formatTieredCode`); `short-code.ts` (`shortCodeNote`); `scoring.ts` (`resultPattern`, `UNIFORM_RESULT_MESSAGE`) | `profile.test.ts` (code by place; expert test cases T01 to T12); `scoring.test.ts` (`resultPattern`); E2E TC01 to TC09 |
| 4. Explain the result | Under the code, each place is named with its score ("Realistic has your highest score (7). Investigative is in second place (6)…"). A tie is named as a tie. Scores are described as numbers only, never as "low", "moderate" or "high" interest. Results without a clear code carry a label: "Tied result", "Undifferentiated result" or "Inconclusive result". | `apps/web/src/lib/riasec/profile-copy.ts` (`clearResultMessage`, `tiedResultMessage`, `resultStatusLabel`, `LEVEL_WORDS`) | `profile.test.ts` ("clear code statement", "tie statement", "never gives a score an interest level"); E2E TC01 to TC09 (exact text on screen) |
| 5. List majors and pathways | For **each type shown**, in code order, the system lists that type's description, **all 7 college majors** and **all related pathways**, exactly as given in the official sheet "Which Career Pathway is right for you?", in the sheet's own order. Lists are never cut short, merged across types, ranked, scored or labelled as a "match". A note above the cards says so. Which types are shown: clear code = the code's types (the rest under "See the other types"); tie, undifferentiated or all Yes = every type with a score above 0 (types scoring 0 under "See the other types"); all No = none. | `apps/web/src/lib/riasec/career-pathways.ts` (`RIASEC_PATHWAYS`); on screen `apps/web/src/components/riasec/pathway-results.tsx` (`PathwayResults`) and `pathway-card.tsx`; in the PDF `lib/results-pdf/build-results-pdf.ts` via `pathwaysForCode` | `career-pathways.test.ts` (7 majors per letter, sheet order kept, no duplicates); `pathway-results.test.tsx` (every item in sheet order, no match labels or %); E2E TC01 to TC09 (each card on screen compared item by item with the sheet) |

### 1.2 What the system does not do

These items appeared in earlier proposals. They are **not** part of the implemented procedure:

- No limit of "ten careers and ten courses". Every major and pathway for each shown type is listed (7 majors per type).
- No ranked program list. The old ranked list with "Exact / Strong" badges (FR-6.1) was removed and is marked Superseded in Appendix A.
- No university or institution is named or linked in the recommendations (FR-6.2). The E2E tests check this on every case.
- No match percentage, "best match", or ranking of majors inside a type.
- No tie-breaking by fixed letter order, pop-up, or student choice.

### 1.3 Worked examples (from the E2E run)

| Scores (R, I, A, S, E, C) | Result on screen | Types listed, in order |
| :--- | :--- | :--- |
| 7, 6, 5, 3, 2, 1 | "You are an R-I-A" | Realistic, Investigative, Artistic |
| 5, 0, 0, 3, 0, 0 | "You are an R-S" + two-letter note | Realistic, Social |
| 0, 0, 4, 0, 0, 0 | "You are an A" + one-letter note | Artistic |
| 7, 5, 5, 3, 2, 1 | Tied result, code by place `R-I/A` | all six: R, I, A, S, E, C |
| 7, 6, 5, 5, 2, 1 | Tied result, code by place `R-I-A/S` | all six: R, I, A, S, E, C |
| 4, 4, 4, 4, 4, 4 | Undifferentiated result, no code | all six: R, I, A, S, E, C |
| 7, 7, 7, 7, 7, 7 | Inconclusive result (all Yes), fixed paragraph | all six: R, I, A, S, E, C |
| 0, 0, 0, 0, 0, 0 | Inconclusive result (all No), fixed paragraph | none |
| 1, 1, 1, 0, 0, 0 | Tied result, R, I and A tied for highest score (1); no ordered code, no interest level | R, I, A; S, E, C under "See the other types" |

Screenshots for every row are in Appendix B.

---

## 2. System Verification

### 2.1 Method

| Level | Tool | What it proves | Where |
| :--- | :--- | :--- | :--- |
| Unit | Vitest | Each rule in isolation: scoring, code formation, ties, wording, sheet data, password, saved record | `apps/web/src/**/*.test.ts` |
| Component | Vitest + Testing Library | Screens render the rules correctly: carousel order, banners, lists, labels | `apps/web/src/**/*.test.tsx` |
| End-to-end | Playwright (Chromium, 360 x 800 phone screen, light theme) | The real running system, driven the way a student uses it: profile form, all 42 statements tapped one by one, finish pop-up, results page | `apps/web/tests/e2e/recommendation-procedure.spec.ts` |
| Static checks | ESLint, TypeScript | No lint or type errors | `npm run lint`, `npm run typecheck` |

**How the E2E tests avoid proving the code with itself.** Expected results (code, wording, which types appear, banners, password) are written by hand from the PRD, not computed by the app's own functions. The only data the test reads from the code is the official sheet (`RIASEC_PATHWAYS`) and the statement order (`QUESTIONS`), so the screen is compared against the sheet itself.

**No real data is written.** The E2E tests intercept the save call (`/api/results`) and answer it locally, so nothing reaches the database. The test also checks what the page tried to send: the six scores, and never the nickname.

### 2.2 Results

| Check | Command | Result | Raw output |
| :--- | :--- | :--- | :--- |
| Lint | `npm run lint` | {{LINT}} | — |
| Type check | `npm run typecheck` | {{TYPECHECK}} | — |
| Unit and component tests | `npm test` | {{UNIT_SUMMARY}} | [evidence/unit-tests.txt](evidence/unit-tests.txt) |
| E2E recommendation procedure | `npm -w apps/web run test:e2e` | {{E2E_SUMMARY}} | [evidence/e2e.txt](evidence/e2e.txt) |

Test files that verify the recommendation procedure directly:

| Test file | Tests | Result |
| :--- | :--- | :--- |
{{CORE_FILES}}

### 2.3 Test cases

See Appendix B for each case: input, expected result, actual result, and screenshots.

### 2.4 Known gaps

Listed so the counts in Appendix A are honest:

- Performance (Lighthouse at least 90), a full accessibility audit, and a load test are planned (Implementation Plan tasks 5.2 to 5.4) and not yet run.
- Some email, PDF and admin behaviours are tested on the server side only; their on-screen parts have no automated test yet (Unreviewed rows in Appendix A).
- One unit test file, `src/test/build-seed.test.ts`, does not load: Vitest 4 cannot parse the `#!/usr/bin/env node` line at the top of `scripts/build-seed.mjs`. It checks the database seed script, not the recommendation procedure, and neither file changed in this release. Shown as "1 failed" in the test-file count above.
- Found during this verification: on the profile screen, the grade and track picker cards are not announced with a name by screen readers (the quiz's Yes / No cards are). Logged as part of the Accessibility row; not fixed in this release.

---

## 3. Release and Source Controls

| Item | Value |
| :--- | :--- |
| Repository | `github.com/orbasidoericka/AlignEd` (Git) |
| Branch | `main` |
| Verified commit | `{{COMMIT}}` ({{COMMIT_DATE}}) |
| Release version | 1.0.0 (root `package.json`) |
| Framework | Next.js 16.2.5, React 19, TypeScript |
| Continuous integration | GitHub Actions (`.github/workflows/ci.yml`) on every pull request: install, lint, type check, unit tests, seed determinism check, build. E2E and Lighthouse are run locally, not yet in CI. |

**How changes are controlled.**

1. The requirements document (`docs/AlignEd_PRD.md`) is the scope of record. A change to scope is written there first.
2. Every behaviour change is logged in the same commit as the code, as one line at the top of the affected document's `## Changelog`: date, area, what changed, why. Expert-review changes name the review and item (e.g. "Expert review 2026-12-15, T01").
3. A change is accepted only when lint, type check and all tests pass.
4. Reference data (the RIASEC sheet) lives in one module, `career-pathways.ts`, with a test that pins its contents and order; any edit to it fails the test until the test is updated with it.

**Status of requirements at this release** (counted from Appendix A, not typed separately):

| Status | Count | Meaning |
| :--- | ---: | :--- |
| Accepted | 37 | Implemented as specified, not changed by expert review, verified by tests |
| Revised | 14 | Changed in response to the RIASEC guidelines and expert reviews (2026-12-11 to 2026-12-15), implemented, and re-verified |
| Unreviewed | 13 | Implemented, but no automated test or captured evidence yet |
| Superseded | 1 | Replaced by a later requirement; kept for traceability, not counted as implemented |
| **Total** | **65** | |

---

## Appendix A. Final requirements mapping matrix

One row per requirement in `docs/AlignEd_PRD.md` §6 (functional) and §7 (non-functional). "E2E" means `tests/e2e/recommendation-procedure.spec.ts`.

| ID | Requirement (short) | Implemented in | Verified by | Status |
| :--- | :--- | :--- | :--- | :--- |
| FR-1.1 | Landing states the value proposition | `app/(site)/page.tsx` | No automated test (copy only) | Unreviewed |
| FR-1.2 | "Take Assessment" CTAs start at Profile | `components/journey/hero-cta.tsx` | `hero-cta.test.tsx` | Accepted |
| FR-1.3 | Journey explained as three steps, ~5 minutes | `app/(site)/page.tsx` | No automated test (copy only) | Unreviewed |
| FR-1.4 | CTA becomes "View My Results" after completion | `hero-cta.tsx` | `hero-cta.test.tsx` | Accepted |
| FR-1.5 | Lifetime tests-taken counter | `components/blocks/tests-taken-tally.tsx` | `tests-taken-tally.test.tsx` | Accepted |
| FR-1.6 | Scoring explained with a worked example (code by place for ties) | `components/riasec/scoring-example.tsx` | `scoring-example.test.tsx` | Revised |
| FR-1.7 | Holland's theory and hexagon, no ranking | `components/blocks/holland-theory.tsx` | `holland-theory.test.tsx` | Accepted |
| FR-1.8 | About page credits the instrument | `components/blocks/instrument-sources.tsx` | `instrument-sources.test.tsx` | Accepted |
| FR-2 | Profile fields: nickname, grade, track, strand, age, consent | `components/journey/profile-form.tsx`, `lib/riasec/types.ts` | `profile-form.test.tsx`, `useAssessmentStore.test.ts`, `types.test.ts`, E2E | Accepted |
| FR-2.1 | Continue blocked until all fields are set | `profile-form.tsx` | `profile-form.test.tsx` | Accepted |
| FR-2.2 | Continue / New Assessment for an unfinished quiz | `profile-form.tsx` | `profile-form.test.tsx` | Accepted |
| FR-2.3 | "How your code is scored" notice on arrival | `components/journey/scoring-notice-dialog.tsx` | `profile-form.test.tsx`, E2E | Accepted |
| FR-3.1 | 42 verbatim statements, 7 per type, printed order | `lib/riasec/questions.ts` | `scoring.test.ts`, E2E | Accepted |
| FR-3.2 | Yes = 1, No = 0; re-answer replaces | `store/useAssessmentStore.ts` | `useAssessmentStore.test.ts`, E2E | Accepted |
| FR-3.3 | One statement per screen, auto-advance, Previous, Skip | `components/journey/assessment-runner.tsx` | `assessment-runner.test.tsx`, E2E | Accepted |
| FR-3.4 | Going back shows and changes the earlier answer | `assessment-runner.tsx`, store | `assessment-runner.test.tsx`, `useAssessmentStore.test.ts` | Accepted |
| FR-3.5 | Local save, resume, 30-minute expiry | store, `components/session-expiry-guard.tsx` | `useAssessmentStore.test.ts`, `session-expiry-guard.test.tsx` | Accepted |
| FR-3.6 | Completion needs all 42 answers | `assessment-runner.tsx` | `assessment-runner.test.tsx`, E2E | Accepted |
| FR-3.7 | Retake clears the session | `components/blocks/site-header.tsx` | `site-header.test.tsx`, `useAssessmentStore.test.ts` | Accepted |
| FR-3.8 | Filipino statements (on hold, hidden) | `lib/riasec/questions.ts` (`FILIPINO_ENABLED`) | `assessment-runner.test.tsx`, `instrument-sources.test.tsx` | Accepted |
| FR-3.9 | Results last 30 minutes or until the tab closes | store (`isOrphanedFinishedSession`), `results-expiry-note.tsx` | `useAssessmentStore.test.ts`, `results-expiry-note.test.tsx` | Accepted |
| FR-4.1 | Code = top types above 0; short code note; place lines with scores | `lib/riasec/profile.ts`, `profile-copy.ts`, `short-code.ts` | `profile.test.ts`, `results-dashboard.test.tsx`, E2E TC01 to TC03 | Revised |
| FR-4.2 | Ties: code by place, no tie-break, no interest levels | `profile.ts` (`codeTiers`, `formatTieredCode`), `profile-copy.ts` | `profile.test.ts`, `pathway-results.test.tsx`, E2E TC04 to TC06 | Revised |
| FR-4.3 | Dashboard: code, six scores, hexagon, disclaimer | `components/journey/results-dashboard.tsx`, `riasec-radar.tsx` | `results-dashboard.test.tsx`, `riasec-radar.test.tsx` | Revised |
| FR-4.4 | All Yes / all No: no code, fixed paragraph | `scoring.ts` (`UNIFORM_RESULT_MESSAGE`) | `scoring.test.ts`, `results-dashboard.test.tsx`, E2E TC07, TC08 | Revised |
| FR-4.5 | "See your answers" list | `components/riasec/answers-dialog.tsx` | `answers-dialog.test.tsx` | Revised |
| FR-4.6 | Result kinds labelled, never "invalid"; next steps | `profile-copy.ts` (`resultStatusLabel`), `incomplete-results-notice.tsx` | `profile.test.ts`, `incomplete-results-notice.test.ts`, E2E TC04 to TC08 | Revised |
| FR-5.1 | Majors and pathways from the official sheet, in full | `lib/riasec/career-pathways.ts` | `career-pathways.test.ts`, E2E | Accepted |
| FR-5.2 | All majors and pathways for each shown type, never cut | `pathway-results.tsx`, `pathway-card.tsx` | `pathway-results.test.tsx`, E2E TC01 to TC07 | Revised |
| FR-5.3 | No ranking, match label or percentage | `pathway-card.tsx` | `pathway-results.test.tsx`, `holland-theory.test.tsx`, E2E | Accepted |
| FR-5.4 | Carousel: code types with rank, or every type above 0 with place banners | `pathway-results.tsx`, `trait-carousel.tsx` | `pathway-results.test.tsx`, E2E TC04 to TC07, TC09 | Revised |
| FR-5.5 | "See the other types" popup, no rank; zero-score types of a tie go here | `components/riasec/other-types-dialog.tsx`, `pathway-results.tsx` | `pathway-results.test.tsx`, E2E TC01, TC09 | Revised |
| FR-6.1 | Ranked program list (Exact / Strong) | removed | n/a | Superseded |
| FR-6.2 | No university shown | `pathway-results.tsx` | E2E (no university text or link in the cards) | Accepted |
| FR-7.1 | PDF contents | `lib/results-pdf/build-results-pdf.ts` | `build-results-pdf.test.ts` | Accepted |
| FR-7.2 | PDF built in the browser, loaded on click, no upload | `lib/results-pdf/download-results-pdf.ts` | No automated test | Unreviewed |
| FR-7.3 | PDF password: nickname + code, or TIED / ALL / NONE | `lib/results-pdf/password.ts` | `password.test.ts`, E2E TC01 to TC09 | Revised |
| FR-7.4 | A4, legible in grayscale | `build-results-pdf.ts` | No automated test | Unreviewed |
| FR-8.1 | Email dialog with consent checkbox | `components/journey/results-actions.tsx` | No automated test of the dialog | Unreviewed |
| FR-8.2 | Email validated in the browser, then on the server | `results-actions.tsx`, `lib/results-email/email-content.ts` | `email-content.test.ts` (server only); browser part untested | Unreviewed |
| FR-8.3 | Server renders the encrypted PDF and sends it, address discarded | `app/api/send-results/route.ts` | `send-results/route.test.ts`, `email-content.test.ts` | Revised |
| FR-8.4 | Email rate limits and honeypot | `lib/results-email/rate-limiter.ts` | `rate-limiter.test.ts`, `send-results/route.test.ts` | Accepted |
| FR-8.5 | Failure toast with retry, success toast | `results-actions.tsx` | No automated test of the toasts | Unreviewed |
| FR-9.1 | One nameless saved row; code worked out on the server | `app/api/results/route.ts`, `lib/saved-results/stored-code.ts` | `results/route.test.ts`, `stored-code.test.ts`, E2E (payload has scores, no nickname) | Revised |
| FR-9.2 | Random results ID, not shown | `lib/saved-results/results-id.ts` | `results-id.test.ts`, `results-dashboard.test.tsx` | Accepted |
| FR-9.3 | Rows expire after one year | `lib/saved-results/repository.ts` | `repository.test.ts` | Accepted |
| FR-9.4 | 200 saves per network per hour | `lib/saved-results/ip-limiter.ts` | `ip-limiter.test.ts`, `results/route.test.ts` | Accepted |
| FR-9.5 | A failed save never blocks results | `components/journey/saved-results-panel.tsx` | `results/route.test.ts`, E2E (save answered 503, results still shown) | Accepted |
| FR-10.1 | Admin statistics, filters and export | `app/admin`, `lib/saved-results/summary.ts`, `periods.ts`, `export-xlsx.ts` | `summary.test.ts`, `periods.test.ts`, `export-xlsx.test.ts`, `latest-results.test.tsx` | Accepted |
| FR-10.2 | Admin accounts, hashed passwords, sessions | `lib/admin/auth.ts`, `password.ts`, `session-token.ts` | `auth.test.ts`, `password.test.ts`, `session-token.test.ts`, `admin-login-form.test.tsx` | Accepted |
| FR-10.3 | Sign-in attempt limits | `lib/admin` | No automated test | Unreviewed |
| FR-10.4 | Change password, set-password link by email | `lib/admin/reset-email.ts` | `reset-email.test.ts`, `forgot-password-form.test.tsx` | Accepted |
| FR-10.5 | Add and remove admins; last admin protected | `app/admin` server actions | No automated test | Unreviewed |
| FR-11.1 | Career look camera with props | `lib/career-look/face-anchor.ts`, `looks.ts` | `face-anchor.test.ts`, `looks.test.ts` | Accepted |
| FR-11.2 | Photo stays on the device | `lib/career-look`, `email-content.ts` | `looks.test.ts`, `email-content.test.ts`, `send-results/route.test.ts` | Accepted |
| FR-11.3 | Hand-sign effects | `lib/career-look/hand-signs.ts`, `effects.ts` | `hand-signs.test.ts`, `effects.test.ts` | Accepted |
| FR-12.1 | Share image content (code by place for ties) | `lib/results-share/build-share-image.ts` | `build-share-image.test.ts` | Revised |
| FR-12.2 | Share image built in the browser, no request | `build-share-image.ts` | No automated test of the "no request" part | Unreviewed |
| FR-12.3 | Device share menu, Save image fallback | `results-actions.tsx` | `results-actions.test.tsx` | Accepted |
| NFR-1 | Performance: Lighthouse at least 90, LCP under 2.5 s | — | Not measured (Implementation Plan 5.2) | Unreviewed |
| NFR-2 | Responsiveness: works at 360 px | whole app | E2E runs at 360 x 800 | Accepted |
| NFR-3 | Accessibility: WCAG 2.1 AA, reduced motion | whole app | Partial component checks; full audit not run (5.3); profile picker names missing (§2.4) | Unreviewed |
| NFR-4 | Privacy and security: no PII at rest, one write path | `app/api/results/route.ts`, `send-results/route.ts` | `results/route.test.ts` ("never saves a name"), `email-content.test.ts`, E2E (no nickname sent) | Accepted |
| NFR-5 | Reliability: progress survives refresh and network loss | store | `useAssessmentStore.test.ts`, `session-expiry-guard.test.tsx` | Accepted |
| NFR-6 | Concurrency: 5,000 sessions | architecture | Load test not run (5.4) | Unreviewed |

**Counts:** Accepted 37 · Revised 14 · Unreviewed 13 · Superseded 1 · Total 65.

---

## Appendix B. Test cases and screenshots

All cases run on the real app (Chromium, 360 x 800, light theme, reduced motion). Each case fills the profile (nickname `EVAL`, Grade 11, Academic, STEM, age 17), taps Yes on the first *n* statements of each type and No on the rest, and opens Results.

Each case has up to five screenshots in `docs/evidence/screenshots/`: `-code` (the Holland Code card), `-recommendations` (the type cards as the student sees them), `-other-types` (the "See the other types" popup, where there is one), `-all-cards` (print layout: every card in the carousel with every major and pathway), `-password` (the PDF password).

{{CASES}}

---

## Appendix C. Raw test output

- [evidence/unit-tests.txt](evidence/unit-tests.txt): every unit and component test by name, with pass/fail.
- [evidence/e2e.txt](evidence/e2e.txt): the Playwright run of TC01 to TC09.
- [evidence/screenshots/](evidence/screenshots/): all screenshots referenced above.

To reproduce: from the repository root, `npm run lint && npm run typecheck && npm test`, then `npm -w apps/web run test:e2e`. Screenshots are rewritten on every E2E run.

---

## Changelog
- 2026-12-15 · verification · Document created: implemented recommendation procedure with code and test references, actual test results, release controls, final requirements matrix (65 rows) and E2E test cases with screenshots. · Expert feedback items 2, 3 and 4.
