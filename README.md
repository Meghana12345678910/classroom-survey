# Classroom Survey

Phase 1 foundation: React, TypeScript, Vite, Tailwind CSS, and a basic landing page.
No authentication, database, survey workflows, or deployment is implemented yet.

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
npm run lint
npm run format:check
npm run build
npm run preview
```

`build` type-checks the project and writes the production bundle to `dist/`.
`preview` serves that bundle locally. Use `npm run format` to format application and configuration files. The original specification files and TODO are excluded from automatic formatting.

The npm override selects patched `minimatch` 11 for the linting dependency tree to address advisory GHSA-g3hv-75wg-m249. Recheck the override when updating ESLint or typescript-eslint.

## Environment configuration (future backend integration)

`.env.example` contains only the two public configuration names. When backend integration begins, copy it to `.env.local` and fill in the Supabase project URL and publishable key. No values are needed for Phase 1.

All `VITE_` values are exposed to the browser. Never use a secret key, service-role key, database password, or Cloudflare token in these variables. Local environment files, dependencies, and build output are ignored by Git.

## Structure

- `src/pages/`: route-level pages; only the landing page exists.
- `src/components/`: reserved for shared components.
- `src/lib/`: reserved for shared utilities and later backend access.
- `public/`: reserved for static assets.
- `supabase/`: reserved for future database work; no schema or migrations yet.

See `Classroom_Survey_Web_App_Specification.md`, `DATABASE.md`, `API.md`, `UI.md`, and `TODO.md` for requirements and implementation scope. Phases 2–15 remain pending. Phase 16 is post-MVP and excluded.

## Manual landing-page checks

1. Run `npm run dev` and open the printed local URL.
2. Confirm the title, description, and disabled Instructor Login button are visible and styled.
3. At 320px, 768px, and desktop widths, check for readable text and no horizontal scrolling. Repeat at 200% browser zoom.
4. Confirm the button does not navigate or submit; its unavailability message is visible. There is no login page yet.
5. Check the browser console for errors and Network panel for failed requests. No Supabase requests should occur.
6. Run `npm run build` and `npm run preview`; repeat the landing-page checks using the preview URL.
