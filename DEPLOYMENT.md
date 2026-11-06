# Cloudflare Pages deployment preparation

**Status: prepared locally; NOT deployed.** All remote Phase 15 tasks remain unchecked until the live production URL is supplied and the corresponding behavior is verified. No Phase 16 features are included.

## Readiness and remaining blockers

- The configured GitHub repository is `Meghana12345678910/classroom-survey`, with production branch `master`.
- `package.json` and the app are at the repository root. The local folder name does not mean Cloudflare should use a `classroom-survey` subdirectory.
- The remote `master` branch was inspected read-only: it still points to the Phase 1 commit and lacks the later local MVP commits, with no remote-only commits at inspection time. Deployment preparation has uncommitted files. Cloudflare cannot deploy these local changes until they are committed and pushed. No commit or push was performed by the agent.
- **Production blocker:** the current Supabase public Auth settings report signup enabled. Disable **Allow new users to sign up** in Supabase Authentication settings before production use. This is required because the single-instructor RLS design grants instructor access to permanent authenticated users. Email/password is enabled and anonymous Auth accounts are disabled. A real instructor account, Site URL, and redirect allowlist still need manual verification.
- Current local environment values and checked secret patterns were absent from the audited working files and reachable Git-history blobs. `.env.local`, `dist/`, and browser artifacts are ignored. This is a scoped pattern/configuration audit, not a guarantee against every possible secret format. Vite intentionally embeds the public URL and publishable key in the deployed browser bundle; secret/service-role keys must never be provided.

## Enter these settings in Cloudflare Pages

In Cloudflare, use **Workers & Pages > Create application > Pages > Connect to Git** (labels may vary slightly), authorize access to the repository, then choose:

| Field                  | Exact entry                           |
| ---------------------- | ------------------------------------- |
| GitHub repository      | `Meghana12345678910/classroom-survey` |
| Production branch      | `master`                              |
| Framework preset       | `React (Vite)`                        |
| Root directory         | **Leave blank** (the repository root) |
| Build command          | `npm run build`                       |
| Build output directory | `dist`                                |

The project is a static Vite SPA. It needs no Pages Functions, Worker server, Wrangler configuration, or database connection string. Keep automatic dependency installation enabled so Cloudflare installs from `package-lock.json`; do not set `NODE_ENV=production` in a way that omits the build-time development dependencies.

Set these variables for **Production before the first build**:

| Name                            | Value to enter privately in Cloudflare                         |
| ------------------------------- | -------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | The HTTPS Project URL from the intended Supabase project       |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | That same project's **publishable** key (`sb_publishable_...`) |
| `NODE_VERSION`                  | `24.14.0`                                                      |

`.node-version` also pins `24.14.0`, matching the local tested runtime. `CF_PAGES` is supplied automatically by Cloudflare; do not add it manually. The build now checks the public variables when `CF_PAGES=1` and fails safely if configuration is missing, non-HTTPS/local, or the key is not a publishable key. Local builds retain their existing behavior.

`VITE_` variables are build-time browser configuration. Changing them requires another build/deployment. Do not enter a Supabase secret key, service-role key, database password, instructor password, or Cloudflare API token. No `VITE_APP_URL`, `VITE_SITE_URL`, or hard-coded production hostname is needed. Preview variables are a separate scope; only configure them if you intentionally want preview deployments to access that project. Preview writes would affect the configured database.

## SPA routing and public URLs

No custom `_redirects` file is shipped. Cloudflare Pages automatically serves the SPA entry point for non-asset paths when there is no top-level `404.html`, so direct `/login`, `/dashboard`, `/surveys/...`, and `/s/...` requests reach React Router. Static assets continue to be served normally. Do not add `.html`/`index` normalization redirects or rewrites to `/index.html`; Pages already handles HTML URL normalization.

The previous explicit `/index.html` rewrites were rejected by Cloudflare as infinite loops on the wildcard rules. They have been removed. Artifact checks now assert that both `dist/_redirects` and `dist/404.html` are absent. Vite's default root base remains compatible with a Pages domain or root custom domain. The corrected edge behavior still requires a successful redeployment and live URL verification.

The presentation page constructs `/s/<public_slug>` from `window.location.origin`. Open the app at its stable production `https://<project>.pages.dev` or custom-domain origin before presenting QR codes. A QR generated on localhost or a preview origin will point to that origin. Cloudflare's build-time `CF_PAGES_URL` is not used as the QR host, so there is no deployment-hash URL baked into source. The same URL is passed to actual QR generation and shown as fallback text. Representative Pages/custom-domain origin tests pass; the actual final host cannot be verified before the production URL is known.

## Supabase setup outside VS Code

1. Keep the existing verified schema/RLS and installed RPCs. No new migration is required for deployment. If you deliberately choose a different Supabase project, all four numbered SQL installers must first be provisioned and verified there; do not rerun the initial schema on the already configured project.
2. In Authentication settings, disable public signup and keep anonymous Auth accounts disabled. Keep the email/password provider enabled. Confirm the permanent instructor account exists and can sign in.
3. Once Cloudflare provides the stable production origin, set Supabase Authentication > URL Configuration > Site URL to that exact HTTPS origin. Add exact trusted redirect URLs if needed by your Auth email flows; preserve required localhost entries for development. Prefer exact production URLs rather than broad wildcard origins.
4. Current app login uses `signInWithPassword`, without OAuth, email-link login, password-reset UI, or an Auth callback route. Do not configure a nonexistent `/auth/callback` as if it were implemented. Site URL/redirect settings control redirect/email flows; they do not replace RLS or restrict password-login origins.
5. Re-run `node scripts/verify-production-auth.mjs` after disabling signup. It prints only safe status labels; do not share keys or raw settings. A read-only public key cannot update Auth dashboard settings or inspect the private redirect configuration.

Local verification: **218 unit/component tests and 20 Chromium/Firefox cases passed**. Lint, formatting, a simulated Cloudflare production build, and production-artifact/deep-link checks also passed. No remote deployment is claimed.

## Local checks

```sh
npm test
npm run test:browser
npm run lint
npm run build
npm run format:check
node scripts/verify-pages-build.mjs
node scripts/verify-pages-artifacts.mjs
node scripts/verify-deployment-secrets.mjs
node scripts/verify-production-auth.mjs
```

The simulated Pages build reads local public configuration without printing it and sets `CF_PAGES=1` for the build subprocess. Artifact checks verify compiled HTML/assets, absence of custom redirects and top-level 404, assets below the Pages per-file limit, and direct HTTP requests to all required deep links using Vite preview. This is not a claim that Cloudflare edge routing or live Auth was tested. Browser tests remain isolated from the real Supabase project.

## Manual publish sequence

1. Resolve the Supabase signup blocker above.
2. Review and commit the intended local changes, then push `master` to GitHub. From this repository root, the normal commands are `git add .`, `git commit -m "Prepare MVP for Cloudflare Pages"`, and `git push origin master`. Review the staged files first; do not force-push or add environment files. No remote task is marked complete merely because these instructions exist.
3. Connect Cloudflare Pages using the table above, enter Production variables privately, and start the build. Review its build log for a successful build and deployment.
4. Configure Supabase Site URL/allowed redirects using the resulting stable production URL, then open that exact URL for the production acceptance checks below.
5. Send the live production URL back to the agent. Only then can remote task verification proceed; the URL alone does not prove every task passed.

## Live acceptance after the URL exists

- Refresh `/login`, `/dashboard`, a real `/surveys/<id>/results`, and `/s/<slug>` directly. Confirm no hosting 404, the correct auth redirect, and correctly served JavaScript/CSS rather than HTML rewrites.
- Sign in with the actual instructor account, refresh to restore the session, then log out and verify protected routes again.
- Create a disposable survey, activate it, and open Present Survey at the stable production origin. Verify the fallback URL and downloaded QR point to that origin; scan from a phone.
- Submit while signed out, verify required-answer validation and success, refresh/retry for duplicate rejection, and confirm closing rejects further submissions.
- Refresh instructor results and compare counts/percentages/charts with the known responses. Verify retained Closed/Archived results, CSV download, and independent Draft duplication.
- Repeat the browser/device checks in `TESTING.md` as required. Production login, submissions, results, environment installation, routing, and QR-host tasks remain unchecked until actually verified.

## Official references

- [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Cloudflare Node version configuration](https://developers.cloudflare.com/pages/configuration/build-image/)
- [Cloudflare SPA serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- [Cloudflare redirect/rewrite rules](https://developers.cloudflare.com/pages/configuration/redirects/)
- [Supabase Auth URL configuration](https://supabase.com/docs/guides/auth/redirect-urls)
