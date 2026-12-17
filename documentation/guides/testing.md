# Testing Guide

## Stack

- **Vitest 5** with `jsdom` 31
- **@testing-library/react** and **@testing-library/user-event**
- **@testing-library/jest-dom** matchers
- **TypeScript** in strict mode: tests are `.test.ts` / `.test.tsx` and are
  typechecked by `tsconfig.app.json` via `npm run typecheck` (`tsc -b`)

## Running tests

```bash
npm run test       # watch mode
npm run test:run   # single run (CI)
```

The test environment is `jsdom`, configured through the scripts in
`package.json` (also set in `vite.config.ts` along with the setup file).

## Test location

Place tests next to the code:

```
src/features/contracts/components/PaymentScheduleModal.test.tsx
src/shared/ui/Slider.test.tsx
src/features/users/pages/Users.perf.test.tsx
src/features/dashboard/components/RecentActivity.benchmark.test.ts
```

`__tests__/` directories are also used in some features.

## Test setup

Vitest loads `src/test/setup.ts` (configured in `vite.config.ts`). It installs
in-memory `localStorage` and `sessionStorage` implementations because Node 22+
(including Node 26) exposes an experimental global `localStorage` that can
shadow jsdom's storage and is unusable without `--localstorage-file`. It also
resets the in-memory SWR query cache (`clearApiQueryCache` from
`src/shared/query/sessionCache.ts`) and clears the query-invalidator registry
before each test, so fetch-count and cache-isolation assertions stay
deterministic.

Tests that exercise `useApiQuery` should wrap the hook in `QueryProvider` (or
mock `apiClient`) and use Zod schemas for response fixtures. Tests for
`apiClient` validation should assert the `ApiError` `code` (`INVALID_RESPONSE`),
preserved `status`, and payload-free telemetry reports.

Tests import and extend the jest-dom matchers explicitly. `src/test/jest-dom.d.ts`
only augments the TypeScript matcher types from `@testing-library/jest-dom/vitest`;
it does not install the runtime matchers:

```ts
import * as matchers from "@testing-library/jest-dom/matchers";
expect.extend(matchers);
```

## Mocking

Mock the API client and contexts as needed:

```ts
vi.mock("../../lib/apiClient", () => ({
  apiClient: {
    get: vi.fn(() => Promise.resolve({ items: [], total: 0 })),
  },
}));

vi.mock("../../contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key) => key }),
}));
```

Prefer testing observable behavior (rendered output, user interactions,
navigation) over implementation details.

## Performance and benchmark tests

Some tests assert on render counts or timing (for example
`src/lib/apiClient.perf.test.ts`, `src/shared/layout/Layout.perf.test.tsx`,
and `src/features/dashboard/components/RecentActivity.benchmark.test.ts`).
Keep them passing; if a change affects performance, update the benchmark
intentionally rather than deleting it.

## CI

`.github/workflows/ci.yml` runs a matrix with five jobs — **Typecheck**
(`npm run typecheck`), **Lint** (`npm run lint`), **Dead code**
(`npm run deadcode`), **Test** (`npm run test:run`), and **Build**
(`npm run build`) — on pushes and pull requests, skipping heavy steps for
docs-only changes. `npm run verify` locally covers typecheck, lint, tests, and
build; run `npm run deadcode` separately to match the Dead code job.
