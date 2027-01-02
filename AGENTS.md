# AGENTS.md - egg-web

Web client of EGG, a marketplace of creative people: Next.js 16 (App Router), React 19, TypeScript 6, Tailwind 4, pnpm 10.
The backend, the API contract and the plan live in the repository `egg-backend` (`docs/`, `contract/`).

## Work from a path without non-ASCII characters (Windows)
On Windows pnpm links packages with junctions. When the project path contains non-ASCII characters or spaces
(for example `C:\Users\<name>\Desktop\My projects\...`) TypeScript resolves the types of Radix packages from the link
location instead of the real one, cannot find their dependencies and reports **hundreds of phantom errors** such as
"Property 'className' does not exist on type ..." (287 in this project; 0 in the same commit under `C:\dev\web` and in Linux CI).
That is probably why `typescript.ignoreBuildErrors` used to be on. Use a checkout under an ASCII path, for example
`git worktree add C:\dev\web <branch>`.

## Commands
- `pnpm install --frozen-lockfile`
- `pnpm typecheck` (`tsc --noEmit`), `pnpm lint` (ESLint, no warnings allowed), `pnpm test` (Vitest), `pnpm build`
- `pnpm check:no-mocks`: fails on any trace of the old mock data and out-of-scope features (AC-30, AC-31), on a long-lived connection
  (AC-26: the client polls) and on a `proxy.ts` that does more than look for the marker cookie (AC-40 (а)). `--warn` or
  `EGG_NO_MOCKS_WARN=1` only lists the findings. Its own rules are tested in `scripts/check-no-mocks.test.mjs`.
- Gates run in CI in this order: install, api:check, typecheck, lint, test, build, check:no-mocks.

## The API contract
The source of truth is `egg-backend` (`contract/openapi/egg-v1.yaml`). This repository holds a pinned copy in `contract/`
(`egg-v1.yaml`, `VERSION`, `acceptance-criteria.md`), the backend commit it came from (`contract/BACKEND_REF`) and the hashes of the
copy (`contract/SHA256SUMS`). `lib/api/schema.d.ts` is generated from the copy and committed. Never edit these files by hand.
- Update: change the contract in `egg-backend` and merge it there; then, with a local checkout of `egg-backend` next to this one
  (or `EGG_BACKEND_DIR`), run `pnpm api:sync` (HEAD of that checkout) or `pnpm api:sync --ref contract-v0.2.0` (a tag), and commit
  `contract/` and `lib/api/schema.d.ts`. It copies the committed content from git, so uncommitted changes are never synced.
- `pnpm api:gen` only regenerates the types; `pnpm api:check` fails when the copy was edited by hand or the types are stale. Types are
  generated with `--default-non-nullable false` (optional request fields with defaults stay optional).
- The repository is public, so the contract is public too. There is no image pinning and no bot PR yet (they come with the staging
  deploy, P9.1).
- Use the generated types with `openapi-fetch`: `createClient<paths>(...)` (see `docs/spikes/s2-client-check.ts` in `egg-backend` for
  the shapes that matter: optional values are omitted, never `null`; `nextCursor` is the only nullable value).

## Branches, CI and merging
- Work in a branch `feat/<phase>-<slug>`; changes reach `main` only through a pull request. Do not push, open or merge a PR without the user's approval for that action.
- The repository is public. CI (`.github/workflows/ci.yml`) runs on every PR and on `main` with a read-only token and no secrets; never add a secret to a workflow that runs on pull requests.
- Merge with `scripts/merge-pr.sh <pr>`: it checks that the PR is open and not a draft, all checks succeeded and the branch contains the current `main`, then rebases the commits onto `main`. Branch protection is not used (same rule as in `egg-backend`).
- Third-party GitHub Actions are pinned by commit hash with the version in a comment; take releases that are at least two weeks old.

## Rules
- `next.config.mjs` takes the build number `N` for `X-EGG-Client: web/<N>` from `scripts/build-version.mjs` (commit time of HEAD).
  A build without git history fails on purpose; pass `EGG_WEB_VERSION=<N>` when there is none.
- `scripts/compute-min-supported.mjs` decides `EGG_CLIENTS_WEB_MIN_SUPPORTED` for a deploy of the pair (used by the deploy step, P9.1).
- A script runs only with the nonce of its answer (ADR 0055 of `egg-backend`; `proxy.ts`, `scripts/csp.mjs`). Next puts it on its own scripts; an inline
  script of ours takes it as a prop from the layout. No handlers in attributes, no `eval`.
- Forms take `z`, `Checked` and `Entered` from `lib/zod.ts`, never from `zod`: its own `z` brings the texts of errors in fifty languages.
- A person with a keyboard or a screen reader gets the same as others (ADR 0074 of `egg-backend`; `e2e/a11y.spec.ts` checks it): a wrong field has
  `aria-invalid` and names its message in `aria-describedby`, the name of a button holds the text on it, a window and a wide table have a name, a ring
  of the focus is seen at 3:1, and a bar at the bottom of the window carries `data-bottom-bar`.
- A failure is part of the page (ADR 0076 of `egg-backend`; `e2e/failures.spec.ts` checks it): a form that makes something sends the key of
  `useCreationKey`, so a second press after a lost answer makes nothing twice; what could not be read shows `LoadFailure` with its button, and a
  failed second reading leaves the page as it was. Long words are broken by the body, so `break-words` is not written at each text.
- A page may be older than what it shows (ADR 0084 of `egg-backend`; `e2e/elsewhere.spec.ts` checks it): a form that sends the whole entry reads it
  again and lays over it only what the person changed (`ownChangesOver`), something deleted elsewhere is named, and every `409` and `422` of the
  contract has words in `lib/api/errors.ts`.
- «Назад» of a phone closes what is open over the page (ADR 0085): `CloseOnBack` stands inside every window, sheet, menu and list of `components/ui`; a
  new kind of window takes it too. Today is `siteDay()`, the day of Moscow, never `toISOString().slice(0, 10)`. A page of somebody else is `NotForYou`.
- The first page of a person comes with its data (ADR 0067, 0086; `e2e/first-page.spec.ts` checks it): what `/`, `/feed`, `/messages` and `/cabinet` read
  first stands in `lib/reads.ts` and `lib/page-start.ts`, under the key the browser reads it with. A new page of a person goes there too.
- A tab stays open for days, and versions of the site come out behind it (ADR 0087; `e2e/long-tab.spec.ts` checks it): a read that repeats takes `REPEATED`
  from `lib/api/repeated.ts`, since SWR alone stops after one failed round; an hour without its day is drawn with `useToday()`; what a reload would lose
  counts for `useUnsavedWarning` or stands in a window, otherwise `LongAbsence` opens the page anew after three hours out of sight.
- A photo leaves only through `uploadImage` of `lib/media.ts` (ADR 0088; `e2e/phone-photo.spec.ts` checks it): it makes a large one smaller first, since
  the server keeps 1280 pixels across and throws the original away.
- The site falls silent during a deploy or a fault, and comes back by itself (ADR 0089; `e2e/failures.spec.ts` checks it): a read through the clients of
  `lib/api` and `LoadFailure` take part in it alone, a part with an error state of its own calls `useSiteBack`. Who is here may be unknown:
  `account === null` is a guest only when `isLoading` is over, and a feature is off only when `useKnownFeatures()` says so.
- No `.only` in tests (Vitest runs with `allowOnly: false`), no committed `eslint-disable` without a reason after `--`.
- TypeScript stays on 6.0: `typescript-eslint` takes versions below 6.1 only, and `openapi-typescript` 7 crashes on TypeScript 7. Move to 7 when both
  support it.
- `pnpm.peerDependencyRules` in `package.json` lets four packages run next to a newer version than they declare: the react, import and jsx-a11y plugins
  of ESLint (`eslint-config-next` supports ESLint 10 with them) and `openapi-typescript` with TypeScript 6. Drop an entry once its package declares
  the version itself.
- Pin new dependencies exactly; take releases that are at least two weeks old.

## Not here yet
Publishing the backend image to ghcr.io and the bot PR `api:sync`. `Dockerfile` and `deploy-staging.yml` are ready, the server they
deploy to is not. The e2e specs in `e2e/` do not run in the CI of this repository (it has no backend): run them on the working computer
before a merge that changes behaviour, or start the workflow `E2E` of `egg-backend` by hand (`docs/e2e.md`). The spike S5 is answered by
the spec of the upload (9.9 MB passes, 10.5 MB is refused with `413` through the rewrite). A Prism mock and Testing Library are not used: the real backend exists, and the logic that has rules is kept out of
React so that Vitest can reach it.

The build for Vercel (the demo) sets `VERCEL=1`, and only then the layout loads `@vercel/analytics`; `EGG_API_ORIGIN` and
`EGG_MEDIA_ORIGIN` are set there at build time (the first for the rewrite of `/api/v1/`, the second for the `img-src` of the CSP).
