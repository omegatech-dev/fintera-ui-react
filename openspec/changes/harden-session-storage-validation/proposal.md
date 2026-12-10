# harden-session-storage-validation

Validate everything the app persists for a session before writing it and before trusting it on reload; close the `userLocale` whitelist bypass.

## Why

A static analysis pass reported four High "Browser Storage Poisoning via
unsanitized user input" findings in `src/contexts/AuthContext.jsx`
(`refresh()`) and `src/contexts/LocaleContext.jsx`.

The auth context stores `token`, `user` and `refresh_token` straight from the
API response and later parses them with no shape validation. `initAuth` feeds
the parsed `user` into `setUser`, and the route guards read `user.role` from
it, so a hand-edited `localStorage.user` produces a client-side admin shell.
`apiClient` also reads the persisted token into `Authorization` before the
context has hydrated.

`LocaleContext` gates the persisted locale with `SUPPORTED_LOCALES[value]` on
a plain object literal, so inherited keys pass: a stored `userLocale` of
`constructor` or `toString` is accepted as a language, flows into the dynamic
dictionary import specifier, into `<html lang>`, and into
`getCurrentLocaleName()` (which then returns a function React cannot render).

## What Changes

- Add `src/shared/auth/session.js`: pure normalizers plus one guarded
  read/write/clear surface for the three session keys and the impersonation
  stash. Tokens are validated against a safe charset; the stored user is
  structurally sanitized (plain object, prototype keys dropped, strings
  capped) and its security-relevant fields are coerced (`role`, `id`/`ID`,
  `locale`, `must_change_password`).
- Route every session write and read in `AuthContext` through that module:
  `login`, `refresh`, `publishSession`, `initAuth`, `logout`, the impersonation
  stash and its restore.
- Reject invalid persisted data by clearing the session and forcing sign-in.
- `apiClient` reads the token through the same module and omits the
  `Authorization` header when the stored value is invalid.
- Add `src/shared/utils/localeCodes.js` with an own-property
  `isSupportedLocale`, and use it for every locale gate in `LocaleContext`
  including the write to `localStorage`.
- Fix the one strict `id` comparison in `PersonalInfoSection` so numeric ids
  coerced by the sanitizer still compare equal to API strings.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication`: stored session data is validated before it is written and
  before it is trusted on load; invalid stored credentials end the session.
- `settings`: the persisted language preference is honoured only when it is an
  own key of the supported locale set.

## Impact

- **Code:** `src/shared/auth/session.js` (new),
  `src/shared/utils/localeCodes.js` (new), `src/contexts/AuthContext.jsx`,
  `src/contexts/LocaleContext.jsx`, `src/lib/apiClient.js`,
  `src/features/settings/pages/personal-info/index.jsx`.
- **Tests:** new `src/shared/auth/session.test.js` and
  `src/contexts/__tests__/AuthContext.storage.test.jsx`; extended
  `LocaleContext.test.jsx`, `AuthContext.impersonation.test.jsx` and
  `apiClient.test.js`.
- **Storage:** key names and the impersonation envelope shape are unchanged;
  no migration.
- **Docs:** `documentation/architecture/api-and-auth.md`,
  `documentation/architecture/i18n.md`.
- **Not changed:** the app still keeps bearer tokens in `localStorage`; moving
  them to httpOnly cookies needs backend support and is a separate change.

## Out of scope (same finding class)

- `src/shared/forms/PersonalInfoForm.jsx` and
  `src/features/settings/components/SecurityPasswordForm.jsx` write the `user`
  key directly. `readStoredSession()` is the backstop: a value they write is
  validated on the next read.
- Root `auth.js` `getToken()` reads `localStorage.token` raw. It is dead code
  (only referenced by a test mock) and is left for a separate chore.
- `theme` (`Layout`, `ModeToggler`), `fintera_branding`,
  `fintera_general_settings`, and onboarding caches are outside the agreed
  scope and keep their current behavior.
