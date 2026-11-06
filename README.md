# Classroom Survey

Phase 1 foundation: React, TypeScript, Vite, Tailwind CSS, and a basic landing page.
Phase 2 adds local Supabase client initialization and tested database setup SQL. Remote schema installation remains a manual step. No authentication UI, survey workflows, or deployment is implemented yet.

## Local development

Use Node.js 24 LTS and npm. Run commands from this directory (beside the specification files), not the nested `Classroom-Survey` directory.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The landing page works without environment variables or a Supabase account. The Instructor Login button is intentionally disabled until authentication is implemented in Phase 3.

## Checks

```sh
npm run typecheck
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

`.env.example` contains only the two public configuration names. Use `.env.local` for the Supabase project URL and publishable key. Run `npm run verify:supabase` to check client initialization without displaying the values or contacting Supabase. The landing page still works without environment configuration; the client is initialized lazily for later backend use.

All `VITE_` values are exposed to the browser. Never use a secret key, service-role key, database password, or Cloudflare token in these variables. Local environment files, dependencies, and build output are ignored by Git.

## Structure

- `src/pages/`: route-level pages; only the landing page exists.
- `src/components/`: reserved for shared components.
- `src/lib/`: lazy Supabase client and future shared utilities.
- `public/`: reserved for static assets.
- `supabase/`: Phase 2 SQL, manual installation instructions, and local SQL tests.

See `Classroom_Survey_Web_App_Specification.md`, `DATABASE.md`, `API.md`, `UI.md`, and `TODO.md` for requirements and implementation scope. Run **`supabase/001_initial_schema.sql`** manually in the Supabase SQL Editor; follow [database setup instructions](supabase/README.md). Remote Phase 2 verification and Phases 3–15 remain pending. Phase 16 is post-MVP and excluded.

## Manual landing-page checks

1. Run `npm run dev` and open the printed local URL.
2. Confirm the title, description, and disabled Instructor Login button are visible and styled.
3. At 320px, 768px, and desktop widths, check for readable text and no horizontal scrolling. Repeat at 200% browser zoom.
4. Confirm the button does not navigate or submit; its unavailability message is visible. There is no login page yet.
5. Check the browser console for errors and Network panel for failed requests. No Supabase requests should occur.
6. Run `npm run build` and `npm run preview`; repeat the landing-page checks using the preview URL.
