# Development Guide

## Prerequisites

- Node.js `>=26` LTS (CI uses 26.x; see `.nvmrc`)
- npm
- Access to the Fintera backend API

## Setup

Use the Node version in `.nvmrc` (Node 26 LTS), for example with `nvm use`.

```bash
npm install
```

Create a local `.env` (ignored by git):

```env
VITE_API_URL=http://localhost:3001/api/v1
VITE_APP_ENV=development
# Optional
# VITE_ROLLBAR_ACCESS_TOKEN=
# VITE_ROLLBAR_ENVIRONMENT=development
# VITE_APP_VERSION=
```

Start the dev server:

```bash
npm run dev
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript project check (`tsc -b`) |
| `npm run deadcode` | Unused files, exports, and dependencies (Knip) |
| `npm run test` | Vitest watch mode |
| `npm run test:run` | Vitest single run |
| `npm run verify` | `typecheck` + `lint` + `test:run` + `build` |
| `npm start` | Serve the built `dist/` |
| `npm run audit:ci` | High-severity dependency audit |

Run `npm run verify` before opening a pull request.

## TypeScript toolchain

- All application source is `.ts` / `.tsx`; there are no `.js` / `.jsx` source
  files.
- `tsconfig.json` is a solution file referencing `tsconfig.app.json` (strict,
  covers `src/` and `config.ts`, including tests) and `tsconfig.node.json`
  (strict, covers `vite.config.ts`, `eslint.config.ts`, `tailwind.config.ts`,
  and `scripts/**/*.ts`).
- Project configuration is TypeScript: `vite.config.ts`, `eslint.config.ts`,
  `tailwind.config.ts`, `config.ts`, and `scripts/build-report.ts`.
- `npm run typecheck` runs `tsc -b` across both projects; tests are typechecked
  by the app project.
- `npm run deadcode` runs Knip (`knip.json`).
- ESLint (`eslint.config.ts`) enables type-aware `recommendedTypeChecked` rules
  and treats `@typescript-eslint/no-explicit-any` as an error.
- Runtime `prop-types` has been removed from the project; props are typed with
  TypeScript and `any` is not allowed.

## Continuous integration

`.github/workflows/ci.yml` runs a five-job matrix (`fail-fast: false`) named
**Typecheck**, **Lint**, **Dead code**, **Test**, and **Build**:

```yaml
Typecheck   -> npm run typecheck
Lint        -> npm run lint
Dead code   -> npm run deadcode
Test        -> npm run test:run
Build       -> npm run build
```

This keeps feedback fast and failures isolated:

- Runs on pull requests to **any** base branch (including stacked PRs) and on
  pushes to `main`, with `workflow_dispatch` for manual runs.
- Cancels superseded runs for the same PR and uses a 10-minute timeout per job.
- Draft PRs skip CI until marked **Ready for review**.
- PRs that only touch Markdown, `documentation/`, or `openspec/` skip the heavy
  steps; a docs-only message is still reported by each job.
- Each job uses the Node version from `.nvmrc`, npm's download cache, and
  `npm ci --ignore-scripts --no-audit --no-fund --prefer-offline`.
- Uses read-only `contents` permission.

## Dependency updates

`.github/dependabot.yml` checks for updates weekly (Mondays at 06:00,
`America/Guatemala`):

- **npm** — minor and patch updates are grouped by family (React, Vite, testing,
  lint, Tailwind, everything else); major updates arrive as individual PRs so
  breaking changes are reviewed one at a time.
- **GitHub Actions** — updates to the actions used by CI arrive as a single
  grouped PR.
- **Docker** — base image updates (`node`, `nginx`) arrive as a single grouped PR.

Dependabot PRs run the normal CI matrix, so they must pass typechecking, lint,
dead-code analysis, tests, and the production build before merging. Merge them
with `chore(deps)` (or `ci(deps)` for workflow actions).

## Path aliases

Configured in `vite.config.ts` and mirrored in `tsconfig.app.json` for the
TypeScript compiler:

- `@` → `src`
- `@config` → `config.ts`

These are the only aliases. Prefer the `@` alias for imports inside `src/`.

## Adding a feature

Use the `/new-feature` opencode command, or follow the manual path:

1. Read a comparable feature (for example `src/features/projects`).
2. Create `src/features/<domain>/` with `api.ts`, `schemas.ts`, `pages/`, and
   `components/`.
3. Add routes in `src/routes.tsx` (wired to `createBrowserRouter` in
   `src/Router.tsx`) with the correct guard.
4. Add translations to both locale files.
5. Add tests next to the code as `*.test.ts` / `*.test.tsx`.
6. Update `documentation/` and `openspec/specs/` when behavior changes.

## Adding a shared component

Use `/new-component`, or:

1. Create `src/shared/ui/<Name>.tsx`.
2. Import it directly in the modules that use it (for example
   `@/shared/ui/Button`). The old `@/shared/ui` barrel has been removed.
3. Add `<Name>.test.tsx` with Testing Library.

## Conventions

- Function components and hooks only.
- Keep domain code in `src/features/<domain>/`; move generic pieces to
  `src/shared/`.
- Use strict TypeScript with explicit types for props, hook results, context
  values, and API data; do not add `any`, `@ts-ignore`, `@ts-nocheck`, or
  runtime `prop-types` (removed). Use `unknown` plus narrowing at external
  boundaries.
- Let routes lazy-load pages.
- Use `apiClient` for HTTP; never call `fetch` directly in components.
- Use `LocaleContext` for user-facing strings.
- Do not add comments unless they explain non-obvious behavior.
- Run `npm run verify` before reporting a task complete; CI also runs
  `npm run deadcode`.

## API schemas and data fetching

- Every JSON response call through `apiClient` must pass a Zod `schema`.
  Define schemas feature-locally in `src/features/<domain>/schemas.ts`; `api.ts`
  imports them and derives request/response types from the schemas.
- Validation failures throw `ApiError` with `code: "INVALID_RESPONSE"`, the
  HTTP `status` preserved, and `issues` for field-level diagnostics. Telemetry
  reports endpoint (without query string), method, status, code, and issues —
  never the response payload.
- Uploads and downloads use explicit `responseType` values (`"blob"`,
  `"response"`, or `"none"`) rather than a schema; JSON is the default and
  requires a schema.
- Component reads use `useApiQuery` from `src/shared/query` with a schema.
  `QueryProvider` in `src/App.tsx` configures SWR. Do not add a persistence
  provider: the query cache is in-memory only.
- SWR defaults: no polling, no focus refetch, reconnect revalidation, 2-second
  deduping, and at most 3 retries with exponential backoff for network/5xx
  failures only (not validation failures, 4xx, or aborts).
- Writes go through the feature `api.ts`; successful non-GET requests
  invalidate resource-prefix matches by default (first three path segments),
  or the prefixes listed in `invalidate: [...]`, and purge the service-worker
  API cache. Query keys, invalidation, retry, and session clearing live in
  `src/shared/query`.
- `AuthContext` clears the query cache on login, logout, impersonation, and
  return to admin.
- `src/test/setup.ts` resets the SWR cache and query invalidators before each
  test.

## Agent harness

| Path | Purpose |
| --- | --- |
| `AGENTS.md` | Canonical instructions for AI coding agents |
| `opencode.json` | project config: instructions and doc references |
| `.opencode/commands/` | opencode slash commands (`verify`, `new-feature`, `new-component`, `docs-sync`, OpenSpec `opsx-*`) |
| `.opencode/skills/` | opencode skills, including the PR helper |
| `.agents/skills/`, `.agents/rules/` | shared agent skills and rules |
| `openspec/` | behavior specs and change workflow |

## Git workflow

- Branch from `main` using a descriptive prefix (`feature/`, `fix/`, `chore/`).
- Commit with Conventional Commits: `feat:`, `fix:`, `docs:`, `refactor:`,
  `test:`, `chore:`, `perf:`, `build:`, `ci:`.
- Never commit `.env` or secrets.
- Do not commit unless explicitly asked.
