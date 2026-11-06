# How I Used an AI Agent to Build Classroom Survey

I used the AI coding agent as a helper while I directed the project. I started with the assignment files, worked through the TODO phases, and asked for checks after each step. I also handled the Supabase setup and Cloudflare actions that needed my own accounts.

The example prompts below are shortened versions of requests from this project. This is a summary, not a full chat log. Where the records only show local or automated checks, I have not described them as successful live production tests.

## 1. Reading the specification files

**What I asked:** Before writing code, I wanted the agent to understand the assignment and check what actually existed in the workspace.

> Read these files completely: Classroom_Survey_Web_App_Specification.md, DATABASE.md, API.md, UI.md, and TODO.md. Do not modify or create any files yet.

**How it helped:** The agent reviewed the MVP, database design, API, screens, technologies, and outside services. I specifically told it not to trust checked TODO boxes without evidence.

**My part:** I supplied the requirements and set the rule that existing files and verified services mattered more than the checklist's starting state.

## 2. Planning the implementation

**What I asked:** I wanted a sensible order and a clear difference between assignment features and future extras.

> Tell me what the MVP requires, which steps need manual setup, and the safest implementation order.

**How it helped:** The agent reviewed the roadmap and revised TODO checkboxes to match the project state. Phases 1 through 15 stayed in the MVP workflow. Phase 16 stayed clearly marked as post-MVP.

**My part:** I controlled the scope. I repeatedly told the agent not to add later phases or optional features just because they sounded useful.

## 3. Working phase by phase

**What I asked:** Instead of generating the whole application at once, I gave the agent one phase at a time.

> Read the next incomplete MVP phase. Before changing code, briefly summarize its requirements. Then implement that phase only.

**How it helped:** The project started with React, TypeScript, Vite, dependencies, folders, linting, formatting, and a basic landing page. Later work added the dashboard, history filters, duplication, and UI improvements. The agent ran checks and updated verified TODO items as it went.

**My part:** I decided when to continue and asked for file summaries, results, and manual checks after each phase.

## 4. Setting up Supabase

**What I asked:** Once I created the Supabase project, I asked for the database implementation without exposing configuration values.

> Prepare the SQL under supabase/. Do not assume the SQL has been applied remotely. Do not mark remote database tasks complete until I confirm success.

**How it helped:** The agent prepared surveys, questions, choices, responses, and answers, plus constraints, indexes, RLS, lifecycle functions, and the safe submission RPC. It also wrote rollback-based verification scripts.

**My part:** I created the project, configured `.env.local`, ran the SQL in Supabase SQL Editor, and reported results. When a verifier could not find the public-status function, I ran its installer before retrying the verifier.

## 5. Instructor authentication

**What I asked:** Instructors needed login and protected pages, while students needed no accounts.

> Use Supabase Auth for instructor authentication: email and password login, logout, session restoration, onAuthStateChange handling, and protected routes.

**How it helped:** The agent added the login screen, authentication provider, session handling, dashboard identity, and redirects to `/login`. Tests covered incorrect credentials, logout, session changes, and unauthorized routes.

**My part:** The real instructor account and private Auth settings belonged in my Supabase dashboard. Automated Auth tests used mocked responses, so they did not prove that my real account could log in on the final deployed site.

## 6. Survey creation and editing

**What I asked:** I continued the same phase-only workflow for the dashboard and survey editor.

> Preserve all existing working functionality. Use Supabase and the existing database design exactly as specified.

**How it helped:** The editor gained title and description fields, Multiple Choice and True/False questions, choices, validation, deletion, and reordering. An atomic Save Draft RPC protected against partial saves and conflicting edits. Active or response-bearing surveys had editing safeguards.

**My part:** I ran the Save Draft SQL installer and its remote verifier in Supabase, then confirmed success. Browser create/edit/save checks were listed separately from the database-role tests.

## 7. Student survey and QR flow

**What I asked:** The next phases connected activation, classroom presentation, public surveys, and duplicate protection.

> Implement that phase only. Do not implement later phases or Phase 16 features.

**How it helped:** Activation closed the previous Active survey. The Present page showed a QR code, readable URL, response count, and PNG download. Students used `/s/:slug`, answered required questions, and submitted through the RPC. A stored anonymous browser token helped prevent repeat submissions.

**My part:** I ran the public-status SQL and verifier. Physical phone scans, projector readability, and checking the final production QR address still needed real-device acceptance checks.

## 8. Results and CSV export

**What I asked:** I asked the agent to continue through results, historical browsing, and export without jumping ahead.

> Add or update automated tests where practical. Update only TODO items that are actually verified.

**How it helped:** Results showed totals, choice counts, percentages, unanswered labels, and Recharts bars. Historical surveys could be filtered by title, status, and creation date. CSV export included timestamps and answers, with pagination, quoting, Unicode support, and formula protection.

**My part:** I installed and verified the results RPC in Supabase. The agent also ran an actual desktop Excel import check with synthetic CSV data. That did not replace checking a real downloaded production export.

## 9. Testing and debugging

**What I asked:** Phase 14 focused on testing the complete existing MVP, not adding more features.

> Complete Phase 14 Testing only. Fix only confirmed bugs. Test in at least two browser engines if the environment supports it.

**How it helped:** Phase 14 passed 210 unit/component tests and 20 browser cases across Chromium and Firefox. Nine SQL suites, concurrency tests, a local 200-client submission test, remote anonymous probes, and Excel checks also passed. Deployment preparation later brought the unit/component total to 218.

**My part:** I kept asking for clear testing limits. The agent corrected test-harness problems without calling them product bugs. Mocked browser APIs and local database load tests were not treated as proof of live hosted performance.

## 10. Fixing the Cloudflare redirect issue

**What I asked:** I reported that Cloudflare built the project but rejected deployment because of infinite loops in `_redirects`.

> Review public/_redirects. Keep only the routing needed so direct React Router routes load correctly. Rebuild locally and verify dist/_redirects.

**How it helped:** The agent removed the unnecessary custom rewrites and used Cloudflare's built-in SPA fallback. It verified that the rebuilt output had neither `_redirects` nor a top-level `404.html`. Tests, lint, formatting, and the production build passed.

**My part:** I supplied the Cloudflare error. Publishing the correction required committing, pushing, and retrying deployment through my account.

## 11. Production Supabase environment variables

**What I asked:** During deployment preparation, I asked the agent to check Vite variables and Supabase production setup without exposing credentials.

> Verify Vite environment variables, Supabase production configuration, and that no secrets are committed.

**How it helped:** The agent explained that `.env.local` does not configure Cloudflare. The public variable names, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, needed Cloudflare build-time settings. It added a safe build preflight and tested a simulated Pages build. It also flagged public signup as a production setup issue.

**My part:** Cloudflare settings needed my manual configuration and a fresh build. Git records a later commit named “Redeploy with Cloudflare build variables.” That records the redeploy step, but does not by itself confirm that the production environment issue was fully resolved.

## 12. Final deployment verification

**What I asked:** I wanted to check the actual deployed application, not just rely on a successful local build. After the Cloudflare app went live, I reported the production workflow I had manually verified.

> Do not mark remote deployment tasks complete until I give you the live production URL.

**How it helped:** The agent documented deployment settings and live acceptance steps in `DEPLOYMENT.md`. Those steps helped me check the connection between the deployed app and Supabase. The live checks below were completed manually by me, not by the agent.

**My part:** I logged in as the instructor on the deployed Cloudflare app, created a survey, and activated it. I verified student access to the survey and submitted a real student response. I checked that the response data was stored in Supabase, then opened the instructor results and verified the counts, percentages, and chart. This confirmed that the main production workflow worked. I am not claiming that every other deployment check was completed.

## Short reflection

The AI agent helped me turn the specifications into code, tests, SQL, and debugging steps. My main job was to guide the scope, provide error messages, run account-specific setup, and ask what had actually been verified. Working in phases made problems easier to isolate. I also learned that a passing build, a mocked test, a database check, and a working production site are different kinds of evidence. The agent was useful for implementation and troubleshooting, but I still needed to review its work and handle the manual deployment steps.
