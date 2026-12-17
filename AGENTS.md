# AGENTS.md

Instructions for AI coding agents working in the FinteraUI repository.

## Project

FinteraUI is a React 19 + Vite 8 single-page PWA for managing real-estate
financing: projects, lots, contracts, payment schedules, payments, users,
audits, analytics, financing uploads, and settings.

- **Language:** Strict TypeScript with React TSX.
- **Node:** `>=26` (LTS; CI uses 26.x).
- **Styling:** Tailwind CSS 4 (via `@tailwindcss/vite`).
- **Routing:** React Router 7 (`src/Router.tsx`).
- **Tests:** Vitest 5 + jsdom 31 + Testing Library.
- **Lint:** ESLint 10 flat config with type-aware TypeScript rules (`eslint.config.ts`).

## Commands

```bash
npm install        # install dependencies
npm run dev        # Vite dev server
npm run build      # production build
npm run preview    # preview production build
npm run lint       # ESLint
npm run typecheck  # strict TypeScript project check
npm run deadcode   # unused files, exports, and dependencies
npm run test       # Vitest (watch mode)
npm run test:run   # Vitest single run
npm run verify     # typecheck + lint + test:run + build
```

Always run `npm run verify` before reporting a task complete. If a check cannot
run, report the exact command and the failure.

## Repository layout

```
src/
  features/<domain>/     # domain code: api.ts, schemas.ts, pages/, components/, hooks/
  shared/
    api/                 # shared API helpers (notifications, reports)
    auth/                # route guards and session/role helpers
    branding/            # brand logo and branding helpers
    editor/              # rich-text editor components
    export/              # export format icons and helpers
    forms/               # shared form building blocks
    header/              # top bar, search, notifications
    layout/              # app shell
    modals/, overlays/   # shared modals and overlays
    query/               # SWR provider, useApiQuery, keys, invalidation, retry, session cache
    sidebar/             # navigation sidebar
    ui/                  # reusable UI components
    utils/               # formatters and helpers
  contexts/              # Auth, Branding, GeneralSettings, Locale, Onboarding, Theme, Toast
  hooks/                 # shared hooks (useDebounce)
  lib/apiClient.ts       # fetch wrapper used by all HTTP calls
  lib/apiValidation.ts   # response-validation error code and payload-free telemetry hook
  lib/apiCache.ts        # service-worker API cache purge helper
  locales/               # en.json, es.json
  routes.tsx             # route table (pages are lazy-loaded)
  Router.tsx             # creates the React Router instance from routes.tsx
  App.tsx, main.tsx      # app composition and entry point
documentation/           # architecture, guides, feature docs, QA
openspec/                # OpenSpec specs and changes (source of truth for behavior)
```

## Toolchain and configuration

- All application source lives in `.ts` / `.tsx` files; there are no `.js` /
  `.jsx` source files.
- TypeScript is strict and project-referenced: `tsconfig.json` points at
  `tsconfig.app.json` (covers `src/` and `config.ts`, including tests) and
  `tsconfig.node.json` (covers `vite.config.ts`, `eslint.config.ts`,
  `tailwind.config.ts`, and `scripts/**/*.ts`). `npm run typecheck` runs
  `tsc -b`.
- Project configuration is TypeScript: `vite.config.ts`, `eslint.config.ts`,
  `tailwind.config.ts`, `config.ts`, and `scripts/build-report.ts`.
- `npm run deadcode` runs Knip against the project (`knip.json`).
- `npm run verify` runs typecheck, lint, tests, and build. CI runs the same
  checks plus dead-code analysis as a matrix: Typecheck, Lint, Dead code, Test,
  Build (`.github/workflows/ci.yml`).

Path aliases (mirrored in `vite.config.ts` and `tsconfig.app.json`; these are
the only aliases):

- `@` → `src`
- `@config` → `config.ts`

## Conventions

- Use function components and hooks. Do not introduce class components.
- Keep feature code inside `src/features/<domain>/`; move generic pieces to `src/shared/`.
- Routes live in `src/routes.tsx` and are wired to `createBrowserRouter` in
  `src/Router.tsx`; pages are lazy-loaded and wrapped in the appropriate route
  guard (`AdminRoute`, `AdminOrOwnerRoute`, `AdminOrCollaboratorRoute`,
  `SellerRoute`).
- Import shared UI components from their direct module (for example
  `@/shared/ui/Button`). The old `@/shared/ui` barrel has been removed and all
  shared UI imports are direct.
- Prefer Tailwind utility classes; follow existing component styling.
- Do not add comments unless they explain non-obvious behavior.
- Use explicit TypeScript types for component props, hook results, context values,
  and API data. Do not add `any`, `@ts-ignore`, `@ts-nocheck`, or runtime
  `prop-types` (the `prop-types` package has been removed); use `unknown` plus
  narrowing at external boundaries.
- Do not introduce a new state library or UI library without an OpenSpec change.
- ESLint 10 uses a flat config with `@eslint/js`, `typescript-eslint`,
  `eslint-plugin-react-hooks`, and `eslint-plugin-react-refresh`;
  type-aware `recommendedTypeChecked` rules are enabled and
  `@typescript-eslint/no-explicit-any` is an error.
- Use the `@` alias for imports inside `src/` where possible.

### Internationalization

Add internationalization to each new user-facing string when practical. Use
`LocaleContext` and keys in `src/locales/en.json` / `src/locales/es.json`.
See `.agents/rules/internationalization.md`.

## API layer

- All HTTP calls must go through `src/lib/apiClient.ts`
  (`apiClient.get/post/put/patch/delete`).
- Feature-specific calls belong in `src/features/<domain>/api.ts`.
- Every JSON response must be validated with a Zod schema passed through the
  `schema` option. Feature schemas live next to their API module in
  `src/features/<domain>/schemas.ts`. The parsed, schema-typed value is returned;
  `params` are serialized by `apiClient` for query strings.
- Validation failures reject with `ApiError` (`code: "INVALID_RESPONSE"`,
  the HTTP `status` preserved, and `issues` with path/code/message). Telemetry
  reports the stripped endpoint, method, status, code, and issues — never the
  response payload or request data.
- Non-JSON responses must use an explicit `responseType`: `"blob"`, `"response"`
  (raw `Response`), or `"none"` (discard a successful body without parsing).
  These modes do not take a `schema`; `"json"` is the default and requires one.
- Read data in components through `useApiQuery` from `src/shared/query`, which
  builds deterministic `GET` keys with sorted query parameters and passes the
  schema to `apiClient`. `QueryProvider` wraps the app.
- The SWR query cache is in-memory only (no persistence provider). Defaults
  disable polling and focus revalidation, revalidate on reconnect, and retry
  transient failures (network and 5xx) with bounded exponential backoff.
  Validation failures, 4xx responses, and aborted requests are not retried.
- Successful non-GET requests invalidate matching cached reads by resource
  prefix (first three path segments by default, or explicit `invalidate`
  prefixes) and purge the service-worker API cache. `AuthContext` clears the
  SWR cache on login, logout, impersonation, and return to admin.
- A `401` response dispatches the `auth:unauthorized` window event; do not add
  ad-hoc redirects.
- `FormData` bodies are supported for uploads; do not set `Content-Type`
  manually for them.
- Base URL comes from `VITE_API_URL` via `config.ts`.

## Testing

- Place tests next to the code as `*.test.ts` / `*.test.tsx` (or `__tests__/`).
- Use Vitest + `@testing-library/react`.
- Tests are typechecked by the app project.
- Import and extend jest-dom matchers explicitly:

  ```ts
  import * as matchers from "@testing-library/jest-dom/matchers";
  expect.extend(matchers);
  ```

- `src/test/jest-dom.d.ts` augments the TypeScript matcher types only; it does
  not install the runtime matchers.
- Mock `src/lib/apiClient` and contexts (e.g. `LocaleContext`) as needed.
- Vitest loads `src/test/setup.ts`, which provides in-memory
  `localStorage`/`sessionStorage` (Node 22+ exposes an experimental global that
  would otherwise shadow jsdom's storage) and resets the in-memory SWR query
  cache and query-invalidator registry before each test.
- Performance/benchmark tests exist; keep them passing.

## Documentation

- `documentation/` holds architecture, guides, feature docs, and QA scenarios.
  Start at `documentation/README.md`.
- Update the relevant doc when behavior, conventions, commands, or structure change.
- Documentation is written in English; the root `README.md` remains in Spanish
  for end users. Add Spanish translation notes where helpful.

## OpenSpec

Behavior contracts live in `openspec/specs/<capability>/spec.md`. Use OpenSpec
for non-trivial changes:

```bash
openspec list                 # active changes
openspec validate --specs     # validate specs
```

Typical flow (opencode commands):

- `/opsx-propose "<idea>"` or `/openspec-propose "<idea>"` — create a change with proposal, specs, design, tasks.
- `/opsx-apply` — implement the tasks.
- `/opsx-archive` — archive a completed change.

When behavior changes, update the matching capability spec or add one through a
change. Do not invent requirements solely to satisfy validation; use
`skip_specs` for pure refactors, tooling, or docs.

## Guardrails

- Never commit secrets. `.env` is ignored; do not print or commit its values.
- Never commit unless the user explicitly asks.
- Keep changes scoped; do not refactor unrelated code.
- Run `npm run verify` before finishing.
- Use Conventional Commits when committing (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
