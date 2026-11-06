# Classroom Survey

Phase 1 foundation: React, TypeScript, Vite, Tailwind CSS, and a basic landing page.
Phase 2 database setup and remote role verification are complete. Phase 3 adds instructor email/password authentication, session restoration, protected instructor routes, and an identity/logout dashboard shell. Survey management and deployment are not implemented.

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

- `src/pages/`: landing, instructor login, and identity/logout dashboard shell.
- `src/auth/`: authentication provider, context, hook, and tests.
- `src/components/`: protected-route component.
- `src/lib/`: lazy Supabase client and future shared utilities.
- `public/`: reserved for static assets.
- `supabase/`: Phase 2 SQL, manual installation instructions, and local SQL tests.

See `Classroom_Survey_Web_App_Specification.md`, `DATABASE.md`, `API.md`, `UI.md`, and `TODO.md` for requirements and implementation scope. The Phase 2 SQL and remote verifier have already run successfully; do not rerun the initial schema. Phases 4–15 remain pending. Phase 16 is post-MVP and excluded.

## Authentication behavior and verification

Instructor authentication uses `signInWithPassword`, `signOut({ scope: 'local' })`, `getSession`, and `onAuthStateChange`. Supabase persists the session and refreshes tokens. The provider unsubscribes on unmount and prevents stale session restoration from overriding newer auth events. The auth listener is synchronous, following [Supabase's event guidance](https://supabase.com/docs/reference/javascript/auth-onauthstatechange).

`/login`, `/dashboard`, and reserved `/surveys/*` instructor paths share the provider. Protected paths wait for restoration, then redirect signed-out users to `/login`. The dashboard shows only the instructor identity and logout. Survey routes show an unavailable page after authentication; future survey features have not been implemented. Public routes are outside the provider. Student pages belong to Phase 7; `/s/:slug` currently shows an unavailable page without requiring an account.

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
