# Tasks: harden-session-storage-validation

## 1. Session store

- [x] 1.1 Add `src/shared/utils/localeCodes.js` exporting `SUPPORTED_LOCALES`
  and `Object.hasOwn`-based `isSupportedLocale`.
- [x] 1.2 Add `src/shared/auth/session.js`: charset-based
  `normalizeAccessToken`, looser `normalizeRefreshToken`, structural
  `normalizeStoredUser` with security-field coercion, `readStoredSession`,
  `writeStoredSession`, `clearStoredSession`, `getStoredToken`, and the
  impersonation stash read/write.
- [x] 1.3 Add `src/shared/auth/session.test.js` covering rejection, coercion,
  prototype keys and round-trip identity.

## 2. AuthContext

- [x] 2.1 `logout()` clears storage through `clearStoredSession()`.
- [x] 2.2 `refresh()` validates the response before persisting; invalid payload
  logs, sets an error, logs out and returns `false`.
- [x] 2.3 `login()` applies the same guard and returns `auth.loginFailed` for a
  rejected payload.
- [x] 2.4 `publishSession()` writes through `writeStoredSession` and stores the
  normalized user in state.
- [x] 2.5 `initAuth()` hydrates through `readStoredSession`; present-but-invalid
  storage logs out and still sets `loading` to false; valid-but-expired tokens
  keep the existing refresh path.
- [x] 2.6 `impersonate()` validates the response, writes the stash with the
  normalized session, and aborts cleanly if publishing fails.
- [x] 2.7 `stopImpersonating()` reads the stash through the validated reader and
  publishes the parsed admin user object.
- [x] 2.8 Keep `IMPERSONATION_STORAGE_KEY` exported from `AuthContext` for the
  existing tests.

## 3. LocaleContext

- [x] 3.1 Replace every `SUPPORTED_LOCALES[x]` truthiness gate with
  `isSupportedLocale(x)`.
- [x] 3.2 Validate before writing `userLocale` to `localStorage`.
- [x] 3.3 Guard the dictionary maps so no external string reaches the dynamic
  import.

## 4. API client

- [x] 4.1 Read the persisted token through `getStoredToken()`; omit the header
  when it is invalid, and keep the in-memory fast path.

## 5. Tests

- [x] 5.1 Add `src/contexts/__tests__/AuthContext.storage.test.jsx` for poisoned
  storage and hostile refresh responses.
- [x] 5.2 Extend `LocaleContext.test.jsx` with `constructor`/`toString` values.
- [x] 5.3 Extend `apiClient.test.js` for an invalid stored token.
- [x] 5.4 Extend `AuthContext.impersonation.test.jsx` for a poisoned stash.

## 6. Cleanup and docs

- [x] 6.1 Make the `PersonalInfoSection` id comparison string-based.
- [x] 6.2 Update `documentation/architecture/api-and-auth.md` and
  `documentation/architecture/i18n.md`.

## 7. Verification

- [x] 7.1 `npm run lint` passes.
- [x] 7.2 `npm run test:run` passes.
- [x] 7.3 `npm run build` passes.
- [x] 7.4 `openspec validate harden-session-storage-validation --strict` passes.
