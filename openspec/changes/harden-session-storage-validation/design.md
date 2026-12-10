# Design: harden session storage validation

## Context

`AuthContext` persists `token`, `user` and `refresh_token` in `localStorage`
and re-reads them on mount. `LocaleContext` persists the selected language in
`localStorage.userLocale`. A static analysis pass flagged both as
unsanitized-input-to-browser-storage sinks.

Relevant current behavior:

- `refresh()` (`AuthContext.jsx:100-112`) writes the API response directly.
- `login()` (`:199-211`) and `publishSession()` (`:241-251`) repeat the same
  three writes.
- `initAuth()` (`:130-168`) `JSON.parse`s `user` and trusts it.
- `impersonate()` (`:266-273`) stashes the raw storage strings in
  `sessionStorage`; `stopImpersonating()` (`:296-343`) parses them back.
- `apiClient.js:51-59` reads `localStorage.token` into `Authorization`.
- `LocaleContext.jsx:100/130/145/198` gate on `SUPPORTED_LOCALES[value]`.

## Goals / Non-Goals

- Goal: every write to the session keys and the impersonation stash is
  validated, and every read is re-validated.
- Goal: close the `SUPPORTED_LOCALES['constructor']` whitelist bypass.
- Goal: no data migration; existing sessions keep working.
- Non-Goal: move tokens out of `localStorage` (needs backend cookies).
- Non-Goal: HTML-escape stored text. React escapes JSX output and the three
  `dangerouslySetInnerHTML` sites already run through `sanitizeHtml`.

## Decisions

### 1. Charset validation, not JWT-shape validation

`normalizeAccessToken` requires a non-empty string with no whitespace or
control characters and characters from the base64url/JWS alphabet, capped at
8 KiB. It does not require three segments and does not call `jwtDecode`:

- the API may issue opaque refresh tokens;
- the test suite seeds opaque tokens such as `admin-token`;
- `isTokenExpired` already maps a decode failure to "expired", so a
  decodable-but-expired token keeps taking the refresh path.

Garbage such as `<script>`, `"a b"` or an object is rejected; a real token is
always accepted.

### 2. Hybrid user normalization

`normalizeStoredUser` accepts only a plain object and builds a fresh copy:

- recursive own-enumerable copy, depth ≤ 3, arrays ≤ 50;
- skips `__proto__`, `constructor`, `prototype`; drops functions/`undefined`;
- strings trimmed, control characters removed, capped at 1 KiB;
- nested objects and arrays are preserved (unknown fields must not disappear);
- coerces only present keys: `role` through `normalizeRole`,
  `must_change_password` to boolean, `id`/`ID` to a number when numeric,
  `locale` to a supported code (otherwise dropped);
- the result must carry an `id` or `ID` and serialize under 32 KiB.

The coercions are safe because the consumers already normalize: guards use
`String(a) === String(b)` for ids (except one line, fixed in this change) and
`normalizeRole` for roles. A poisoned `role: "admin"` is a valid value and
still passes, so this is **not** an authorization control; the backend remains
the boundary.

### 3. Read-time validation is the backstop

Write-time validation alone cannot clean values already in users' storage, nor
values written by `PersonalInfoForm`/`SecurityPasswordForm` (outside the agreed
file scope). `readStoredSession()` therefore re-validates on every hydrate. A
present-but-invalid session is cleared and the user signed out; a missing
session stays a silent no-op (today's `initAuth` semantics).

### 4. One contract for the impersonation stash

The stash keeps its existing wire shape — `{ token, refresh_token, user:
<stringified user> }` — because the impersonation tests pin it. The module
converts at exactly one boundary: `writeImpersonatorSession` takes an object,
`readImpersonatorSession` returns an object. `publishSession` always receives
an object, so the user can never be stringified twice.

### 5. React-free locale constants

`SUPPORTED_LOCALES`/`isSupportedLocale` live in `src/shared/utils/localeCodes.js`.
Importing them from `LocaleContext.jsx` inside `session.js` would create a
cycle (`AuthContext` → `session` → `LocaleContext` → `AuthContext`). The
module is a leaf, like `roles.js`.

### 6. The API client never logs out

`getStoredToken()` returns `null` for an invalid value; `apiClient` then omits
the header, matching today's behavior for a missing token. Only the
`AuthContext` hydrate path may decide to end the session.
