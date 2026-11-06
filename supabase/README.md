# Phase 2 database setup

## Manual Supabase step

Run **`supabase/001_initial_schema.sql`** in its entirety in your project's Supabase SQL Editor, using the default `postgres` role. This is the only setup SQL file to run remotely. Select **Run** once. It wraps the changes in a transaction, contains no real credentials, and does not delete existing objects. It is intentionally a one-time migration: rerunning after success fails on existing tables. Do not drop tables to retry it; report the error first.

The application has not applied this SQL remotely. Confirm successful execution before checking off remote database tasks. Local PostgreSQL tests do not establish your remote database state.

Before instructor access is used, disable **Allow new users to sign up** and anonymous Auth sign-in in Supabase Auth settings. The single-instructor MVP treats any permanent authenticated account as an instructor with access to all survey data. Merely hiding signup in the frontend does not restrict access. Keep the account list limited to your instructor account. Creating the login UI and authenticating the instructor belong to Phase 3.

After execution, confirm in Table Editor that `surveys`, `questions`, `choices`, `responses`, and `answers` exist and RLS is enabled. Confirm the SQL Editor reported success. These checks establish provisioning, not all behavior; remote RLS and submission verification remain separate TODO items.

## Database behavior

- Only active surveys, questions, and choices are readable by the unauthenticated `anon` role. No direct student access to responses or answers is granted.
- Students submit through `submit_survey_response(p_survey_id uuid, p_anonymous_token text, p_answers jsonb)`. It returns `{ success: true, response_id }`. All questions require exactly one choice.
- Tokens must contain 16–128 characters without surrounding whitespace; a browser-generated UUID is suitable. The unique survey/token constraint prevents races but does not identify a person across browsers or cleared storage. Browser token generation is not implemented yet.
- Malformed payloads, foreign/duplicate questions, invalid choices, missing answers, inactive surveys, and duplicate tokens are rejected before any partial submission can persist.
- `activate_survey(p_survey_id uuid)` and `close_survey(p_survey_id uuid)` require a permanent authenticated user. Activation validates questions and choices, closes the previous active survey, and generates a UUID slug if absent. A partial unique index enforces at most one active survey independently of the RPC.
- Lifecycle RPCs serialize with a transaction advisory lock. Submissions hold a shared survey row lock until commit; closing waits for accepted in-flight submissions, and later submissions fail. Parallel students can submit together.
- Question/choice structure is locked while active or once responses exist. Duplicate a survey for later revisions. Survey deletion still cascades; archiving preserves data. Reopening a closed survey continues the same collection and token uniqueness scope.
- Foreign keys, an answer relationship trigger, and ordering/uniqueness checks protect integrity. All timestamps use `timestamptz`; survey updates maintain `updated_at`.
- `text_answer` is retained from the documented schema for compatibility, but the student RPC accepts only choices. No future question types are implemented.
- Function search paths and execute grants are explicitly restricted. Privileged functions validate caller permissions or input rather than relying on frontend checks.

The `getSupabaseClient()` module is lazy and does not make a database request on initialization. Run `npm run verify:supabase` to verify it with `.env.local`; the script prints only pass/fail messages. It does not verify project connectivity, keys remotely, or database provisioning. It does not alter the landing page or implement login.

## Local database tests

`tests/local_bootstrap.sql` is **only for a fresh, disposable local PostgreSQL database**. Never run it in Supabase: it creates mock Auth functions and roles. `tests/phase2.sql` contains transactional fixtures and assertions for grants, RLS, activation, validation, atomic submission, duplicates, retention, and deletion; fixtures roll back.

To reproduce in a temporary Docker database (no exposed host ports):

```powershell
docker run --detach --rm --name classroom-survey-phase2-test --env POSTGRES_HOST_AUTH_METHOD=trust postgres:17
# Wait until the database is ready; this command should report accepting connections.
docker exec classroom-survey-phase2-test pg_isready -U postgres
Get-Content supabase/tests/local_bootstrap.sql -Raw | docker exec -i classroom-survey-phase2-test psql -U postgres -v ON_ERROR_STOP=1
Get-Content supabase/001_initial_schema.sql -Raw | docker exec -i classroom-survey-phase2-test psql -U postgres -v ON_ERROR_STOP=1
Get-Content supabase/tests/phase2.sql -Raw | docker exec -i classroom-survey-phase2-test psql -U postgres -v ON_ERROR_STOP=1
node scripts/test-database-concurrency.mjs
docker stop classroom-survey-phase2-test
```

Stop on any command failure. The concurrency script uses only the fixed local container name and synthetic data, never `.env.local`. Local Auth emulation does not replace verification on the actual Supabase project.
