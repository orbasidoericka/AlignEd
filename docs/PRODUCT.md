<!-- Copyright (c) 2026 EdTech. All rights reserved. -->

# AlignEd — Product

Anonymous, web-based career-guidance platform for Philippine Senior High School students (Grade 11 and 12). One guided session, no accounts: a student describes their academic profile, completes a RIASEC (Holland Code) assessment, and receives a results dashboard with their Holland Code (up to three letters, only types that got Yes answers) and the college majors and related career pathways for each letter. Results leave the device as a PDF download or an emailed copy. Separately, a nameless record (scores, code, grade, strand, age, date) is saved under a random results ID for one year, only to feed aggregate statistics; students cannot look it up or delete it, and admins see these records on a private admin page behind a shared password.

**Source of truth:** `docs/AlignEd_PRD.md`. Anything outside the journey below is out of scope until the PRD changes.

## Audience

Grade 11 and 12 (Senior High) students in the Philippines, mobile-first on budget Android devices (360 px, variable connections). Two personas: the Grade 12 "Undecided Senior" narrowing down a college program before applications, and the Grade 11 "Early Explorer" who still has time to choose a path. Both are anonymous visitors under real decision pressure; the product must feel supportive, credible, and fast.

## The journey (strict, linear)

1. **Landing** (`/`) — value proposition, ~5-minute promise, journey-aware CTA, a short overview of Holland's theory of career choice (the six RIASEC types on Holland's hexagon), a lifetime "tests taken" tally (hidden when the count cannot be read), and a plain-language "How your code is scored" section with a worked example. An About Us page (`/about`) covers the team and credits the source instrument.
2. **Profile Setup** (`/assessment/profile`) — nickname (required, up to 8 uppercase letters/hyphens, never stored server-side; sent only inside an email request), grade level (11 or 12), SHS track (Academic or Tech-Pro) then a strand from that track's list, age (15 or older) and acceptance of the Data Privacy Policy and Terms and Conditions (all required). Client-side only.
3. **RIASEC Assessment** (`/assessment`) — 42 yes/no statements (English only for now; the Filipino version is built but hidden pending permission, PRD FR-3.8), one per screen, auto-advancing on each answer (an answered statement shows Next after Previous; an unanswered one can be skipped for later) with Previous to revise; localStorage resume, scoring by count (an ordered code only when the top three are distinct; a tie gives a code by place such as `R-I/A`, where tied types share one place and types ahead of the tie keep theirs, with each place and its score named; all six equal gives no code; scores are never given an interest level). Finished results stay on the device 30 minutes at most and vanish when the tab closes; Results shows the countdown. The statements are adopted from the Hawai'i Department of Education's 42-item RIASEC Interest Test (Holland's RIASEC Theory); the About Us page credits that source.
4. **Results** (`/results`) — Holland code + trait breakdown (an all-Yes or all-No answer set gets a fixed paragraph instead of a code, PRD FR-4.4), a rotating carousel of the three traits with a rank banner each and all majors and related pathways per code letter (traits are ranked, careers never), a "See the other types" popup with the #4 to #6 traits as the same cards (browse only), password-protected PDF download (with the selected SHS track, strand and age) and an emailed copy of the same PDF (without strand or age), optional career-look photo (face props, plus hand-sign effects; saved or shared from the device, never emailed), a share image of the code with no identifying data (device share menu or save). A results ID is saved server-side for the admin stats page; it is not shown on screen or printed in the PDF.

## Non-goals

No accounts or authentication. No university/HEI directory or school mapping. No PII at rest (email is send-and-discard; only a salted hash is kept for rate limiting; saved results carry no name, nickname, or school). No forums, counselor dashboards, AR beyond the in-browser career-look photo, or native apps. Compliant with the Data Privacy Act of 2012 (RA 10173).

## Register

Product app with one brand surface: the landing page is brand register (identity, warmth, persuasion); Profile, Assessment, and Results are product register (task-focused, consistent, calm). See `DESIGN.md`.

## Changelog
- 2026-12-15 · results · Tied and other no-code results list only the types that got a Yes in the carousel; types with no Yes answers are behind "See the other types". See PRD FR-5.4. · Expert test case.
- 2026-12-15 · results · Tied, undifferentiated and inconclusive results are labelled as such (never "invalid"); the undifferentiated statement no longer reads as a tie; opening Results early says how many statements are left. See PRD FR-4.6. · Expert review item 14.
- 2026-12-15 · results · Ties no longer hide a type that is clearly ahead: tied results get a code by place (`R-I/A`) with each place and score named and place banners on the cards; result wording never gives a score an interest level. Saved row and PDF password stay `TIED`. See PRD FR-4.2. · Expert review.
- 2026-12-14 · results · A result with no code shows all six types in the carousel, unranked. See PRD FR-5.4. · Requested.
- 2026-12-14 · results · Ties now give no code: a fixed statement names the tied types and suggests exploring, a counselor or a retake; no carousel, ranks or "top" wording for tied results; the optional "Arrange tied types" is removed; a line says each majors list comes from one type alone. See PRD FR-4.2, FR-5.4. · Expert guideline review.
- 2026-12-13 · results · Competing types never make a code longer than three: open places show as "?" slots with the competitors listed and offered when arranging; tie wording is now "equally endorsed". See PRD FR-4.2. · Requested.
- 2026-12-13 · results · A result where several types compete for the last top-three places is also headed "You are an …" with every competing type marked Tied. See PRD FR-4.2. · Requested.
- 2026-12-13 · results · The optional "Arrange tied types" button also covers results where several types compete for the last top-three places. See PRD FR-4.2. · Requested.
- 2026-12-13 · results · A tie inside the top three is headed as a code again ("You are an R-I-A"), with the tied types marked Tied and not ranked. See PRD FR-4.2. · Requested.
- 2026-12-13 · results · Tied results gain an optional "Arrange tied types" button; the student's order becomes their code on screen and in the PDF, share image and email, while the saved record stays tied. See PRD FR-4.2. · Requested.
- 2026-12-11 · results · Tie pop-up removed; tied types are shown as tied and a code is given only when the top three are distinct. See PRD FR-4.2. · Final validation guidelines.
- 2026-12-10 · results · "About your scores" card removed; the inconclusive note for a flat profile stays. See PRD FR-4.6. · Requested.
- 2026-12-10 · results · Results now state the limits of the scores, call a flat profile inconclusive, and word careers as options to explore. See PRD FR-4.6. · Reviewer comments.
- 2026-12-10 · results · Results scores card gains "See your answers": every statement with the student's Yes / No and its type. See PRD FR-4.5. · Requested.
- 2026-12-10 · results · The "See the other types" cards no longer show a rank or tie banner. See PRD FR-5.5. · Requested.
- 2026-12-10 · results · A code now holds only types that got Yes answers: one or two endorsed types give a one- or two-letter code with a short note; zero-score types are never added to fill three letters. See PRD FR-4.1, E3b. · Requested.
- 2026-12-10 · results · Ties for a top-three place are now chosen by the student in a pop-up on Results instead of the fixed R-I-A-S-E-C order. See PRD FR-4.2. · Requested.
- 2026-12-10 · results · Answering all Yes or all No now shows a fixed paragraph instead of the `R-I-A` code (page, PDF, share image), and admin stats record these as All Yes / All No. See PRD FR-4.4, E3, E3a. · Requested.
- 2026-12-07 · product · Profile Setup asks the SHS track (Academic or Tech-Pro) first, then a strand from that track's list; "Others" and the typed strand are gone; admin stats group strands by track. See PRD FR-2. · Matches the strengthened SHS curriculum.
- 2026-12-03 · admin · Forgot password tells you when the email is not an admin's. See PRD FR-10.4. · Requested.
- 2026-12-03 · admin · Admins now sign in with their own email and password, can change it, ask for an emailed reset link, and add or remove other admins on `/admin`. Students are unaffected; admin emails are staff data only. See PRD FR-10. · The shared password could not be rotated or attributed.
- 2026-12-03 · privacy · Data Privacy Policy v3.6 and Terms v1.2 now describe only what the system does (no Filipino claim, Gmail Sent copy, admin export, record cannot be singled out). See PRD FR-2. · Audit.
- 2026-12-01 · assessment · The quiz's "Back" button is now "Previous". See PRD FR-3. · Requested.
- 2026-11-29 · results · One scores card (graph + six bars), Disclaimer last, clearer other-types popup and email dialog. See PRD FR-4.3. · Requested.
- 2026-11-28 · results · Radar gains a key and named legend; emblem labels use the RIASEC type names; code bars take each type's color. See PRD FR-4.3. · Requested.
- 2026-11-28 · profile · Returning with an unfinished assessment offers "Continue Assessment" or "New Assessment". See PRD FR-2.2. · Requested.
- 2026-11-28 · nav · The hamburger menu no longer has a "Take Assessment" button; the hero button covers it. See PRD FR-1.2. · Requested: redundant.
- 2026-11-28 · landing · Phones and tablets show a "Take Assessment" button in the hero. See PRD FR-1.2. · Requested: the navbar button is hidden in the hamburger menu there.
- 2026-11-25 · profile · Age has no upper limit: any age from 15 up · older returning learners were blocked.
- 2026-11-25 · admin · Admin time filter is a dropdown (all time, 30 days to 10 years) with a custom From/To date range · the team asked for finer and custom ranges.
- 2026-11-25 · admin · Admin period filter is yearly: 1, 5 or 10 years, or all time · the team asked for yearly periods.

Newest first. Format: `- YYYY-MM-DD · area · what changed · why`.

- 2026-11-24 · profile · Age now accepts 15–30 (was 10–30) · a student entered 10, which is not a Senior High age.
- 2026-11-23 · admin · Admin period filter adds 1 year · the team asked for a yearly option.
- 2026-11-23 · results · Added the "See the other types" popup (ranks #4 to #6, same cards, browse only). · Requested.
- 2026-11-23 · profile/results · Profile Setup no longer asks for a school; the results PDF no longer prints the results ID. · Requested removal.
- 2026-11-22 · admin · Admin page and Excel export filter by period (last 7 days to 6 months, or all time) as well as by grade · the team asked to filter results by when they were saved.
- 2026-11-20 · docs · Corrected: saved record is not for student comparison; email PDF omits strand, age and school; quiz Next/Skip; landing tally and About page named. · Docs audit: every statement checked against the shipped site; the site was not changed.
- 2026-11-20 · about/profile · About Us drops the language options row (Filipino on hold); scoring notice reopens on an empty Profile Setup. See PRD FR-1.8, FR-2.3. · Requested.
- 2026-11-20 · assessment · Language toggles hidden; English only until the Filipino version is cleared. See PRD FR-3.8. · Awaiting permission to use the Filipino version.
- 2026-11-17 · about · About Us credits the adopted instrument and the Filipino translation review. See PRD FR-1.8. · Acknowledge the instrument's source.
- 2026-11-16 · landing · Holland theory overview section after the hero. See PRD FR-1.7. · Requested: explain the RIASEC theory before the steps.
- 2026-11-15 · email · Results email sends only the PDF; the career-look photo is no longer attached · requested: the email carries only the results PDF.
- 2026-11-15 · admin · Admin page moved from a secret link to `/admin` with a shared password sign-in · the link could leak.
- 2026-11-10 · results · The trait carousel is a rotating ring: second trait peeks left, third peeks right. See PRD FR-5.4. · Requested design.
- 2026-11-10 · results · The top three traits are a swipeable carousel with a rank banner on each card. See PRD FR-5.4. · Requested: swipe through the top three and see the rank at a glance.
- 2026-11-10 · profile · Profile Setup opens with a scoring-procedure notice ("How your code is scored", English and Filipino), acknowledged with "I understand", once per tab. See PRD FR-2.3. · Requested: students should know how the code is counted before they start.
- 2026-11-09 · results · Removed the "Your results ID" panel from Results entirely (no display, copy, or delete). The save that feeds the admin stats page still runs, silently, with nothing on screen for it. · Requested removal of the results-ID feature from the Results page.
- 2026-11-09 · results · Removed compare-by-ID from Results (PRD FR-9.3 cut); the results ID is now kept only as a record, save and delete unchanged. · Comparing was cut from the results page.
- 2026-11-08 · results · Results can share an image of the code, with no identifying data (PRD FR-12). · Students asked to post their result.
- 2026-11-05 · product · Landing explains how the code is scored (PRD FR-1.6). · Transparency about the scoring before students start.
- 2026-11-04 · product · Terms/Privacy card heading and link renamed "Data Privacy Policy and Terms and Conditions"; the privacy notice, About page, admin page, and results-saved copy no longer state the one-year retention period or the "compare later" purpose. · Removal requested; the server-side one-year expiry is unchanged.
- 2026-11-04 · product · Profile Setup accepts an "Others" strand (typed text stays on the device and in the PDF). · Covers strands not in the list.
- 2026-11-04 · product · Privacy notice is now the plain-language "Terms and Conditions and Data Privacy Policy" and lists all data collected (PRD Profile Setup). · Students and parents can see exactly what is collected.
- 2026-11-04 · results · Career look reacts to hand signs with decorative effects (FR-11.3) · interactivity in the camera
- 2026-11-02 · results · Results shows a lifetime countdown; finished results wiped on tab close · shared-device privacy
- 2026-10-31 · product · Assessment statements can be shown in Filipino (PRD FR-3.8). · Wider reach for Filipino-speaking students.
- 2026-10-27 · product · Audience narrowed to Grade 11–12; profile adds age + privacy acceptance; results describe majors/pathways, encrypted PDF, career look. · Matches the shipped code and the updated PRD.
