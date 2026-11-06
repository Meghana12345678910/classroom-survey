# Phase 14 testing evidence and acceptance

Phase 14 only. No product features, schema migrations, or application-code changes were made. Phase 15 has not begun.

## Final automated results

| Check                                  | Result                                                            | Verification boundary                                                                        |
| -------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Vitest                                 | 210/210 passed, 19 files                                          | Components, real providers/routing, serializers, SDK wiring with mocked service boundaries   |
| Playwright                             | 20/20 passed: 10 Chromium + 10 Firefox                            | Real React app, browser layout, actual Supabase SDK, synthetic intercepted HTTP responses    |
| PostgreSQL acceptance                  | 9 SQL suites passed                                               | Actual existing schema/functions/RLS on disposable PostgreSQL 17 with a local Auth-role shim |
| Database concurrency                   | 3 scenarios passed                                                | Concurrent activations, duplicate submissions, closing during submission                     |
| Classroom capacity                     | 200/200 transactions passed; 200 responses and 200 answers stored | 200 local pgbench clients, 8 worker threads; not hosted HTTP capacity                        |
| Remote Supabase probes                 | 11 checks passed                                                  | Existing anonymous read/rejection scripts; no fixture data written                           |
| Excel                                  | Passed                                                            | Installed desktop Excel importing synthetic output from the actual CSV serializer            |
| ESLint / formatting / production build | Passed                                                            | Current local project                                                                        |

The framework total is **230 tests, 230 passed, 0 failed**. SQL suites, concurrency/load checks, remote probes, and Excel verification are listed separately rather than counted as individual framework tests. Initial harness failures were corrected (CORS response headers, editor region selector, existing save-message text, and SDK retry timing). The new SQL test was corrected to call student submission as `anon`, matching the intentional execute grant. These were test-harness issues, not product bugs. **Confirmed product bugs: 0; product fixes: 0.**

## Coverage

| Required behavior                                              | Evidence                                                                                                                                                                                                |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instructor login, incorrect login, logout, refresh restoration | Auth component/provider tests and both browser engines through the actual Auth SDK with intercepted HTTP                                                                                                |
| Protected routes and unauthorized attempts                     | All instructor destinations redirect while signed out; anonymous API contract browser case; actual SQL RLS/grant tests and remote anonymous probes                                                      |
| Survey creation/editing, MC, True/False, validation            | Browser create/save/edit/reload plus editor tests and actual Save Draft SQL suites                                                                                                                      |
| Question/choice reordering                                     | Browser UI reorder and persisted payload checks; editor and SQL ordering assertions                                                                                                                     |
| Activation, one active, closing                                | Both browser engines; actual SQL uniqueness/lifecycle tests and concurrency checks                                                                                                                      |
| QR generation and links                                        | Actual browser 1024px QR PNG, matching current-origin public link, student destination; QR helper unit tests                                                                                            |
| Student loading, submissions, required answers                 | Both browser engines, student unit/integration tests, actual anonymous SQL flow                                                                                                                         |
| Duplicate protection                                           | Browser refresh retry/localStorage, unit tests, uniqueness/RPC SQL, concurrent duplicate attempts                                                                                                       |
| Closed/missing surveys and closing during submission           | Both browser engines, status helper SQL and concurrent closing test                                                                                                                                     |
| Results counts/percentages/charts                              | Both browsers render real Recharts bars and numeric tables; actual SQL counts, rounding, unanswered/unavailable and empty data                                                                          |
| Historical results                                             | Closed/Archived browser navigation/filtering, SQL retention, original results preserved                                                                                                                 |
| CSV export                                                     | Real browser download with timestamp/question headers and one row per response; escaping, Unicode, formulas, pagination tests; actual Excel import                                                      |
| Duplication                                                    | Both browser engines; fresh IDs, content/order, Draft/no slug/no responses; actual save/activate/submit/close/archive/copy SQL regression                                                               |
| Mobile layout and keyboard                                     | Both engines at 320/768/1280px; overflow checks across seven routes, long title, 44px radio-label targets, skip focus, keyboard radio selection, projection sizing; component keyboard submission tests |
| Loading/empty/error/retry states                               | Both engines with delayed/failing HTTP fixtures plus existing pending/error component tests                                                                                                             |
| Database RLS                                                   | Nine actual local SQL suites, prior user-confirmed remote role verifiers, rerun current remote anonymous permission probes                                                                              |

## Repeatable commands

Run from `classroom-survey/`:

```sh
npm ci
npx playwright install chromium firefox
npm test
npm run test:browser
node scripts/verify-phase14-database.mjs
node scripts/verify-csv-excel.mjs
npm run lint
npm run build
npm run format:check
```

The browser suite starts an isolated Vite server on `127.0.0.1:4174` with hard-coded synthetic public configuration and an isolated environment directory. It does not read `.env.local` or submit to the real Supabase project. Each browser test gets fresh in-memory fixtures. Local Playwright traces/results are ignored by Git. This is a development-server browser test; the production bundle is separately built but is not claimed to have undergone the same browser suite.

The database runner requires Docker and PostgreSQL 17 (the runner starts a disposable container, installs the existing four SQL files, executes tests, and stops/removes its own container). The Auth shim emulates database roles/JWT claims and does not implement Supabase Auth. Never run `supabase/tests/local_bootstrap.sql` in Supabase. The load fixture exists only in the discarded container. The concurrency script accepts `SURVEY_TEST_CONTAINER` so it can use the runner's isolated instance. No schema migration or new manual Supabase SQL is required.

Excel verification requires Windows with installed/activated desktop Excel and runs invisibly against temporary synthetic CSV files. No Excel workbook is saved. LibreOffice and Safari/WebKit are not verified.

The existing remote probes were rerun with the configured public key without printing configuration or result data:

```sh
node scripts/verify-phase2-remote.mjs
node scripts/verify-editor-remote.mjs
node scripts/verify-student-remote.mjs
node scripts/verify-results-remote.mjs
```

The configured project returned no active surveys during the anonymous probe. Its successful empty read is **not** positive active-row verification. Positive role-based remote flows are supported by the user's earlier successful rollback SQL verifiers; they were not newly executed remotely in Phase 14. No instructor credentials were supplied or used by this suite.

## Exact remaining manual acceptance checks

Use disposable test surveys on the actual configured Supabase project. Do not expose credentials, anonymous tokens, or real student data.

1. **Real Auth:** Run `npm run dev`. Submit incorrect credentials, then use the actual permanent instructor account. Confirm a friendly failure followed by successful login and displayed identity. Refresh `/dashboard`; confirm restoration. Log out, then open `/dashboard` and each `/surveys/<id>/{edit,present,results,duplicate}` route while signed out; expect `/login`. Confirm Supabase public signup/anonymous Auth settings match the single-instructor policy.
2. **Create/edit/order:** Create a survey with description, MC and True/False questions. Attempt an empty save, correct validation, add/reorder questions and choices, then save. Refresh, edit, save again, and confirm persisted text/types/order. Confirm no partial data after a failed save. Use keyboard Tab/Shift+Tab, Space and Enter throughout.
3. **Activation/QR:** Activate one survey, then another. Confirm the first closes and only one is Active in Supabase. Confirm PNG download and matching public URL. Use a phone with a reachable HTTPS/LAN URL, not computer-only localhost, to scan the real QR. Check actual classroom projector readability and projection-mode exit.
4. **Student/duplicate/closure:** Open the active public link in a signed-out browser. Attempt an incomplete submission, then answer all questions and submit once. Confirm one stored response with all answers. Refresh or use a second tab of the same profile/origin and retry; expect Already submitted with no extra rows. Load another student's form before closing, close as instructor, then submit; expect rejection. Confirm closed and nonexistent links show the correct messages without results.
5. **Counts/history/export:** Use separate browser profiles to submit three responses (A twice/B once). Refresh instructor results; expect total 3, A 2/66.7%, B 1/33.3%, and matching charts/True-False counts. Close then archive; confirm retained results and date/title/status filters. Export the real survey CSV, open normally in Excel, and verify response rows/timestamps/answers. Check zero-response results/export. Do not manufacture legacy null answers in real data; SQL tests cover those cases.
6. **Duplicate:** Duplicate a source with responses, including an Archived source. Preview refresh must not write. Create Draft Copy and verify fresh IDs, correct ordered content, no slug, zero responses, and editable Draft. Save changes on the copy and verify the source and its results are unchanged.
7. **Browser/device/recovery:** In the browsers/devices you intend to use, check 320px/768px/desktop, 200% zoom, long text, visible focus, screen-reader announcements, native confirmation cancellation, and offline/retry behavior. Confirm no accidental repeated writes after connection loss. Automated viewport checks are not physical touch-device or screen-reader verification.
8. **Production preview:** Run `npm run build` then `npm run preview`. Repeat the real login, create/edit, QR/public submission, duplicate rejection, results, CSV and duplication smoke flow on the preview origin. Browser tokens/session storage are origin-specific. Deployment is Phase 15 and has not been started.
9. **Hosted performance:** If required for assignment sign-off, coordinate a disposable hosted capacity test for 200 students and measure average page loading on the actual target network. The local 200-client database test and local browser timings do not verify free-tier HTTP capacity or the specification's under-two-second hosted average.

Phase 14 TODO checkmarks record completed automated checks at the boundaries above. Live instructor acceptance, physical QR/projector scans, screen readers, preview-to-real-service integration, and hosted performance remain explicitly unverified; checkmarks do not claim those manual exercises were performed.
