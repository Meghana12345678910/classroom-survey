# Classroom Survey

Phase 1 foundation: React, TypeScript, Vite, Tailwind CSS, and a basic landing page.
Phase 2 database setup and remote role verification are complete. Phase 3 provides instructor authentication and protected routes. Phase 4 provides the survey dashboard. Phase 5 adds the survey editor and a locally tested atomic save RPC; its remote installation and database-role verification are user-confirmed. Phase 6 adds activation-to-presentation, QR PNG download, and closing. Phase 7 adds the public student form with user-confirmed remote status lookup and submission verification. Phase 8 adds persistent anonymous browser tokens and duplicate rejection. Phase 9 adds the protected per-survey results dashboard. Phase 10 adds historical browsing with combined creation-date, title, and status filters. Phase 11 adds instructor CSV downloads. Desktop Excel CSV import is verified; Phase 12 adds survey duplication; live browser checks and deployment remain later work.

## Local development

Use Node.js 24 LTS and npm. Run commands from this directory (beside the specification files), not the nested `Classroom-Survey` directory.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The landing page remains public and links to `/login`. Instructor routes require the public Supabase configuration in `.env.local` and a permanent instructor account in your Supabase project. Do not share your password or session tokens.

## Checks

```sh
npm run typecheck
npm test
npm run verify:supabase
npm run lint
npm run format:check
npm run build
npm run preview
```

`build` type-checks the project and writes the production bundle to `dist/`.
`preview` serves that bundle locally. Use `npm run format` to format application and configuration files. The original specification files and TODO are excluded from automatic formatting.

The npm override selects patched `minimatch` 11 for the linting dependency tree to address advisory GHSA-g3hv-75wg-m249. Recheck the override when updating ESLint or typescript-eslint.

## Environment configuration

`.env.example` contains only the two public configuration names. Use `.env.local` for the Supabase project URL and publishable key. Run `npm run verify:supabase` to check client initialization without displaying the values or contacting Supabase. The landing page still works without environment configuration; the client is initialized lazily when instructor routes mount.

All `VITE_` values are exposed to the browser. Never use a secret key, service-role key, database password, or Cloudflare token in these variables. Local environment files, dependencies, and build output are ignored by Git.

## Structure

- `src/pages/`: landing, instructor login, survey dashboard, and survey editor.
- `src/auth/`: authentication provider, context, hook, and tests.
- `src/components/`: protected routes and survey cards.
- `src/lib/`: lazy Supabase client and dashboard survey data access.
- `public/`: reserved for static assets.
- `supabase/`: Phase 2 SQL, manual installation instructions, and local SQL tests.

See `Classroom_Survey_Web_App_Specification.md`, `DATABASE.md`, `API.md`, `UI.md`, and `TODO.md` for requirements and implementation scope. The Phase 2 SQL and remote verifier have already run successfully; do not rerun the initial schema. Phase 5 remote Save Draft verification is complete; Phase 6 is implemented and tested; Phase 7 is implemented and verified; Phase 8 is implemented and tested; Phase 9 is implemented and verified; Phases 10–15 have not been started. Phase 16 is post-MVP and excluded.

## Authentication behavior and verification

Instructor authentication uses `signInWithPassword`, `signOut({ scope: 'local' })`, `getSession`, and `onAuthStateChange`. Supabase persists the session and refreshes tokens. The provider unsubscribes on unmount and prevents stale session restoration from overriding newer auth events. The auth listener is synchronous, following [Supabase's event guidance](https://supabase.com/docs/reference/javascript/auth-onauthstatechange).

`/login`, `/dashboard`, and `/surveys/*` instructor paths share the provider. Protected paths wait for restoration, then redirect signed-out users to `/login`. The dashboard retains the instructor identity and logout. New/Edit routes show the editor; `/surveys/:id/present` shows the protected presentation. Results now opens the protected Phase 9 results page; duplication remains unavailable. Public routes are outside the provider. The public `/s/:slug` route now loads the student form through a separate anonymous client without requiring an account.

Tests mock the Supabase Auth boundary and use synthetic credentials, without loading `.env.local`. They verify UI integration and routing, not live account credentials or Supabase Auth configuration. RLS remains the database access boundary.

Before using instructor login, create or confirm your instructor account in Supabase Authentication → Users, with a password and confirmed email. Disable public signup and anonymous Auth sign-in, since this MVP grants instructor database access to every permanent authenticated account. No signup or password-reset workflow is implemented.

## Manual browser checks

1. Run `npm run dev` and open the printed local URL.
2. While signed out, open `/dashboard` and `/surveys/example/results` directly. Both should redirect to `/login` without displaying protected content.
3. From `/`, follow Instructor Login. Use Tab/Shift+Tab and Enter to operate the labeled email/password form. Empty fields should block submission.
4. Enter a valid instructor email with an incorrect password. Confirm a friendly error, a cleared password field, and an enabled retry button. No raw exceptions should appear.
5. Log in with the real instructor credentials. Confirm `/dashboard` and the correct email. Refresh the page: the session should restore and the dashboard remain accessible. Visiting `/login` while signed in should return to `/dashboard`.
6. Open `/dashboard` in a second tab on the same origin. Log out in the first tab; both should return to login. Try Back, refresh, and a direct dashboard URL; protected content should remain inaccessible.
7. While signed out, open `/s/example`. It should show Survey not found for a missing slug (after status-RPC provisioning), without a login redirect.
8. Check login/dashboard at 320px, 768px, desktop, and 200% zoom for readability, visible keyboard focus, and no horizontal scrolling.
9. Check the browser console for unexpected errors. Do not copy or share request payloads, session storage, or Auth response bodies; these contain credentials/tokens.
10. Run `npm run build` then `npm run preview` and repeat login, refresh, and logout using the preview origin. Sessions are scoped to their origin, so a fresh login may be needed on the preview port.

## Phase 4 dashboard and manual checks

The dashboard loads surveys newest first from Supabase and shows the title, labeled status badge, and creation date. Title search is case-insensitive and combines with the status filter. Successful mutations reload the list while retaining the search/filter. Delete checks the response count and gives a stronger warning for recorded responses; Archive preserves results. Loading, empty, retry, error, and pending states are included. Mutations are disabled during an outstanding operation.

New Survey and Edit now open the Phase 5 editor. Edit is offered for Draft and Closed surveys; the editor checks whether the selected survey is actually editable. Duplicate remains a navigation control to an unavailable route. View Results now opens the Phase 9 results page; actual cloning remains later work. Activate/Close use the existing Phase 2 RPCs. Phase 6 now adds activation-to-presentation and QR controls. Phase 4 itself requires no Supabase schema changes or new credentials.

The 27 dashboard/data-access tests use mocked Supabase boundaries. Real-account browser verification remains manual; automated tests do not claim live dashboard reads/writes were exercised.

1. Run `npm run dev`, log in, and open `/dashboard`. Check the instructor identity and logout still work. If no surveys exist, confirm the first-survey empty state.
2. For data-dependent checks, use disposable surveys. If needed, create two Draft survey rows in Supabase Table Editor. For each, add one `multiple_choice` question with the matching `survey_id` and position `1`, then two choices with the matching `question_id`, labels `A`/`B`, and positions `1`/`2`. Reload the dashboard. This is optional test data, not a schema migration or editor implementation.
3. Confirm titles, creation dates, and status labels. Search using mixed-case title text, combine with each status filter, then enter unmatched text and confirm the no-match state. Clear the controls.
4. Click New Survey and Edit to reach the editor. Duplicate still shows an unavailable destination page; View Results opens the Phase 9 results page. Return to the dashboard; navigation alone must not create surveys or duplicates.
5. Activate disposable survey A, then B. Confirm the replacement prompt, B becoming Active, and A becoming Closed after the list reloads. Cancel a replacement prompt first and confirm no status changes. Activation now opens the Present page; return to Dashboard to inspect both statuses.
6. Close B: first cancel and confirm it stays Active, then confirm and check Closed. Archive A: first cancel, then confirm and check Archived using the status filter. Archived cards must not offer Activate or Archive.
7. Delete only disposable data. Cancel once and confirm the survey remains, then confirm deletion and check it disappears after reload. To check the stronger warning, use a disposable survey with a recorded response; if needed add a response row in Table Editor with its `survey_id` and a unique synthetic `anonymous_token` of 16–128 characters. Expect the recorded count and recommendation to archive instead. Cancel to preserve it.
8. Temporarily set the browser Network panel to Offline, reload, and confirm a friendly loading error. Restore connectivity and use Retry loading surveys. Check failures do not falsely report successful mutations.
9. Check keyboard focus, confirmation dialogs, wrapping action controls at 320px/768px/desktop, and 200% zoom. Avoid sharing Auth requests or session tokens.
10. Run `npm run build` and `npm run preview`; repeat the dashboard smoke checks using the preview origin. No live browser checks were performed by the agent.

## Phase 5 editor setup and manual checks

The user confirmed successful execution of **`supabase/002_save_survey_draft.sql`** as `postgres`. It adds only the authenticated `save_survey_draft` RPC; existing tables and lifecycle functions are preserved. Local PostgreSQL tests passed, and the remote anonymous API rejection probe passed. The user also confirmed successful execution of **`supabase/verify_phase5.sql`**, verifying positive saves, persisted data, rollback, conflicts, edit locks, and permissions under remote database roles. Its fixture changes rolled back. No further Supabase SQL steps are needed for Phase 5; browser checks below remain manual. Do not rerun the initial schema, the save-function installation, or the local Auth bootstrap.

The editor uses one save transaction for metadata, questions, choices, and ordering. Existing edits carry the last-loaded `updated_at`; stale saves are rejected. A failed save rolls back replacements, and the UI retains edits. Active surveys must first be closed on the dashboard. Archived surveys and any survey with responses are locked to preserve data. A Closed survey with no responses can be edited and saved back to Draft. IDs remain stable while reordering. True / False has exactly two fixed answer labels. The Phase 6 Activate button validates and saves the draft before invoking activation, then opens the Present page. Save Draft still only saves.

1. With the save RPC installed, run `npm run dev`, log in, and choose New Survey. Check the title, optional description, initial Multiple Choice question, and two empty choices.
2. Save the empty form. Confirm field-level messages and that no survey row was created. Enter a title, question, and two choices. Add a second question, switch it to True / False, and check the fixed True/False labels.
3. Add choices and move choices/questions up and down. Confirm all entered text stays attached to the correct item. Cancel a Delete Choice/Delete Question confirmation and check nothing changes; confirm deletion and test the minimum-one-question/two-choice validation.
4. Save Draft. Confirm the URL becomes `/surveys/<id>/edit`. Return to Dashboard and verify the Draft card. Open Edit and refresh; confirm saved text, types, and order are restored. Change the description and save again; confirm the same survey is updated.
5. Open the same Draft in two tabs. Save in tab A, then try saving stale edits in tab B. Expect a conflict message and no overwrite. Keep any wanted tab-B edits before reloading.
6. Activate a disposable saved survey using the existing dashboard action. Visit its edit URL directly: expect a locked form and instructions to close it first. Close it on the dashboard; if it has no responses, Edit should work. A survey with responses must stay locked even after closing. Archived surveys must also be locked.
7. Go offline just before saving. Expect a friendly error and retained text. Restore connectivity and retry. For ambiguous network failures, inspect the same survey in a second tab before retrying; IDs are reused to avoid creating a duplicate survey.
8. Check Back to Dashboard and refresh/close with unsaved edits: confirm the app/browser warning. Browser history navigation is not intercepted; save before using the browser Back button.
9. Check keyboard access, labels, inline errors, wrapping reorder controls at 320px and 768px, and 200% zoom. Visit the new/edit routes while signed out and confirm login redirects.
10. Run `npm run build` and `npm run preview`; repeat create, save, refresh, and edit against the preview origin. Live account browser checks remain manual.

Automated editor tests mock the Supabase boundary. `supabase/tests/phase5.sql` tests the save function against disposable local PostgreSQL after the initial schema and Phase 5 function; it validates rollback, ordering, permissions, conflicts, and historical-data locks. It creates no committed fixtures and uses no real environment values.

## Phase 6 presentation and manual browser checks

No additional Supabase SQL or configuration is required. The unchanged Phase 2 `activate_survey` function generates/reuses the public slug, closes the previous active survey, and activates the selection in one transaction. Its unique index and locking behavior were verified in the earlier database tests. `close_survey` stops new submissions. This phase connects those functions to the frontend presentation workflow.

Dashboard activation opens `/surveys/:id/present`; an Active card also has Present QR. Editor Activate confirms replacement of any active survey, saves first, and then activates. If saving fails, activation is not attempted; if activation fails after a successful save, the form remains with its saved Draft. Save Draft retains its original behavior.

The presentation displays the title, a large 1024px PNG QR, a readable public URL built from the current browser origin, and a response count. Refresh count and status reloads both manually; there is no Realtime subscription or polling. Closing hides the QR, joining URL, and PNG download. Viewing a Draft, Closed, or Archived survey does not generate a joining QR. View Results now opens the protected Phase 9 results page. The QR encodes `/s/:slug`; that public page now shows the Phase 7 form for an active slug.

The 94-test suite includes real PNG generation and mocked-API UI tests; it does not claim live account browser actions or a physical camera scan were performed. Existing database invariants were previously verified remotely, not rerun against live data in this phase.

1. Run `npm run dev`, log in, create or edit a disposable survey with a valid question and choices, and click Activate. Confirm the replacement warning. Confirm navigation to `/surveys/<id>/present`, the correct title, a large QR, response count, and readable `/s/<slug>` URL.
2. Return to Dashboard and click Present QR on the Active card. Refresh that page directly; presentation should load. While signed out, its URL must redirect to `/login`.
3. Click Download QR Code. Open the PNG and check that it is a black-on-white square. Scan the displayed QR and downloaded PNG with a camera; both should encode exactly the readable fallback URL. The destination now shows the Phase 7 student form for the active survey, without requiring an account.
4. For a phone scan during local development, the phone must reach the origin in the QR. If needed run `npm run dev -- --host 0.0.0.0`, open the app on the computer using its LAN IP (for example `http://<PC-LAN-IP>:5173`), and use the same Wi-Fi on the phone. Generate the QR from that LAN-origin page, rather than from `localhost`.
5. Activate a second disposable valid survey from Dashboard. Confirm the previous survey is Closed and only the new one is Active. Try canceling the replacement prompt first and confirm that nothing changes. A Draft with no questions or invalid choices must fail activation with a friendly message.
6. On Present, click Refresh count and status; compare the displayed count with Supabase. No charts or automatic live updates are expected. If the survey is closed in another tab, refresh should remove its joining controls.
7. Click Close Survey. Cancel once and confirm it remains Active; then confirm closure. Check the closed message and removal of QR/download. Return to Dashboard and verify Closed. An old joining URL should not be presented as active again.
8. Test keyboard focus, 320px/mobile width, desktop/projector full-screen, and 200% zoom. Temporarily go offline and refresh presentation; expect a friendly error with Retry. Restore connectivity and retry. Close failures should leave the active presentation available for retry.
9. Run `npm run build` and `npm run preview`; repeat activation, presentation refresh, and PNG download on the preview origin. Verify its readable URL uses that origin. Production-domain verification remains part of deployment, not this phase.

## Phase 7 student survey setup and manual checks

If the verifier reports PostgreSQL `42883` for `get_public_survey_status`, the status helper is missing in that project. Run the full `003_public_survey_status.sql` first in the same project as the configured app; expect `PASS: get_public_survey_status(text) installed.` Then run the full verifier. If a prior failed query left an aborted transaction, run `ROLLBACK;` before retrying installation. The verifier now checks this prerequisite before creating fixtures.

The user confirmed successful execution of **`supabase/003_public_survey_status.sql`** and **`supabase/verify_phase7.sql`** in Supabase SQL Editor. Local PostgreSQL tests and the read-only `node scripts/verify-student-remote.mjs` check also passed. No further manual Supabase SQL is needed for Phase 7; do not rerun the installer. Do not rerun earlier schema installers or the local Auth bootstrap. The new function returns only `active`, `closed`, or `not_found` for an exact public slug. Draft/missing links are indistinguishable; no closed survey content or results become public. Tables, active-only RLS, and `submit_survey_response` remain unchanged. The verifier rolls back its fixtures, responses, and temporary lifecycle changes.

The public route is `/s/:slug`, matching the API, UI specification, and QR generation. It loads only the active survey's title, description, ordered questions, and choices. A dedicated anonymous Supabase client never inherits an instructor session, so students need no accounts even when testing in an instructor's browser. Every question requires one choice. The existing database submission RPC validates and inserts all answers atomically; the UI never directly inserts response/answer rows or reads results.

Phase 8 now persists the anonymous token in localStorage and reuses it after refresh, across tabs, and for different surveys on the same origin/profile. The existing RPC rejects a repeated token for the same survey. No local submitted flag or response data is stored; database uniqueness is authoritative. Friendly duplicate handling and preserved answers on retry remain. No results, charts, export, or future question types were added.

The 122-test suite includes student form/data-access/client-isolation tests plus all previous regressions. SQL verification tests anonymous reads, status privacy, stored submissions, and closure without committed fixtures. Real-device browser verification remains manual.

1. With the status helper installed and verifier passed, run `npm run dev`. As instructor, create a disposable survey with a description, one Multiple Choice question, and one True / False question. Save and activate it.
2. Open the Present page's public link in an incognito window while signed out. Confirm the correct title, description, question/choice order, large tap targets, and no login form, navigation menu, or instructor controls. Repeat in the instructor's browser; the student flow must still use anonymous permissions.
3. Submit with no selections, then with only one question answered. Confirm nearby errors, no success message, and no database response row. Use keyboard Tab/arrow keys/Space to select answers; each question's radio group must be independent.
4. Answer both questions and submit once. Confirm the disabled Submitting state followed by Thank you/Your response has been recorded, with no further submit action. In Supabase Table Editor verify one response and one answer per question for this disposable survey; do not share tokens or credentials. Refresh the instructor presentation count to confirm the increment.
5. Close the survey before opening its public URL in another tab. Confirm the closed message without questions/results. Also load while Active, select answers, close from the instructor tab, then submit; expect the closed message and no new response.
6. Open a nonexistent `/s/<slug>` link and a Draft-only slug if one exists. Confirm Survey not found. Open an Archived survey's old public link and confirm the closed message. Network failures must display a retryable error, not a false not-found state.
7. With an Active disposable survey loaded, go offline, select answers, and submit. Confirm a friendly error and preserved selections. Restore connectivity and retry. If the first request may have reached the server, the existing RPC may return Already submitted rather than create a duplicate; the page must not report unconfirmed success.
8. Check 320px/768px/desktop widths, 200% zoom, visible focus, readable text, full-width Submit, and radio-label tap targets. For a phone, generate the QR from an HTTPS or reachable LAN-origin page, not a computer-only localhost URL.
9. Run `npm run build` and `npm run preview`; repeat the public route and submission smoke checks on the preview origin. Instructor refresh/logout, editor saving, dashboard actions, QR generation/download, and presentation must continue working.

## Phase 8 duplicate submission protection and manual checks

No new Supabase SQL or configuration is required. The existing `responses_unique_student_per_survey` constraint on `(survey_id, anonymous_token)` and atomic `submit_survey_response` RPC are reused. Local PostgreSQL and concurrency tests confirmed token persistence, one accepted concurrent same-token submission, duplicate rejection without extra responses/answers, and permission to use the same token on another survey.

The browser creates an opaque cryptographic token on its first valid submission, stores it at `classroom-survey.anonymous-token.v1` in localStorage, and reuses it across refreshes, routes, tabs, and retries. Web Locks protect first-use initialization across tabs where supported. Without Web Locks, storage initialization uses a write/read-back check; the database still rejects duplicate submissions for any identical token. Storage exceptions, failed read-back, and malformed stored identities stop the submission and preserve answers. The app never silently rotates an existing invalid token or falls back to a temporary identity.

This is browser-based protection, not proof of a person's identity. Storage clearing, a different browser/profile/device, or a different origin (including a different hostname, protocol, or port) produces a different identity. Reopening the same survey ID retains its duplicate scope; a new survey ID allows a response from the same token. No persistent success flag, student account, results read, or new schema is used. The 133-test suite includes the storage and UI integration tests. `supabase/tests/phase8.sql` adds rollback-only local database assertions; the existing `scripts/test-database-concurrency.mjs` was also rerun successfully. Live browser checks remain manual.

1. Run `npm run dev`, create and activate a disposable survey as instructor, and open its public link. Answer all questions and submit. Confirm the success message and one stored response/answer set in Supabase.
2. In browser DevTools → Application/Storage → Local Storage for this exact origin, confirm the `classroom-survey.anonymous-token.v1` key exists. Refresh, answer, and submit again. Expect Already submitted, no second response/answer set, and no change to the original answers.
3. Open the same public URL in a second tab of the same browser/profile. Submit there and confirm duplicate rejection. Do not switch between localhost, LAN IP, or preview port during this check; they have separate origin storage.
4. Activate a different disposable survey. Submit using the same browser/profile and origin; it should succeed with the existing token. Reactivate the original survey and confirm another attempt remains rejected.
5. On an unsubmitted disposable survey, go offline after loading the form and submit. Confirm retained selections and a friendly error. Restore connectivity and retry. If the first request reached the server, expect Already submitted; otherwise expect success. Either way, only one response should exist for that token/survey pair.
6. In a fresh browser profile, block site storage while allowing the survey page to load. Answer and submit. Confirm a storage-permission error, retained answers, and no submission RPC request. Re-enable storage and retry successfully. Browser settings vary; this behavior is also covered by automated storage-exception tests.
7. Repeat the refresh, second-tab, and different-survey checks with `npm run build` and `npm run preview`, keeping the preview origin consistent. Recheck login/logout, survey editing, activation, QR presentation, and the public form. The existing Phase 9 results page should continue working; no additional result features are part of Phase 8.

## Phase 9 results dashboard and manual checks

The user confirmed successful execution of `supabase/004_survey_results.sql` and `supabase/verify_phase9.sql` as `postgres` in Supabase SQL Editor. No further manual SQL is required for Phase 9; do not rerun the installer. It adds only the read-only `get_survey_results(uuid)` RPC, with authenticated-only execution, an explicit permanent-user check, and caller RLS enforcement. Existing tables, policies, and lifecycle/submission functions are unchanged. The rollback-only verifier checks aggregation, ordering, zero-count choices, unanswered/unavailable choice handling, safe payloads, and access restrictions. A separate read-only check against the app's configured project confirmed anonymous callers cannot retrieve results.

`/surveys/:id/results` is protected and lazy-loaded. Each refresh obtains a consistent aggregate SQL snapshot instead of downloading all individual responses/answers or anonymous tokens. All choices remain present even when their count is zero. Choice percentages divide by the total survey response count and round to one decimal, so missing answers remain visible rather than inflating the selected choices' shares. Recorded answers with a null/unavailable choice are labeled separately from absent answer rows. Recharts bars are accompanied by an accessible numeric table with full labels, counts, and percentages.

The page has loading, retry/error, zero-response, and empty-question states, manual Refresh Results, Back to Dashboard, and an active-survey Present QR link. There is no Realtime or polling. A direct per-survey results route is the Phase 9 foundation; historical browsing/date filters remain Phase 10. CSV export remains Phase 11. No later-phase TODO items were checked.

Automated coverage now totals 156 passing tests, including 23 added cases for payload validity, exact numeric UI, refresh/retry, real Recharts SVG rendering, and error states. Local SQL tests and the user-confirmed remote verifier passed; their fixture changes rolled back. Live instructor/device browser checks remain manual.

1. Run `npm run dev`, log in, and click View Results on a disposable survey. Also use View Results from its Present page. Confirm the results URL, title, status, total response count, ordered questions/choices, and Back to Dashboard link. While signed out, opening the results URL must redirect to `/login`.
2. Before submitting any responses, confirm No responses yet, zero counts/percentages, and no NaN/Infinity labels. A Draft with no questions should show the empty-question message.
3. Submit to an active disposable survey from separate browser profiles as needed, respecting duplicate protection. With two selecting A and one selecting B, click Refresh Results and verify total 3, A = 2 / 66.7%, B = 1 / 33.3%, and zero counts for any other choice. Compare with Supabase Table Editor. Results should not change until refreshed.
4. Confirm each chart agrees with its table, including True/False choices. Check long choice text, keyboard navigation, 320px/768px/desktop widths, and 200% zoom. Counts and percentages must remain available without relying on color or hover tooltips.
5. The SQL verifier already exercises incomplete legacy answers and null choice references; confirm its successful result is recorded rather than modifying real student data to create those cases. If such data exists naturally, check that Unanswered and Unavailable choices are distinct and totals remain consistent.
6. Go offline and click Refresh Results. Expect a friendly error and no stale snapshot presented as current. Restore connectivity and click Refresh Results to recover. A nonexistent survey results URL should report Survey not found. A functioning active survey should offer Present QR with the correct existing presentation URL.
7. Run `npm run build` then `npm run preview` and repeat the results smoke checks on the preview origin. Verify login/logout, survey editing/saving, activation, QR download, public submissions, and duplicate prevention still work. No historical filter controls, CSV export, or live charts are expected yet.

## Phase 10 historical results and manual checks

The dashboard filters all survey metadata locally by title, status, and optional inclusive creation-date bounds. Dates use the browser's local calendar, matching the cards, rather than submission dates. Choose Closed or Archived to browse history and use View Results. Archive preserves responses; explicitly confirmed Delete still permanently cascades as specified. No Supabase migration, new service, credentials, or manual SQL is required. The existing installed results RPC is reused. The local-only `supabase/tests/phase10.sql` regression verifies unchanged aggregates and full response/answer rows after closing and archiving, then rolls back fixtures. Do not run local bootstrap SQL in Supabase.

1. Run `npm run dev` and sign in. Use a disposable survey with known responses. Record its results totals/counts/percentages, close it, choose Closed on the dashboard, and open View Results. Confirm identical results, Closed status, working Refresh Results, and no Present QR link. Refresh the results URL directly; it should restore the instructor session and results.
2. Archive that survey with confirmation. Choose Archived, search for a mixed-case portion of its title, and open View Results. Confirm identical counts, percentages, charts, and unanswered labels. In Supabase Table Editor, confirm the existing response/answer rows remain. Do not delete real survey data.
3. Set Created from and Created through to the survey's displayed local creation date. Confirm it remains visible. Change either bound to exclude it and expect no matching surveys. Test each bound alone, combine with title/status, then clear both and confirm the list is restored. These are survey creation dates, not response timestamps.
4. Set Created from later than Created through. Confirm the range error and no misleading matching cards. Correct the range and confirm recovery. Check keyboard navigation and date labels at mobile width and 200% zoom.
5. Open an empty Closed or Archived survey's results. Confirm no responses recorded, with no invitation to join. While signed out, open a historical results URL and confirm redirect to `/login`; public students must still have no results access.
6. Run `npm run build` then `npm run preview`; repeat the history/filter smoke checks and verify existing login/logout, new/edit/save, activation, QR presentation/download, public submissions, duplicate prevention, and active results still work. CSV export and survey duplication implementation remain later phases.

## Phase 11 CSV export and manual checks

No Supabase migration, new credentials, or packages are required. Export CSV on the protected results page reads the existing tables using the instructor client and RLS. It verifies a permanent authenticated user, paginates every collection, and excludes anonymous tokens. Exports include survey ID/title/description/status/creation timestamp, response ID/submission timestamp, and ordered question-text columns. Each response is one row; absent answers and unavailable choices are labeled separately. A zero-response export has only headers. Metadata is repeated per response to keep one rectangular CSV table.

UTF-8 with BOM supports Unicode; records use CRLF. All fields are quoted and embedded quotes doubled. Potential spreadsheet formula prefixes are neutralized with a leading apostrophe, including in question headers and metadata. Thus dangerous text is intentionally exported as literal text. A fixed export-start timestamp bounds submissions; direct paginated reads are not an atomic snapshot. Close a survey and avoid concurrent edits/deletion when exporting final totals. The export can include newer responses than the last manually refreshed chart.

Automated tests cover serialization, pagination beyond short server pages, authorization guards, failures without partial downloads, button states/retry, leaving the page mid-export, and download URL cleanup. Desktop Excel import is verified by `node scripts/verify-csv-excel.mjs` on Windows using installed Excel and synthetic data from the actual serializer. It checks Unicode, multiline/quoted fields, row counts, metadata/timestamps, formula protection, and empty exports. It uses the normal workbook-open CSV path; the legacy OpenText importer split multiline cells and is not recommended. No real survey data or environment credentials are read; fixtures are temporary and workbooks close without saving. LibreOffice, real browser downloads, and live instructor data reads remain manual. The Phase 11 spreadsheet TODO is now checked based on the successful desktop Excel verification.

1. Run `npm run dev`, sign in, open View Results for a disposable survey, and click Export CSV. Confirm a single `survey-<id>-results.csv` download. Check keyboard access and the disabled Exporting CSV state; existing charts should remain visible.
2. Use a closed survey with known Multiple Choice and True/False responses. Open/import the file in Excel and LibreOffice Calc with UTF-8, comma delimiter, and double-quote text delimiter. Confirm one data row per response, metadata, original submission timestamps, ordered question-text headers, and answers that agree with Supabase. Repeat for Archived results.
3. Before collecting responses on another disposable survey, use commas, quotes, line breaks, accented/non-Latin text, and question/choice text starting with `=`, `+`, `-`, or `@`. Export and confirm intact cell boundaries and literal text rather than formula execution. Spreadsheet apps may display the protective apostrophe.
4. Export a survey with no responses; confirm a header-only CSV. Do not alter real data to manufacture missing answers; automated cases cover unanswered and unavailable choices.
5. Go offline after loading results and attempt export. Confirm a friendly error, no partial download, and retained charts. Restore connectivity and retry. Leave the page while an export is pending and confirm it does not trigger a late download.
6. Sign out and open the results URL; confirm login redirect. Public student pages must have no export controls. Test mobile layout and existing refresh, login/logout, survey save, activation/QR, submissions, duplicate protection, and history filtering.
7. Run `npm run build` and `npm run preview`, then repeat the download/import smoke checks. Excel verification is recorded; report any additional browser or LibreOffice issues. Phase 12 implementation and checks are recorded below.

## Phase 12 survey duplication and manual checks

No new SQL or Supabase configuration is required: duplication uses the installed Phase 5 atomic Save Draft RPC, existing instructor reads, and existing protected routing. Dashboard Duplicate links now open a preview at `/surveys/:id/duplicate`. Create Draft Copy saves and opens the new editor. Simply visiting or refreshing the preview does not create data. The new Draft has fresh survey/question/choice UUIDs, Copy of naming, matching description/content/order, no public slug, and no copied responses/answers. The source is preserved, including its status and historical results.

The same target ID is reused on retry. When a save may have succeeded despite a failed HTTP response, the app reads that ID and checks its Draft status, zero responses, and matching content before opening it. If confirmation still fails, keep the page open to retry or inspect the dashboard before starting another copy. Incomplete legacy questions/choices are blocked by the existing saved-Draft validation; no partial copy is written. Automated tests mock Supabase; live browser writes remain manual.

1. Run `npm run dev`, sign in, and choose Duplicate on a disposable survey with a description, multiple ordered Multiple Choice questions, and True/False choices. Confirm the Copy of title and preview. Refresh before clicking Create Draft Copy; verify no new survey appears in another dashboard tab.
2. Click Create Draft Copy once. Confirm pending controls and redirect to `/surveys/<new-id>/edit`. Verify the title, description, question types/order, and choice text/order. Save an edit on the copy, then reload the original and confirm it is unchanged.
3. On the dashboard confirm the copy is Draft. In Supabase Table Editor verify fresh survey/question/choice IDs, no public slug, and zero responses/answers for the copy. Verify the source responses/answers and result totals remain unchanged.
4. Repeat duplication from Active, Closed, and Archived disposable sources, including one with responses. Confirm source status and the existing active survey are unchanged; every copy must be editable and Draft with empty results.
5. Go offline after loading a preview and click Create Draft Copy. Confirm a safe error. Restore connectivity and retry on the same page; confirm only one target copy. If a save may already have reached the server, check the dashboard before starting another copy. A missing source URL should show a retryable load error, with no writes.
6. Sign out and open a duplication URL directly; confirm redirect to `/login`. Check keyboard focus, mobile width, and existing login/logout, editor saving, activation/QR, submissions, results/history, and CSV export.
7. Run `npm run build` and `npm run preview`, then repeat the duplication smoke checks. No Phase 13 polish or Phase 16 features were added.

## Phase 13 UI polish and manual checks

All pages now share a PageLayout with a keyboard-visible Skip to main content link, focusable main landmark, long-text wrapping, and responsive spacing. Auth and lazy-route loading retain the same layout. Student pages still have no instructor navigation or authentication; the skip link is an accessibility aid. Error callouts now use a consistent border and high-contrast text/background; control borders are darker. Existing loading, empty, retry, and confirmation behavior is preserved.

Present Survey includes Projection mode. The title, black-on-white QR, URL, and response count remain visible while management links/buttons are hidden. Exit projection mode restores them. QR width is constrained by viewport height and container width. This is a presentation layout toggle, not browser fullscreen; use the browser's own fullscreen command if desired. Counts still refresh manually after exiting projection mode.

Eight added automated tests exercise keyboard focus/tab flow, student keyboard submission, projection toggling, selected CSS contrast ratios, and responsive sizing rules. The full suite passes 210 tests. These checks do not replace real-browser, screen-reader, or physical projector testing. No Supabase SQL, configuration, credentials, or packages are required. Phase 14 is not started.

1. Run `npm run dev`. On landing/login/dashboard/editor/duplicate/results/presentation and public student pages, press Tab. Confirm Skip to main content appears with a visible focus outline. Press Enter; confirm focus moves to the main content. Continue with Tab/Shift+Tab and confirm logical navigation with no keyboard trap.
2. Check each page at 320px, 400px, 768px, and desktop widths, then 200% zoom. Use long titles, descriptions, choices, and URLs. Confirm readable wrapping, no clipped controls or horizontal page overflow, stacked dashboard cards, and usable form/chart tables.
3. Use keyboard-only login, editor controls, and the student's radio groups (arrow keys/Space), then submit. Confirm visible focus, connected labels, independent radio groups, pending controls, validation messages, and submission confirmation. Verify announcements with a screen reader; automated tests do not establish screen-reader compatibility.
4. On disposable surveys, check loading, no surveys/no matches, zero responses, missing surveys, and offline retry states. Verify errors remain readable without color alone and no stale result snapshot is presented after refresh failure.
5. Try Delete with responses, Archive, Close, and editor question/choice deletion. Confirm the appropriate native dialog, keyboard cancellation without changes, and successful confirmation only on disposable data. Delete must retain its strong permanent-data-loss warning and Archive recommendation.
6. Activate a disposable survey and open Present Survey. Enter Projection mode using Enter, then exit using Space. Confirm QR/title/URL/count remain visible, management links hide and return, and no automatic refresh occurs. Use browser fullscreen and an actual classroom projector; scan from a phone at the intended distance and verify the correct public URL. Exit projection mode to refresh or close.
7. Run `npm run build` and `npm run preview`; repeat the layout/projection smoke checks. Recheck auth refresh/logout, save, duplication, public submission/duplicate rejection, history, charts, and CSV downloads. Report any browser, screen-reader, or projector issues before claiming those manual checks complete.

## Phase 14 testing

See [TESTING.md](TESTING.md) for the full coverage matrix, verification boundaries, repeatable commands, and exact remaining live acceptance checks. Final automated results: 210 Vitest tests and 20 Playwright cases passed across Chromium and Firefox; nine local PostgreSQL SQL suites, three concurrency scenarios, a 200-client local submission test, 11 remote anonymous probes, and desktop Excel CSV import also passed. Lint, formatting, and production build pass. No product bugs were confirmed and no application code/schema was changed. Phase 15 is not started.

`npm run test:browser` uses synthetic configuration and intercepted HTTP; it does not use `.env.local` or write remote data. `node scripts/verify-phase14-database.mjs` requires Docker and uses a disposable PostgreSQL 17 container. Browser tests require `npx playwright install chromium firefox`. The new Playwright dependency is development-only. Live instructor-account, phone/projector, screen-reader, preview integration, and hosted performance checks remain manual; passing automated tests does not claim those were performed.

## Phase 15 deployment preparation

See [DEPLOYMENT.md](DEPLOYMENT.md) for exact Cloudflare Pages entries, GitHub readiness, SPA routing, public environment setup, credential audit boundaries, Supabase prerequisites, and live acceptance steps. Deployment is not complete and every remote Phase 15 item remains unchecked. The existing remote `master` branch needs the local commits/changes pushed. Public signup is enabled in the configured Supabase project and must be disabled before production use. No Cloudflare site, production URL, Git push, or remote configuration change was made by the agent.

The build now runs a safe Pages-only public-variable check when Cloudflare supplies `CF_PAGES=1`. Node is pinned to 24.14.0 and Cloudflare native SPA fallback is used without a custom `_redirects` or top-level `404.html`. Local builds preserve their existing behavior. QR URLs continue to use the current browser origin; use the stable production origin when presenting.
