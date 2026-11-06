# Classroom Survey Web App — TODO

## Purpose

This roadmap breaks the implementation into small, testable phases ordered from foundational work to advanced features.

Phases 1 through 15 define the MVP workflow. Phases 1 and 2 are complete. Phase 3 authentication is implemented and covered by automated tests; live instructor-account browser checks remain manual. Phase 4 has not been started.

## Verified implementation status

Phase 1 now includes a React + TypeScript + Vite application, required dependencies, Tailwind integration, React Router, linting and formatting configuration, the initial folder structure, an empty environment example, and a basic landing page. The app lives beside these specification files. The nested `Classroom-Survey` repository was left untouched.

Verified: TypeScript checks, ESLint with zero warnings, Prettier checks, production build, installed dependency validation, and local HTTP checks for production HTML/JavaScript/CSS. Tailwind utility compilation and the two empty environment variables were also verified. The final dependency installation reported zero vulnerabilities. Browser visual and accessibility checks remain manual; see README.md.

Phase 2 includes a lazy Supabase client, credential-safe checks, `supabase/001_initial_schema.sql`, and local PostgreSQL integration/concurrency tests. The user confirmed successful execution of both the initial SQL and the entire `supabase/verify_phase2.sql` in Supabase SQL Editor. The remote verifier's final PASS establishes active-survey reads, denied result reads, valid atomic submissions, rejected duplicates and invalid questions/choices, instructor database CRUD access, and one-active-survey enforcement under database roles. Its ROLLBACK completed before the final PASS, so fixture data and lifecycle changes were not committed. Earlier anonymous API checks independently confirmed result-read and lifecycle-execution denials. No environment values were displayed. Database-role verification does not verify actual instructor sign-in or Auth account settings; those are separate from Phase 2 database behavior. Phase 3 implementation and verification limits are recorded below. Phases 4 through 15 remain pending; deployment has not been added.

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

Verification limit: a real instructor account has not been used in automated or manual browser tests by the agent. Confirm account setup/Auth restrictions and run the exact login, refresh, cross-tab logout, keyboard/mobile, and production-preview checks in README.md. These implementation checkboxes do not claim live sign-in was verified. The dashboard is only an identity/logout shell; survey data, management controls, and the Phase 4 dashboard layout remain unimplemented. Students are not required to authenticate; their survey UI remains Phase 7.

---

# Phase 4 — Instructor Dashboard

- [ ] Create the dashboard layout.
- [ ] Load surveys from Supabase.
- [ ] Display survey title, status, and creation date.
- [ ] Add status badges for Draft, Active, Closed, and Archived.
- [ ] Add a New Survey button.
- [ ] Add Edit action.
- [ ] Add Duplicate action.
- [ ] Add Delete action.
- [ ] Add Archive action.
- [ ] Add View Results action.
- [ ] Add Activate action.
- [ ] Add Close action.
- [ ] Add search by survey title.
- [ ] Add filtering by status.

---

# Phase 5 — Survey Editor

- [ ] Create a survey editor page.
- [ ] Add survey title field.
- [ ] Add optional description field.
- [ ] Add questions dynamically.
- [ ] Support Multiple Choice questions.
- [ ] Support True / False questions.
- [ ] Add answer choices dynamically.
- [ ] Reorder questions.
- [ ] Reorder choices.
- [ ] Delete questions.
- [ ] Delete choices.
- [ ] Validate required fields.
- [ ] Save a survey as Draft.
- [ ] Load an existing survey for editing.
- [ ] Prevent editing an active survey unless it is first closed.

---

# Phase 6 — Survey Activation

- [ ] Add activation logic.
- [ ] Ensure at most one survey is Active.
- [ ] Automatically close the previously active survey.
- [ ] Generate a public survey slug or identifier.
- [ ] Generate the public survey URL.
- [ ] Generate a QR code from the public URL.
- [ ] Create a Present Survey page.
- [ ] Display survey title and QR code.
- [ ] Display a readable fallback URL.
- [ ] Add a Close Survey button.
- [ ] Add a Download QR Code button.

---

# Phase 7 — Student Survey Page

- [ ] Create the public route `/s/:surveyId`.
- [ ] Load the requested active survey.
- [ ] Show an error if the survey does not exist.
- [ ] Show a message if the survey is closed.
- [ ] Render survey title and description.
- [ ] Render Multiple Choice questions.
- [ ] Render True / False questions.
- [ ] Validate required answers.
- [ ] Add Submit button.
- [ ] Store response and answers in Supabase.
- [ ] Show a submission confirmation page.
- [ ] Make the entire experience mobile friendly.

---

# Phase 8 — Duplicate Submission Protection

- [ ] Generate an anonymous browser token.
- [ ] Store the token in local storage.
- [ ] Save the token with each response.
- [ ] Prevent the same token from submitting twice to the same survey.
- [ ] Show a friendly message if a duplicate submission is attempted.
- [ ] Add a database uniqueness constraint if appropriate.

---

# Phase 9 — Results Dashboard

- [ ] Create a results page for each survey.
- [ ] Show total response count.
- [ ] Aggregate answers by question.
- [ ] Show counts for each choice.
- [ ] Show percentages for each choice.
- [ ] Add bar charts using Recharts.
- [ ] Clearly label unanswered questions.
- [ ] Add Refresh Results button.
- [ ] Add link back to the main dashboard.

---

# Phase 10 — Historical Results

- [ ] Allow viewing results for Closed surveys.
- [ ] Allow viewing results for Archived surveys.
- [ ] Add filtering by date.
- [ ] Add filtering by survey title.
- [ ] Preserve all historical response data.

---

# Phase 11 — CSV Export

- [ ] Add Export CSV button.
- [ ] Export survey metadata.
- [ ] Export one row per response.
- [ ] Include submission timestamp.
- [ ] Include each question and answer.
- [ ] Create safe CSV escaping.
- [ ] Test export with spreadsheet applications.

---

# Phase 12 — Survey Duplication

- [ ] Duplicate survey title and description.
- [ ] Duplicate questions.
- [ ] Duplicate answer choices.
- [ ] Create the copy in Draft state.
- [ ] Add "Copy of ..." naming.
- [ ] Redirect to the editor after duplication.

---

# Phase 13 — UI Polish

- [ ] Add consistent page layouts.
- [ ] Improve mobile responsiveness.
- [ ] Add loading states.
- [ ] Add empty states.
- [ ] Add error messages.
- [ ] Add confirmation dialogs for destructive actions.
- [ ] Improve QR-code presentation for classroom projection.
- [ ] Test accessibility and keyboard navigation.
- [ ] Improve color contrast.

---

# Phase 14 — Testing

- [ ] Test instructor login.
- [ ] Test survey creation.
- [ ] Test survey editing.
- [ ] Test activation.
- [ ] Test closing surveys.
- [ ] Test QR-code links.
- [ ] Test student submissions.
- [ ] Test duplicate-submission prevention.
- [ ] Test results calculations.
- [ ] Test CSV export.
- [ ] Test mobile layout.
- [ ] Test with at least two browsers.
- [ ] Test unauthorized access attempts.
- [ ] Test database Row Level Security.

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
