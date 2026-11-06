# Classroom Survey Web App — TODO

## Purpose

This roadmap breaks the implementation into small, testable phases ordered from foundational work to advanced features.

Phases 1 through 15 define the MVP workflow. Phases 1 and 2 are complete. Phases 3 and 4 are implemented and covered by automated tests; live instructor-account browser checks remain manual. Phase 5 is complete, with local automated tests and user-confirmed remote Save Draft verification. Phase 6 is implemented and tested; live presentation browser checks remain manual. Phase 7 is implemented and verified with local automated tests, user-confirmed remote SQL verification, and a read-only app connection check. Phase 8 is implemented and verified with automated frontend and local database/concurrency tests. Phase 9 is implemented and verified with automated tests and user-confirmed remote SQL verification. Phase 10 is implemented and verified with automated UI/data-access tests and local PostgreSQL retention tests; live instructor browser checks remain manual.

## Verified implementation status

Phase 1 now includes a React + TypeScript + Vite application, required dependencies, Tailwind integration, React Router, linting and formatting configuration, the initial folder structure, an empty environment example, and a basic landing page. The app lives beside these specification files. The nested `Classroom-Survey` repository was left untouched.

Verified: TypeScript checks, ESLint with zero warnings, Prettier checks, production build, installed dependency validation, and local HTTP checks for production HTML/JavaScript/CSS. Tailwind utility compilation and the two empty environment variables were also verified. The final dependency installation reported zero vulnerabilities. Browser visual and accessibility checks remain manual; see README.md.

Phase 2 includes a lazy Supabase client, credential-safe checks, `supabase/001_initial_schema.sql`, and local PostgreSQL integration/concurrency tests. The user confirmed successful execution of both the initial SQL and the entire `supabase/verify_phase2.sql` in Supabase SQL Editor. The remote verifier's final PASS establishes active-survey reads, denied result reads, valid atomic submissions, rejected duplicates and invalid questions/choices, instructor database CRUD access, and one-active-survey enforcement under database roles. Its ROLLBACK completed before the final PASS, so fixture data and lifecycle changes were not committed. Earlier anonymous API checks independently confirmed result-read and lifecycle-execution denials. No environment values were displayed. Database-role verification does not verify actual instructor sign-in or Auth account settings; those are separate from Phase 2 database behavior. Phase 3 implementation and verification limits are recorded below. Phase 5 save RPC deployment and remote verification are confirmed. Phase 6 verification is recorded below. Phase 7 verification is recorded below. Phase 8 verification is recorded below. Phase 9 verification is recorded below. Phase 11 CSV export is complete with automated tests and a verified desktop Excel import; live browser download checks remain manual. Phase 12 duplication is implemented and verified with automated tests; live instructor browser checks remain manual. Phase 13 UI polish is implemented and covered by automated checks; real-browser, screen-reader, and projector checks remain manual. Phases 14 and 15 have not been started.

---

# Phase 1 — Project Setup

- [x] Create a new React + TypeScript project with Vite.
- [x] Add Tailwind CSS.
- [x] Add React Router.
- [x] Add Supabase JavaScript client.
- [x] Add Recharts.
- [x] Add QR code generation package.
- [x] Create the initial project folder structure.
- [x] Add `.env.example` with Supabase environment variable names.
- [x] Configure ESLint and formatting.
- [x] Create a basic home page.
- [x] Verify the project builds successfully.

---

# Phase 2 — Supabase Project and Database

Local preparation (separate from remote provisioning):

- [x] Initialize the Supabase client from local environment configuration without displaying values or contacting the remote database.
- [x] Prepare `supabase/001_initial_schema.sql` with tables, constraints, indexes, timestamps, RLS, lifecycle RPCs, and atomic student submission.
- [x] Verify schema behavior, permissions, RLS, submission validation, and lifecycle/submission concurrency in disposable local PostgreSQL.

Remote provisioning is confirmed by the user's successful execution of `supabase/001_initial_schema.sql`. Remote behavior verification is confirmed by the user's successful execution of the entire `supabase/verify_phase2.sql` as `postgres`, returning `PASS: Remote Phase 2 database-role verification; all fixture changes rolled back.` No additional setup or verification SQL is needed for Phase 2. Do not rerun the initial setup file. Never run `supabase/tests/local_bootstrap.sql` remotely. Instructor login and Auth configuration are not claimed as tested by the database-role verifier.

- [x] Create a Supabase project.
- [x] Create the `surveys` table.
- [x] Create the `questions` table.
- [x] Create the `choices` table.
- [x] Create the `responses` table.
- [x] Create the `answers` table.
- [x] Add foreign-key constraints.
- [x] Add database indexes.
- [x] Add timestamps.
- [x] Add survey-status validation.
- [x] Create Row Level Security policies.
- [x] Verify students cannot read survey results.
- [x] Verify anonymous students can read active surveys.
- [x] Verify anonymous students can submit responses.
- [x] Verify authenticated instructors have full access.
- [x] Verify remotely that only one survey can be active.
- [x] Verify remotely that duplicate submissions are rejected.
- [x] Verify remotely that invalid questions or choices are rejected.
- [x] Confirm the remote verification transaction rolled back its fixture data and lifecycle changes.

Evidence: `node scripts/verify-phase2-remote.mjs` previously passed eight remote anonymous API checks. Its empty survey result and rejected nonexistent-survey submission were not treated as positive-flow verification. The subsequently confirmed remote SQL verifier supplied the positive fixture-based checks and all remaining database-role assertions. Local SQL integration/concurrency tests and rollback-verifier validation also passed. All Phase 2 items are checked; later-phase status is tracked below.

---

# Phase 3 — Instructor Authentication

- [x] Create the instructor login page.
- [x] Connect login to Supabase Auth.
- [x] Add logout.
- [x] Create an authentication context/provider.
- [x] Create a protected-route component.
- [x] Redirect unauthenticated users to login.
- [x] Show the logged-in instructor in the dashboard.

Verified implementation: 20 Vitest/Testing Library tests cover real UI/provider/route integration with a mocked Supabase Auth boundary. They verify email/password login wiring, required fields, friendly errors without raw SDK details, loading controls, logout success/failure, restoration on direct load, auth-event updates, stale-session race prevention, anonymous-account rejection, listener cleanup, public-route access, and instructor identity. Supabase client persistence and automatic token refresh are explicitly configured. Lint, formatting, and TypeScript/production build pass.

Verification limit: a real instructor account has not been used in automated or manual browser tests by the agent. Confirm account setup/Auth restrictions and run the exact login, refresh, cross-tab logout, keyboard/mobile, and production-preview checks in README.md. These implementation checkboxes do not claim live sign-in was verified. Phase 3 originally provided only the identity/logout shell; Phase 4 dashboard additions are recorded below. Students are not required to authenticate; their survey UI remains Phase 7.

---

# Phase 4 — Instructor Dashboard

- [x] Create the dashboard layout.
- [x] Load surveys from Supabase.
- [x] Display survey title, status, and creation date.
- [x] Add status badges for Draft, Active, Closed, and Archived.
- [x] Add a New Survey button.
- [x] Add Edit action.
- [x] Add Duplicate action.
- [x] Add Delete action.
- [x] Add Archive action.
- [x] Add View Results action.
- [x] Add Activate action.
- [x] Add Close action.
- [x] Add search by survey title.
- [x] Add filtering by status.

Verified scope: New/Edit/Duplicate/View Results are dashboard navigation actions to reserved routes only; editor, actual cloning, and results screens remain later phases. Delete/Archive execute against the existing schema with confirmation, response-aware deletion warnings, and checked mutation results. Activate/Close call the existing Phase 2 RPCs; no QR/presentation workflow was added. Loads and successful mutations show clear state and reload survey data; search and status filters combine and remain selected. No SQL or Supabase configuration changes were made.

Verification: 27 new dashboard/data-access tests plus 20 existing authentication tests pass (47 total). Tests cover loading/retry/empty states, titles/dates/badges, search/filter combinations, navigation targets, confirmations and cancellation, response-count safety, mutation pending/error behavior, refresh after activation, and Supabase query/RPC wiring without raw error exposure. Authentication regression tests remain passing. Lint and TypeScript/production build pass. These checks mock the API boundary; real instructor browser reads/mutations remain manual in README.md. No later-phase checklist items are checked.

---

# Phase 5 — Survey Editor

- [x] Create a survey editor page.
- [x] Add survey title field.
- [x] Add optional description field.
- [x] Add questions dynamically.
- [x] Support Multiple Choice questions.
- [x] Support True / False questions.
- [x] Add answer choices dynamically.
- [x] Reorder questions.
- [x] Reorder choices.
- [x] Delete questions.
- [x] Delete choices.
- [x] Validate required fields.
- [x] Save a survey as Draft.
- [x] Load an existing survey for editing.
- [x] Prevent editing an active survey unless it is first closed.

Verified locally: editor UI and data-access tests cover new/existing routes, field validation, optional description, both question types, add/delete/reorder behavior without losing text, confirmation cancellation, fixed True/False choices, read-only guards, pending/error states, and save request/navigation wiring. Existing authentication/dashboard regression tests remain passing. The new `supabase/002_save_survey_draft.sql` adds only an instructor save RPC over the existing tables. Disposable PostgreSQL tests verify atomic creation/replacement, rollback after a failed write, ordering, stale-update rejection, active/archived/response-bearing locks, and execution permissions.

The user confirmed successful remote execution of `supabase/002_save_survey_draft.sql`. A remote anonymous API probe in `scripts/verify-editor-remote.mjs` independently verified that Save Draft rejects anonymous callers without creating data. The user subsequently confirmed that `supabase/verify_phase5.sql` worked successfully in Supabase SQL Editor. This verifies positive atomic saves, persisted data/order, rollback after invalid replacements, stale-update rejection, active/archived/response-bearing locks, and permissions under database roles. Its transaction rolled back fixture changes before reporting success. All 15 Phase 5 items are now checked. No further manual Supabase steps are required for Phase 5. Real-account browser create/edit/save verification is still manual; see README.md. No remote SQL was applied by the agent, no secrets were displayed, and no Phase 6 activation/QR implementation was added.

---

# Phase 6 — Survey Activation

- [x] Add activation logic.
- [x] Ensure at most one survey is Active.
- [x] Automatically close the previously active survey.
- [x] Generate a public survey slug or identifier.
- [x] Generate the public survey URL.
- [x] Generate a QR code from the public URL.
- [x] Create a Present Survey page.
- [x] Display survey title and QR code.
- [x] Display a readable fallback URL.
- [x] Add a Close Survey button.
- [x] Add a Download QR Code button.

Verified scope: dashboard activation navigates to the protected `/surveys/:id/present` page; the editor saves before activating and preserves a successfully saved Draft if activation fails. Both use the existing `activate_survey` RPC. The one-active index, previous-survey closing, and generated UUID slug are the unchanged Phase 2 backend behavior previously verified remotely and in local concurrency tests. No new Supabase SQL, schema, grants, or credentials were required.

The Present page shows a large black-on-white QR, the same readable current-origin `/s/:slug` URL, instructor-only response count, a manual count/status refresh, confirmed Close using `close_survey`, and PNG download. Closing or refreshing an inactive survey hides QR joining controls. QR failures retain the fallback URL when available. Presentation and editor route bundles are loaded lazily. Results remains an unavailable destination, and `/s/:slug` remains the public unavailable page until Phase 7; no student submission UI was added.

Verification: full automated suite passes (94 tests, including 25 added cases and updated dashboard/editor regression assertions). Tests cover protected presentation routing, save-before-activate ordering, confirmation cancellation, activation/save failures, dashboard navigation, current-origin URL construction, actual 1024px PNG generation, matching image/download data, counts, refresh, close success/failure, inactive states, and loading/QR errors. Lint, formatting, and TypeScript/production build pass without build-size warnings. Real-account browser presentation, PNG download, and phone scan checks remain manual in README.md. No Phase 7 or later checklist items are checked.

---

# Phase 7 — Student Survey Page

- [x] Create the public route `/s/:slug` (consistent with API.md, UI.md, and the QR URL).
- [x] Load the requested active survey.
- [x] Show an error if the survey does not exist.
- [x] Show a message if the survey is closed.
- [x] Render survey title and description.
- [x] Render Multiple Choice questions.
- [x] Render True / False questions.
- [x] Validate required answers.
- [x] Add Submit button.
- [x] Store response and answers in Supabase.
- [x] Show a submission confirmation page.
- [x] Make the entire experience mobile friendly.

Verified locally: public lazy-loaded student route without an Auth provider, ordered question/choice loading, semantic radio groups and large mobile touch targets, required-answer validation, pending controls, atomic submission through the unchanged Phase 2 RPC, success confirmation, friendly validation/network errors, and retained answers on retry. A separate anonymous Supabase client does not inherit an instructor session. Full automated suite passes (122 tests; 28 new cases), with lint, formatting, and TypeScript/production build passing. Local PostgreSQL tests verify active-only reads, status-only closed/archived lookup, hidden draft/missing links, results privacy, anonymous submission persistence, and rejection after closing. Real-account/device browser checks remain manual.

The user confirmed successful execution of `supabase/003_public_survey_status.sql` followed by `supabase/verify_phase7.sql` in Supabase SQL Editor. This verifies the status-only lookup, active-only anonymous content reads, hidden draft/missing links, results privacy, anonymous submission persistence, and rejection after closure; fixtures rolled back. A subsequent `node scripts/verify-student-remote.mjs` check independently passed against the configured app project without exposing values or writing remote data. The lookup returns no titles, IDs, questions, answers, or results. All 12 Phase 7 items are checked; no further manual Supabase steps are needed for this phase.

An initial remote verification attempt failed with PostgreSQL `42883` because the status function was absent. This was resolved by running the installer before the verifier; the user subsequently confirmed success and the read-only app connection check passed. The failed attempt was not counted as verification. Installer confirmation and a verifier preflight now make this prerequisite explicit.

At completion of Phase 7, the required RPC token was held only in page memory. Phase 8 now adds persistent browser identity as recorded below. Results, export, and later features remain untouched.

---

# Phase 8 — Duplicate Submission Protection

- [x] Generate an anonymous browser token.
- [x] Store the token in local storage.
- [x] Save the token with each response.
- [x] Prevent the same token from submitting twice to the same survey.
- [x] Show a friendly message if a duplicate submission is attempted.
- [x] Add a database uniqueness constraint if appropriate.

Verified implementation: the first valid submission reads or creates one cryptographic 32-character token in localStorage under `classroom-survey.anonymous-token.v1`. It is reused across reloads, tabs, retries, and different surveys on that origin/profile. Web Locks serialize first-use initialization where available; other browsers use localStorage with a read-back check. Missing/unavailable writes or malformed stored identities fail closed with retained answers and a friendly error instead of sending an ephemeral token. No local submitted flag is trusted as database authority; duplicate attempts reach the existing atomic RPC and receive the existing friendly Already submitted state.

Verification: full automated suite passes (133 tests; 11 added cases). Tests cover persistence, reuse after page remount, network retries, different-survey reuse, storage failures, malformed identities, Web Lock/fallback paths, and duplicate messages. Disposable PostgreSQL assertions in `supabase/tests/phase8.sql` confirm the existing `(survey_id, anonymous_token)` uniqueness constraint, stored token, rejection without extra rows or overwritten answers, different-survey reuse, and protection after reactivation. The existing local concurrency script also passed with one accepted same-token submission. Lint, formatting, and TypeScript/production build pass. The unchanged backend constraint/RPC were already remotely verified in Phase 2; no new remote writes or schema changes were needed here.

Scope/limits: this identifies a browser profile on one origin, not a person. Clearing site storage, using another browser/profile/device, or switching origin creates a different identity. Initial cross-tab identity creation is serialized only where Web Locks is available. Real-browser refresh/two-tab/storage-permission checks remain manual in README.md. No results, charts, or other Phase 9 features were added.

---

# Phase 9 — Results Dashboard

- [x] Create a results page for each survey.
- [x] Show total response count.
- [x] Aggregate answers by question.
- [x] Show counts for each choice.
- [x] Show percentages for each choice.
- [x] Add bar charts using Recharts.
- [x] Clearly label unanswered questions.
- [x] Add Refresh Results button.
- [x] Add link back to the main dashboard.

Verified implementation: protected, lazy-loaded `/surveys/:id/results` uses the read-only `get_survey_results` aggregation RPC from `supabase/004_survey_results.sql`. One SQL snapshot computes totals, ordered questions/choices, zero-count choices, and percentages without downloading individual responses or anonymous tokens. Percentages use total survey responses, rounded to one decimal; unanswered counts are separate from recorded answers with unavailable/null choices. Each question includes a Recharts bar chart and an accessible numeric table. The page includes loading/error/empty states, manual refresh, an existing active-survey Present QR link, and Back to Dashboard. No Realtime, polling, date filters, historical browsing controls, or CSV export were added.

Verification: 23 new automated cases pass, including actual Recharts SVG rendering, results payload validation, counts/percentages, zero and missing data, unanswered/unavailable states, manual refresh, retry, navigation, and stale-data removal on refresh failure. Full suite: 156 passed. Lint, formatting, and TypeScript/production build pass. Local PostgreSQL tests in `supabase/verify_phase9.sql` verify aggregation/rounding, zero denominators, ordering, empty questions/choices, missing/null choices, safe payloads, anonymous denial, anonymous-Auth-user denial, and caller RLS preservation; fixtures roll back.

The user confirmed successful remote execution of `supabase/004_survey_results.sql` followed by `supabase/verify_phase9.sql`. A separate `node scripts/verify-results-remote.mjs` check passed against the configured app project, confirming anonymous access is denied without reading results or writing data. Tables, RLS policies, and prior functions are unchanged. No further Supabase steps are required for Phase 9. Live instructor browser/chart/refresh checks remain manual in README.md. Phase 10 verification is recorded below; Phase 11 verification is recorded below; Phase 12 verification is recorded below; Phase 13 verification is recorded below; Phase 14 and later checklist items remain unchecked.

---

# Phase 10 — Historical Results

- [x] Allow viewing results for Closed surveys.
- [x] Allow viewing results for Archived surveys.
- [x] Add filtering by date.
- [x] Add filtering by survey title.
- [x] Preserve all historical response data.

Verified: the dashboard combines the existing case-insensitive title/status filters with inclusive Created from/Created through controls using local survey creation dates. Either endpoint may be omitted; reversed ranges show an accessible error. Closed and Archived cards retain View Results links, and their protected results page supports counts, percentages, charts, unanswered labels, and manual refresh without joining controls. Empty historical surveys do not invite students to join. Filtering only reads existing metadata; it does not mutate responses.

Verification: eight added automated cases pass; the full suite passes 164 tests. Local `supabase/tests/phase10.sql` verifies instructor results after activation/closing and archiving, unchanged aggregates, and byte-equivalent JSON representations of the complete stored response/answer rows; fixture changes roll back. Existing archive-only updates and response-aware deletion warnings remain covered. Lint, formatting, and production build pass. No migration, RLS change, remote write, or additional Supabase setup is required; the previously confirmed results RPC is reused. Live browser checks remain manual in README.md. Explicit confirmed deletion still cascades as specified; historical retention applies while surveys are retained or archived. Phase 11 verification is recorded below.

---

# Phase 11 — CSV Export

- [x] Add Export CSV button.
- [x] Export survey metadata.
- [x] Export one row per response.
- [x] Include submission timestamp.
- [x] Include each question and answer.
- [x] Create safe CSV escaping.
- [x] Test export with spreadsheet applications.

Verified implementation: the protected results page provides Export CSV with pending/error/retry behavior and browser download cleanup. Authenticated permanent instructors read only the selected survey through existing RLS. Explicit field lists exclude anonymous tokens. All question, choice, response, and answer reads are paginated, including when a server returns less than the requested page size. The CSV has survey metadata columns, response IDs, original submission timestamps, ordered question-text headers, one row per response, selected choice text, and distinct unanswered/unavailable labels. Empty surveys produce headers only. UTF-8 BOM, CRLF records, quoted/escaped fields, and formula-prefix neutralization support spreadsheet imports.

Verification: 20 added automated cases; full suite 184 passed. Tests cover Unicode, commas/quotes/newlines, malicious formula prefixes, pagination, authentication rejection, safe failures without partial downloads, UI pending/retry/unmount behavior, and object URL cleanup. Lint, formatting, and production build pass. No packages, SQL migrations, Supabase configuration changes, or remote writes were required. Desktop Excel verification now passes through its normal CSV open path using synthetic exports from the actual serializer. It checks row/column counts, metadata, timestamps, Unicode, quotes, multiline cells, True/False answers, unanswered labels, literal formula-like headers/answers, and header-only empty exports. The repeatable check is `node scripts/verify-csv-excel.mjs` (Windows with Excel installed); temporary fixtures are removed and workbooks closed without saving. The legacy Excel OpenText path split multiline fields incorrectly; normal CSV opening passed without application changes. LibreOffice and live browser download checks remain unverified. All seven Phase 11 items are checked; this does not claim every spreadsheet importer was tested. See README.md. The fixed timestamp cutoff excludes newly arriving submissions, but multiple direct reads are not a database snapshot; close a survey before exporting final totals and avoid concurrent deletion/editing. Phase 12 verification is recorded below.

---

# Phase 12 — Survey Duplication

- [x] Duplicate survey title and description.
- [x] Duplicate questions.
- [x] Duplicate answer choices.
- [x] Create the copy in Draft state.
- [x] Add "Copy of ..." naming.
- [x] Redirect to the editor after duplication.

Verified implementation: existing dashboard Duplicate links open protected, lazy-loaded `/surveys/:id/duplicate`. Opening or refreshing only loads a preview; Create Draft Copy explicitly writes and then redirects to the persisted copy editor with replacement navigation. Metadata and ordered Multiple Choice/True-False questions/choices are copied under fresh UUIDs with Copy of naming. Source status, slug, timestamps, responses, and answers are not copied. All four source statuses are supported, including surveys with responses. Existing Save Draft validation blocks incomplete legacy content instead of persisting a partial copy.

The installed Phase 5 `save_survey_draft` RPC atomically creates the Draft without modifying the source or activating it. Retries retain the same new identity; if a save response was lost, recovery reads that identity and accepts only matching Draft content with zero responses. Errors remain safe and retryable; unmounting suppresses late navigation. No schema, grants, packages, secrets, or new remote SQL are needed.

Verification: 18 added cases; full suite 202 passed. Tests cover all source statuses, fresh IDs/order/metadata, no lifecycle or response copying, the actual Save Draft serializer through a mocked Supabase boundary, lost-response recovery and mismatches, pending/error/retry behavior, preview without writes, incomplete content, navigation, and signed-out route protection. Lint, formatting, and production build pass. These tests do not claim a live instructor account was used to create remote copies; exact browser checks remain in README.md. All six Phase 12 items are checked. Phase 13 verification is recorded below.

---

# Phase 13 — UI Polish

- [x] Add consistent page layouts.
- [x] Improve mobile responsiveness.
- [x] Add loading states.
- [x] Add empty states.
- [x] Add error messages.
- [x] Add confirmation dialogs for destructive actions.
- [x] Improve QR-code presentation for classroom projection.
- [x] Test accessibility and keyboard navigation.
- [x] Improve color contrast.

Verified implementation: shared PageLayout across all pages, auth restoration/errors, unavailable routes, and lazy-route loading provides consistent main landmarks, a keyboard skip link, long-text wrapping, and responsive spacing. Existing page-specific widths and minimal public-student UI are retained. Small-screen padding, constrained controls, darker control borders, visible focus, and consistent high-contrast error callouts improve usability. Existing loading/empty/error states and native destructive confirmation dialogs are retained and covered by regression tests, including response-aware Delete warnings and Archive preservation.

Present Survey adds an explicit keyboard-operable Projection mode toggle. It emphasizes the existing black-on-white QR, readable URL and response count, constrains the QR to viewport/container bounds, and hides management/navigation controls until exiting. No fullscreen permission, polling, Realtime, or database changes are introduced.

Verification: eight added automated cases; full suite 210 passed. Keyboard tests exercise skip-to-main focus, subsequent tab navigation, radio selection/submission, and projection entry/exit. Stylesheet checks verify contrast ratios for body/error text and focus indicators, plus responsive QR/skip styling. Existing frontend regressions cover loading/empty/error states and destructive confirmation/cancellation. Lint, formatting, and production build pass. These checks establish the tested implementation, not comprehensive WCAG compliance: real-browser reflow/zoom, native dialog keyboard behavior, screen-reader announcements, and actual projector/phone scans remain manual in README.md. All nine Phase 13 items are checked at this documented verification scope. Phase 14 has not begun.

---

# Phase 14 — Testing

- [x] Test instructor login.
- [x] Test survey creation.
- [x] Test survey editing.
- [x] Test activation.
- [x] Test closing surveys.
- [x] Test QR-code links.
- [x] Test student submissions.
- [x] Test duplicate-submission prevention.
- [x] Test results calculations.
- [x] Test CSV export.
- [x] Test mobile layout.
- [x] Test with at least two browsers.
- [x] Test unauthorized access attempts.
- [x] Test database Row Level Security.

Verified Phase 14 automated scope: 210/210 Vitest tests and 20/20 Playwright cases (10 each in Chromium and Firefox), including real browser UI/layout, actual SDK HTTP wiring with synthetic intercepted responses, QR PNGs/public links, CSV downloads, auth/route behavior, create/edit/reordering/validation, lifecycle, submissions/duplicates/closed links, counts/charts/history, duplication, mobile reflow, keyboard access, and loading/error recovery.

Database verification: all nine local SQL suites passed against the actual existing schema/functions/RLS on disposable PostgreSQL 17 with an Auth-role shim; three concurrency scenarios passed. A 200-client local pgbench test stored 200 responses and 200 answers successfully. Existing remote anonymous probes passed 11 safe read/rejection checks; no active rows were present, so this is not a new positive remote active-read claim. Earlier user-confirmed remote role verification remains the evidence for privileged remote fixtures. Desktop Excel synthetic CSV import passed. Lint, formatting, and production build pass.

No confirmed product bugs were found; no application code or schema was changed. Test harness issues were corrected without altering product behavior. These checkboxes record the tested boundaries, not live instructor-account or physical-device acceptance. Live Supabase Auth/browser writes, real QR/projector scans, screen readers, production-preview integration, and hosted performance remain manual in `TESTING.md`, which maps every required behavior to evidence and provides exact acceptance steps. No credentials were displayed or remote fixtures written. Phase 15 has not begun.

---

# Phase 15 — Deployment

- [ ] Push the project to GitHub.
- [ ] Create the Cloudflare Pages site.
- [ ] Connect Cloudflare Pages to the GitHub repository.
- [ ] Configure production environment variables.
- [ ] Deploy the application.
- [ ] Configure SPA routing.
- [ ] Verify production login.
- [ ] Verify QR codes point to the production URL.
- [ ] Test student submissions in production.
- [ ] Test instructor results in production.

Local preparation only (remote deployment is not complete): `.node-version` pins tested Node 24.14.0; custom `_redirects` rules were removed after Cloudflare reported wildcard rewrite loops; native SPA fallback is retained without a top-level `404.html`; a Cloudflare-only build preflight validates required public environment names without printing values. Added representative production-origin QR tests and repeatable build/artifact/credential/Auth-setting audits. Exact repository/branch/root/build/output/environment entries and the acceptance sequence are in `DEPLOYMENT.md`.

Readiness limits: origin is `Meghana12345678910/classroom-survey`, branch `master`, repository root contains package.json. Remote master still points to the Phase 1 commit at inspection time, and local deployment changes still need to be committed and pushed. The scoped Git-history/working-file audit found no configured local values or checked secret patterns; private environment/build artifacts remain ignored. Public Supabase Auth settings confirm email/password enabled and anonymous Auth disabled, but public signup is currently enabled and must be disabled before production use. Private Site URL/redirect settings and actual instructor login remain manual.

Local verification passed: 218 unit/component tests, 20 Chromium/Firefox browser cases, ESLint, formatting, production build with simulated Cloudflare build-time configuration, and HTTP deep-link/static-asset checks. Production QR tests use representative Pages/custom-domain origins; they do not claim a live host was verified.

All remote items above remain unchecked, including SPA routing: the local rule file and preview checks do not prove deployed edge behavior. No Cloudflare site was created, no Git push/deployment was performed, no remote Auth setting was changed, and no live production URL has been supplied. Await the URL and verify the corresponding tasks before marking them complete. Phase 16 remains outside scope.

---

# Phase 16 — Post-MVP Enhancements

Outside the MVP and assignment implementation scope. Do not implement these items during Phases 1 through 15; they require a separate future request.

- [ ] Add live updating results with Supabase Realtime.
- [ ] Add question bank.
- [ ] Add survey import/export as JSON.
- [ ] Add Markdown import.
- [ ] Add short-answer questions.
- [ ] Add checkbox questions.
- [ ] Add rating-scale questions.
- [ ] Add numeric questions.
- [ ] Add AI-assisted question generation.
- [ ] Add LMS integration.
- [ ] Add multiple instructors.
- [ ] Add course and semester organization.
- [ ] Add analytics across multiple surveys.
