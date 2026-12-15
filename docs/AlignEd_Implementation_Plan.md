# AlignEd — Implementation Plan & Development Roadmap

> **Source of truth:** `docs/AlignEd_PRD.md` · **Status:** Approved plan of record
> This plan implements the PRD's four-step journey (Landing → Profile → Assessment → Results) and nothing else. If this document and the PRD ever disagree, the PRD wins.

---

## 1. Executive Overview & Architecture

### Technical approach in one paragraph

AlignEd ships as a **mostly-static, anonymous-first** Next.js 16 application. Majors and pathways are static TypeScript data (`lib/riasec/career-pathways.ts`), so the pages Filipino students hit on low-end phones over variable connections are static HTML. The profile capture and RIASEC assessment run **entirely client-side** (Zustand + localStorage store), which means the platform's only server paths are two Next.js route handlers: (a) `POST /api/results`, one nameless `saved_results` row per session, and (b) `POST /api/send-results`, which emails the encrypted results PDF over Gmail SMTP and keeps nothing. There is no lookup, compare or delete route. Plus the server-rendered `/admin` stats page behind a shared password, and its `/admin/export` Excel download. That architecture makes the PRD's 5,000-concurrent-sessions requirement land on static pages rather than on Postgres. Current server detail lives in `docs/BACKEND.md`.

### System layers (Input–Process–Output, mapped to real components)

- **Input:** static TypeScript question bank → client-side profile + answers in `useAssessmentStore` (`apps/web/src/store/useAssessmentStore.ts`, localStorage, 30-minute session TTL); official results-sheet data in `lib/riasec/career-pathways.ts`.
- **Process:** pure-TS scoring library (`src/lib/riasec/scoring.ts`) derives the 3-letter Holland code with deterministic R→I→A→S→E→C tie-breaking (PRD FR-4); server routes validate input with `lib/riasec/validate-results.ts` and write through `lib/saved-results/repository.ts` with the service-role client.
- **Output:** client-computed results dashboard (code, radar, majors and pathways per letter); encrypted pdfmake PDF built in the browser; the same PDF rendered on the server and emailed via nodemailer/Gmail; a results ID saved silently for aggregate stats on the admin page.

### Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | **Next.js 16.2.5** App Router, React 19, TypeScript | Breaking changes vs Next 15 — read `docs/Next16_Delta_Notes.md` and the bundled docs at `node_modules/next/dist/docs/` before framework work. |
| Styling | **Tailwind v4** (`@tailwindcss/postcss`) + `tw-animate-css` | Design tokens live in `@theme` inside `globals.css`; vendored MagicUI/Aceternity keyframes ported there once. No `tailwind.config.ts`. |
| Components | **shadcn/ui (Base UI) + MagicUI + Aceternity + Efferd**, all vendored via the `shadcn` CLI registry system into `src/components/{ui,magic,aceternity,blocks}` | Copy-paste ownership: every animated component can be performance-tuned, reduced-motion-gated, and themed locally. |
| Motion | framer-motion 12 behind a root `MotionConfig reducedMotion="user"` (no `LazyMotion`) | One orchestration layer; global reduced-motion gate. |
| Backend | **Next.js route handlers** (`src/app/api`) + **Supabase Postgres** with RLS, reached only with the service-role key on the server; **no Edge Functions, Auth deliberately unused** (PRD §3 Non-Goals) | `saved_results`: RLS on, no policies, so the anon key cannot read or write. |
| Email | **nodemailer over Gmail SMTP** from `POST /api/send-results` (`GMAIL_USER` + App Password) | Attaches the encrypted results PDF only (never a photo); raw address never persisted; in-memory salted-hash rate limits (PRD FR-8). |
| PDF | **pdfmake** | Browser build for Download PDF (lazy-loaded); server twin for the email attachment (`serverExternalPackages`). Password = nickname + code. |
| Infra | Vercel (web) + Supabase Cloud (data); GitHub Actions CI (lint, typecheck, Vitest, seed determinism, build); PostHog optional | Sentry, Vercel Analytics and the Lighthouse gate are not wired yet. |

### Database plan

Current migrations:

| Migration | State |
| :--- | :--- |
| `0001_init.sql` | `careers`, `courses`, `course_careers`, `assessments`, `match_courses` RPC. Reference tables kept as backend data; `assessments` and `match_courses` are unused. |
| `0002_universities.sql` | Out of scope per the PRD; still to remove (task 1.2). |
| `0003_saved_results.sql` | `saved_results`: the live write table (results ID, six scores, `max_score`, code, `grade_level` `11`/`12`, date; one-year expiry; RLS on with no policies). |
| `0004_saved_results_age.sql` | Adds nullable `age` (10–30). |
| `0005_saved_results_strand.sql` | Adds nullable `strand` (the SHS list). |
| `0006_site_counters.sql` | `site_counters` and `increment_site_counter()`: the lifetime "tests taken" tally shown on the landing hero. |
| `0007_saved_results_strand_others.sql` | Allows `'Others'` as a strand value (the typed text never reaches the server). |
| `0010_saved_results_strand_tracks.sql` | Strand limited to the Academic and Tech-Pro lists; old values cleared. |

`supabase/seed.sql` is generated by the schema-validated CSV pipeline (`scripts/build-seed.mjs`), checked for determinism in CI.

**Remaining cleanup:** drop `0002_universities.sql` and its CSV inputs; decide whether to drop the unused `assessments` table and `match_courses` RPC in a new migration.

---

## 2. UI/UX Component Strategy

Design language and page-level wireframes live in `docs/AlignEd_Design_Vision.md`. Division of labor across the four libraries: **Efferd** supplies page-level structure (header, footer, hero, FAQ); **Aceternity** supplies visual identity moments (hero background, bento, spotlight cards); **MagicUI** supplies micro-interactions and gamified feedback (confetti, sparkles, progress ring); **shadcn/ui** supplies every foundational control — it is the accessibility floor.

| Feature (PRD ref) | Component mapping |
|---|---|
| **Landing page** (FR-1) | As built: **Aceternity** *Resizable Navbar*, *Floating Dock* (trait emblems), *Text Generate Effect* (subtitle). **MagicUI** *Hexagon Pattern*, *Highlighter*, *Blur Fade*, *Shine Border* (closing panel). Plain cards for the three journey steps; no testimonials, Hero Highlight, Animated Shiny Text or Infinite Moving Cards. **shadcn** `Button`. See `docs/DESIGN.md` for the current section list. |
| **Profile Setup** (FR-2) | **shadcn**: `RadioGroup` (grade level — two cards, Grade 11–12; SHS track — Academic / Tech-Pro cards), `NativeSelect` (strand, that track's list), `Input` (age, required, 10–30), `Input` with counter (school, optional), privacy-notice `Checkbox` (required), `Button` (unavailable until valid). Runs inside the same Focus Mode shell as the quiz. |
| **RIASEC assessment** (FR-3) | **shadcn**: `Progress`, `Card`, `RadioGroup` (Yes/No as two tappable cards, auto-advancing; `Previous`, plus "Next" on an answered statement and "Skip for now" on an open one), `AlertDialog` on exit attempts. **MagicUI**: *Animated Circular Progress Bar* step counter; *Blur Fade* question entrance; *Confetti* on completion. **Framer Motion**: `AnimatePresence` slide transitions. **State**: existing `useAssessmentStore` (kept — it already handles re-answer score correction and localStorage resume), extended with profile fields. |
| **Results — code reveal** (FR-4) | **MagicUI**: *Sparkles Text* Holland-code reveal; *Animated Gradient Text* trait name. **shadcn**: `Chart` (Recharts `RadarChart`) six-trait radar wrapped in Aceternity *Card Spotlight*. |
| **Results — majors & pathways** (FR-5) | `riasec/pathway-results.tsx` + `riasec/trait-carousel.tsx`: one swipeable card per code letter (rank banner, mascot cover, description, all majors, all pathways as equal-weight tags). Traits are ranked by code position; majors and pathways are never ranked. No university links anywhere. |
| **PDF export** (FR-7) | pdfmake document built in the browser (`lib/results-pdf/build-results-pdf.ts` + `download-results-pdf.ts`), encrypted with nickname + code. A4, grayscale-legible. |
| **Email-my-results** (FR-8) | `Dialog` + `Input` + consent `Checkbox` (Data Privacy Act copy) + `Sonner` toasts, posting to `/api/send-results`. Honeypot `website` field included. |
| **Saved results** (FR-9) | `journey/saved-results-panel.tsx`: no UI, just auto-saves once per session for the admin stats page (FR-10). |
| **Admin** (FR-10) | `app/admin/page.tsx` + `app/admin/actions.ts`: server-rendered stats behind per-admin email + password sign-in (`lib/admin/*`, migration 0009, reset and admin management); `app/admin/export/route.ts` for the Excel export. |
| **Career look** (FR-11) | `components/career-look` + `lib/career-look`: MediaPipe face landmarks, memory-only photo. |

**State management strategy:** Server Components own all reference data — no client-side global state mirrors server data. Zustand is scoped to the profile + assessment session store. There is no other client state.

**Animation orchestration:** one `LazyMotion` provider at the root; every vendored animated component consumes a shared `useReducedMotion` gate so `prefers-reduced-motion` collapses nonessential motion globally. Scroll-triggered animations fire on viewport entry, never on mount.

---

## 3. Concrete Development Roadmap (5 phases ≈ 10 weeks)

### Phase 1 — Foundation, Cleanup & Data (Weeks 1–2)

*Dependencies: none. Exit criteria: deployed shell with real design tokens; seeded local database matching PRD schema; green CI.*

| # | Task | Effort |
|---|---|---|
| 1.1 | Read Next 16 bundled docs for Phase 1–2 scope; keep `docs/Next16_Delta_Notes.md` current | 0.5 d |
| 1.2 | **Descope cleanup:** delete `(auth)/login`, `(auth)/register`, `(dashboard)/directory` routes; drop migration `0002_universities.sql`; remove `data/universities.csv` + `data/university_courses.csv` from the seed pipeline (PRD §3 Non-Goals) | 0.5 d |
| 1.3 | Verify/extend `@theme` design tokens: teal/blue + orange/yellow palettes, radii, typography, dark mode | 1 d |
| 1.4 | Vendor remaining components via the shadcn CLI registries; verify Tailwind v4 + Base UI compatibility; port keyframes to `@theme` | 2 d |
| 1.5 | App shell: Efferd header/footer, root layout, `LazyMotion` provider, `useReducedMotion` gate | 1.5 d |
| 1.6 | ~~Migration `0002_assessment_profile.sql` on `assessments`~~ **Superseded:** `saved_results` (`0003`, `0004`) carries grade and age; school is never stored. | — |
| 1.7 | **Content track (parallel, schedule-critical):** finalize programs/careers datasets, RIASEC-tag everything, validate through `scripts/build-seed.mjs` (runs Wk 1–4) | — |
| 1.8 | CI: GitHub Actions running lint, typecheck, Vitest, and build on every PR; Conventional Commits enforced | 1 d |
| 1.9 | PostHog wiring (done, env-guarded); Sentry + Vercel Analytics still open; staging/production environment split | 1 d |

### Phase 2 — Profile Setup & Assessment Engine (Weeks 3–4)

*Dependencies: Phase 1 tokens and shell. Exit criteria: end-to-end profile → quiz flow producing a stable, tested Holland code.*

| # | Task | Effort |
|---|---|---|
| 2.1 | Static question bank (the instrument's 42 binary items, 7 per trait, verbatim) in `src/lib/riasec/questions.ts`; answer-key verification against the source | 1.5 d |
| 2.2 | Extend `useAssessmentStore` with profile fields (grade level, school) + validation; profile step UI per §2 mapping, inside the Focus Mode shell | 1.5 d |
| 2.3 | Pure scoring library `src/lib/riasec/scoring.ts`: tally → deterministic R→I→A→S→E→C tie-breaking → 3-letter code; **exhaustive unit tests incl. property-based determinism and the flat-profile edge case (PRD E1–E2)** | 2 d |
| 2.4 | Quiz UI per §2 mapping; keyboard-completable; route guards (no profile → redirect to profile; incomplete → no results) | 3 d |
| 2.5 | Refresh-resume flow from persisted state (shipped without a welcome-back prompt); in-memory fallback when localStorage is unavailable (no warning notice) | 1 d |
| 2.6 | Completion flow: finish screen → results; Results saves one `saved_results` row per session via `POST /api/results` silently (no UI, no retry, PRD E11); the ID goes into the PDF only; PostHog funnel events | 1.5 d |

### Phase 3 — Results Dashboard (Weeks 5–6)

*Dependencies: Phase 2 scoring; Phase 1 seed data. Exit criteria: the full core journey (land → profile → assess → results) works on staging.*

| # | Task | Effort |
|---|---|---|
| 3.1 | Results page: Holland-code reveal, radar chart, top-3 trait explanations | 2 d |
| 3.2 | ~~`match_courses` program cards~~ **Superseded by FR-5:** one card per code letter with all majors and pathways from `career-pathways.ts`, unranked | 1.5 d |
| 3.3 | ~~Career suggestion ranking~~ **Superseded by FR-5** (pathways shown in sheet order) | — |
| 3.5 | Saved results (`POST /api/results`, `saved-results-panel.tsx`; compare and delete were cut) and the admin page (`/admin`, per-admin email + password) (PRD FR-9, FR-10) | 2 d |
| 3.4 | Journey-aware navigation states + landing CTA swap; retake flow (clears the whole session, profile included, and returns to Profile Setup) | 1.5 d |

### Phase 4 — Export & Email Delivery (Weeks 7–8)

*Dependencies: Phase 3. Exit criteria: both export paths demoable on a mid-range Android phone.*

| # | Task | Effort |
|---|---|---|
| 4.1 | Encrypted pdfmake results PDF built in the browser, lazy-loaded; A4/grayscale verification (PRD FR-7) | 2 d |
| 4.2 | **`POST /api/send-results` route**: server-rendered PDF attachment (no photo) via nodemailer/Gmail SMTP; per-address (3/day) + per-network (20/hour) salted-hash limits in memory; honeypot; **raw email never stored — send and discard**; branded HTML body | 2.5 d |
| 4.3 | Email dialog UI: client validation, consent checkbox with DPA copy, success/failure toasts with retry, PDF fallback prompt on failure (PRD E8–E10) | 1.5 d |
| 4.5 | Career look: camera, MediaPipe face anchoring, career props, hand-sign effects, photo kept on the device and never emailed (PRD FR-11) | 3 d |
| 4.4 | Landing page final polish per §2 mapping; privacy notice page; OG images and metadata | 1.5 d |

### Phase 5 — Hardening & Launch (Weeks 9–10)

*Dependencies: everything. Exit criteria: launch.*

| # | Task | Effort |
|---|---|---|
| 5.1 | Playwright E2E journeys + visual-regression snapshots (protocol in §4). Started: recommendation-procedure spec done | 3 d |
| 5.2 | Lighthouse CI gate (≥ 90 Perf/A11y/SEO, mobile emulation) wired into Actions; fix regressions | 2 d |
| 5.3 | Accessibility audit: axe automated pass + manual keyboard/screen-reader pass; contrast verification in both themes | 1.5 d |
| 5.4 | Load sanity check: k6 against `/api/results` and `/api/send-results`; move in-memory rate limiters to a shared store if running more than one instance | 1 d |
| 5.5 | UAT with Philippine SHS students (Grade 11–12); iterate on findings | 2 d |
| 5.6 | Production promotion: custom domain, Gmail sending account + App Password, `ADMIN_PASSWORD` (first sign-in only, 16+ random characters), `ADMIN_SESSION_SECRET` and `ADMIN_BASE_URL` set, monitoring dashboards | 1 d |
| 5.7 | Strict nonce-based CSP in `proxy.ts` (headers today live in `next.config.ts`) | 1 d |

---

## 4. QA & Testing Protocol

**Unit (Vitest — already configured).** Highest-value targets: the scoring library (property-based tests — every possible answer set yields a valid 3-letter code; ties resolve by R→I→A→S→E→C; re-answering never corrupts totals — the store's subtraction logic in `setAnswer` gets explicit coverage) and profile validation. Coverage target ~90% on `src/lib/riasec/`.

**Integration.** React Testing Library for component behavior; route-handler tests (`src/app/api/**/route.test.ts`) with the repository/Supabase client and `nodemailer` mocked, covering validation, honeypot, rate limits and `not_configured`. Still open: a contract test that runs `supabase start` in CI against the real migrations and asserts the `saved_results` constraints match `validate-results.ts`.

**E2E (Playwright, `apps/web/tests/e2e`).** Written: `recommendation-procedure.spec.ts`, land on profile → full 42-tap quiz → results for 9 score patterns, with screenshots as verification evidence (`docs/VERIFICATION.md`). Still to write, four journeys: (1) land → profile → complete full assessment → results (code, majors, pathways, results ID present) → email dialog with the mailer mocked; (2) mid-quiz refresh → resume; (3) guard rails — `/results` without completion redirects, `/assessment` without profile redirects, invalid email blocked inline, consent unchecked blocks send; (4) Download PDF produces an encrypted file.

**Visual regression.** Playwright `toHaveScreenshot` per key page (landing, profile, quiz, results, print view) in **light and dark themes**, captured under `reducedMotion: 'reduce'` emulation so the global motion gate freezes every animation deterministically. Snapshots generated and compared on Linux CI only. A separate "animation smoke" spec runs with motion enabled and asserts every animated component mounts without console errors.

**Performance budgeting.** Lighthouse CI asserts ≥ 90 on every PR (mobile emulation, throttled CPU). Route-level JS budgets from `next build` output: landing ≤ ~180 KB gzipped. LCP < 2.5 s on throttled mid-tier mobile. Canvas-based background effects measured under CPU throttling — if any blows the budget, it is swapped for its CSS-gradient variant. Images through `next/image`; fonts subset and self-hosted.

**UAT.** Scripted sessions with Grade 11–12 students, validating the "Empathetic Guidance" thesis and the clarity of the majors and pathways shown, paired with PostHog funnels (per-question drop-off, results → export conversion) as the quantitative companion.

---

## 5. Risk Mitigation & Edge Cases

| Risk | Impact | Mitigation |
|---|---|---|
| **Next 16 breaking changes** vs Next 15 assumptions in registry docs and habit | Subtle build/runtime failures | `docs/Next16_Delta_Notes.md` maintained; versions pinned; CI build gate on every PR. |
| **Registry components assume Tailwind v3 + Radix** while the repo is Tailwind v4 + Base UI | Vendored components break or double-bundle | Vendor the full set in Phase 1 (task 1.4) to surface incompatibilities immediately; keep all fixes local to `components/{magic,aceternity}`. |
| **Animation weight degrades low-end mobile** (the primary audience) | Lighthouse < 90; students bounce | Global reduced-motion gate, `LazyMotion`, viewport-triggered animation only, CSS fallbacks for canvas effects, throttled-CPU perf tests in CI. |
| **Misaligned verdicts land badly** with students or educators | Trust damage, negative word of mouth | Insight copy reviewed in UAT (task 5.5); matrix versioned in one module with documented rationale; verdicts framed as guidance, never judgment. |
| **Email abuse / Data Privacy Act exposure** (psychometric results + email = sensitive personal information) | Legal and trust damage | No accounts; raw email never stored (salted hash in memory only, for rate limiting); explicit consent checkbox with DPA copy; versioned privacy notice accepted at Profile Setup; honeypot + per-address/per-network limits; encrypted PDF; Gmail App Password server-side only. |
| **In-memory rate limiters** reset on restart and count per instance | Limits weaker than they look when scaled out | Fine for one school's traffic; shared store before multi-instance deploys (task 5.4). |
| **Static program/career data goes stale** | Loss of user trust | Data edits via versioned CSV → seed pipeline shipped as reviewed PRs. |
| **Seed-data research slips** | Phase 3 blocked | Content track starts day one as a parallel workstream with a schema-validated CSV pipeline; Phase 3 can proceed on partial data. |
| **5,000 concurrent assessment sessions** | Degraded response times | Assessment is fully client-side; pages are static; the only write is one small `saved_results` insert per session. k6 sanity test in Phase 5. |

## Changelog

Newest first. Format: `- YYYY-MM-DD · area · what changed · why`.

- 2026-12-15 · testing · Task 5.1 started: recommendation-procedure E2E spec and `docs/VERIFICATION.md` (requirements matrix, test evidence, release controls). · Expert feedback items 2 to 4.
- 2026-12-07 · profile · Track then strand on Profile; migration 0010 added. · Strengthened SHS curriculum.
- 2026-11-20 · frontend · Task 2.5 states shipped behaviour only (no storage-failure warning). · Unbuilt requirement dropped.
- 2026-11-20 · docs · Architecture, DB table, component map and task rows updated to the shipped code: two route handlers, `/admin` with a shared password, migrations 0005 to 0007, no `LazyMotion`, no emailed photo, retake clears the profile, no results-ID UI. · Docs audit: every statement checked against the shipped site; the site was not changed.
- 2026-11-10 · frontend · FR-5 row updated: top-three cards are a carousel with rank banners (PRD FR-5.4). · Requested.
- 2026-11-09 · frontend/backend · Task 3.5's saved results is now a no-UI auto-save only: ID display, compare-by-ID, and delete are all gone from `saved-results-panel.tsx` and `/api/results/[id]`. · Requested removal of the results-ID feature from the Results page.
- 2026-11-09 · frontend/backend · Task 3.5's compare-by-ID is removed (saved results now auto-save + delete only). · Comparing was cut from the results page.
- 2026-10-27 · backend · Architecture, stack, database plan and component map rewritten to the shipped code (Next route handlers, `saved_results`, Gmail SMTP, pdfmake, admin page, career look). Tasks 1.6, 3.2, 3.3 marked superseded; 2.6, 4.1–4.3, 5.4–5.6 rewritten; 3.5, 4.5, 5.7 added; QA protocol updated. · The codebase is the plan of record.
