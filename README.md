# Classroom Survey

Phase 1 foundation: React, TypeScript, Vite, Tailwind CSS, and a basic landing page.
Phase 2 database setup and remote role verification are complete. Phase 3 provides instructor authentication and protected routes. Phase 4 provides the survey dashboard. Phase 5 adds the survey editor and a locally tested atomic save RPC; its remote installation and database-role verification are user-confirmed. Phase 6 adds activation-to-presentation, QR PNG download, and closing. Student forms, results, duplication, and deployment remain later work.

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

See `Classroom_Survey_Web_App_Specification.md`, `DATABASE.md`, `API.md`, `UI.md`, and `TODO.md` for requirements and implementation scope. The Phase 2 SQL and remote verifier have already run successfully; do not rerun the initial schema. Phase 5 remote Save Draft verification is complete; Phase 6 is implemented and tested; Phases 7–15 have not been started. Phase 16 is post-MVP and excluded.

## Authentication behavior and verification

Instructor authentication uses `signInWithPassword`, `signOut({ scope: 'local' })`, `getSession`, and `onAuthStateChange`. Supabase persists the session and refreshes tokens. The provider unsubscribes on unmount and prevents stale session restoration from overriding newer auth events. The auth listener is synchronous, following [Supabase's event guidance](https://supabase.com/docs/reference/javascript/auth-onauthstatechange).

`/login`, `/dashboard`, and `/surveys/*` instructor paths share the provider. Protected paths wait for restoration, then redirect signed-out users to `/login`. The dashboard retains the instructor identity and logout. New/Edit routes show the editor; `/surveys/:id/present` shows the protected presentation. Results and duplication destinations remain unavailable. Public routes are outside the provider. Student pages belong to Phase 7; `/s/:slug` currently shows an unavailable page without requiring an account.

Tests mock the Supabase Auth boundary and use synthetic credentials, without loading `.env.local`. They verify UI integration and routing, not live account credentials or Supabase Auth configuration. RLS remains the database access boundary.

Before using instructor login, create or confirm your instructor account in Supabase Authentication → Users, with a password and confirmed email. Disable public signup and anonymous Auth sign-in, since this MVP grants instructor database access to every permanent authenticated account. No signup or password-reset workflow is implemented.

## Manual browser checks

1. Run `npm run dev` and open the printed local URL.
2. While signed out, open `/dashboard` and `/surveys/example/results` directly. Both should redirect to `/login` without displaying protected content.
3. From `/`, follow Instructor Login. Use Tab/Shift+Tab and Enter to operate the labeled email/password form. Empty fields should block submission.
4. Enter a valid instructor email with an incorrect password. Confirm a friendly error, a cleared password field, and an enabled retry button. No raw exceptions should appear.
5. Log in with the real instructor credentials. Confirm `/dashboard` and the correct email. Refresh the page: the session should restore and the dashboard remain accessible. Visiting `/login` while signed in should return to `/dashboard`.
6. Open `/dashboard` in a second tab on the same origin. Log out in the first tab; both should return to login. Try Back, refresh, and a direct dashboard URL; protected content should remain inaccessible.
7. While signed out, open `/s/example`. It should show Page not available, without a login redirect. No student page has been implemented yet.
8. Check login/dashboard at 320px, 768px, desktop, and 200% zoom for readability, visible keyboard focus, and no horizontal scrolling.
9. Check the browser console for unexpected errors. Do not copy or share request payloads, session storage, or Auth response bodies; these contain credentials/tokens.
10. Run `npm run build` then `npm run preview` and repeat login, refresh, and logout using the preview origin. Sessions are scoped to their origin, so a fresh login may be needed on the preview port.

## Phase 4 dashboard and manual checks

The dashboard loads surveys newest first from Supabase and shows the title, labeled status badge, and creation date. Title search is case-insensitive and combines with the status filter. Successful mutations reload the list while retaining the search/filter. Delete checks the response count and gives a stronger warning for recorded responses; Archive preserves results. Loading, empty, retry, error, and pending states are included. Mutations are disabled during an outstanding operation.

New Survey and Edit now open the Phase 5 editor. Edit is offered for Draft and Closed surveys; the editor checks whether the selected survey is actually editable. Duplicate and View Results remain navigation controls to unavailable routes. Actual cloning and results display remain later phases. Activate/Close use the existing Phase 2 RPCs. Phase 6 now adds activation-to-presentation and QR controls. Phase 4 itself requires no Supabase schema changes or new credentials.

The 27 dashboard/data-access tests use mocked Supabase boundaries. Real-account browser verification remains manual; automated tests do not claim live dashboard reads/writes were exercised.

1. Run `npm run dev`, log in, and open `/dashboard`. Check the instructor identity and logout still work. If no surveys exist, confirm the first-survey empty state.
2. For data-dependent checks, use disposable surveys. If needed, create two Draft survey rows in Supabase Table Editor. For each, add one `multiple_choice` question with the matching `survey_id` and position `1`, then two choices with the matching `question_id`, labels `A`/`B`, and positions `1`/`2`. Reload the dashboard. This is optional test data, not a schema migration or editor implementation.
3. Confirm titles, creation dates, and status labels. Search using mixed-case title text, combine with each status filter, then enter unmatched text and confirm the no-match state. Clear the controls.
4. Click New Survey and Edit to reach the editor. Duplicate and View Results should still show an unavailable destination page. Return to the dashboard; navigation alone must not create surveys or duplicates.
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

The presentation displays the title, a large 1024px PNG QR, a readable public URL built from the current browser origin, and a response count. Refresh count and status reloads both manually; there is no Realtime subscription or polling. Closing hides the QR, joining URL, and PNG download. Viewing a Draft, Closed, or Archived survey does not generate a joining QR. View Results is still an unavailable route until Phase 9. The QR encodes `/s/:slug`; that public page still shows Page not available until Phase 7.

The 94-test suite includes real PNG generation and mocked-API UI tests; it does not claim live account browser actions or a physical camera scan were performed. Existing database invariants were previously verified remotely, not rerun against live data in this phase.

1. Run `npm run dev`, log in, create or edit a disposable survey with a valid question and choices, and click Activate. Confirm the replacement warning. Confirm navigation to `/surveys/<id>/present`, the correct title, a large QR, response count, and readable `/s/<slug>` URL.
2. Return to Dashboard and click Present QR on the Active card. Refresh that page directly; presentation should load. While signed out, its URL must redirect to `/login`.
3. Click Download QR Code. Open the PNG and check that it is a black-on-white square. Scan the displayed QR and downloaded PNG with a camera; both should encode exactly the readable fallback URL. The destination currently shows Page not available, without requiring a student account; the survey form is Phase 7.
4. For a phone scan during local development, the phone must reach the origin in the QR. If needed run `npm run dev -- --host 0.0.0.0`, open the app on the computer using its LAN IP (for example `http://<PC-LAN-IP>:5173`), and use the same Wi-Fi on the phone. Generate the QR from that LAN-origin page, rather than from `localhost`.
5. Activate a second disposable valid survey from Dashboard. Confirm the previous survey is Closed and only the new one is Active. Try canceling the replacement prompt first and confirm that nothing changes. A Draft with no questions or invalid choices must fail activation with a friendly message.
6. On Present, click Refresh count and status; compare the displayed count with Supabase. No charts or automatic live updates are expected. If the survey is closed in another tab, refresh should remove its joining controls.
7. Click Close Survey. Cancel once and confirm it remains Active; then confirm closure. Check the closed message and removal of QR/download. Return to Dashboard and verify Closed. An old joining URL should not be presented as active again.
8. Test keyboard focus, 320px/mobile width, desktop/projector full-screen, and 200% zoom. Temporarily go offline and refresh presentation; expect a friendly error with Retry. Restore connectivity and retry. Close failures should leave the active presentation available for retry.
9. Run `npm run build` and `npm run preview`; repeat activation, presentation refresh, and PNG download on the preview origin. Verify its readable URL uses that origin. Production-domain verification remains part of deployment, not this phase.
