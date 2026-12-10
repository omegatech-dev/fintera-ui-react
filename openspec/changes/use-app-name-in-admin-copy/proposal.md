## Why

The admin and seller panel still names the bundled brand ("Fintera") in several
user-facing places: the customer-portal notice, the onboarding welcome tours, the
sign-in logo alt text, and the in-app user guide. Deployments configure their own
application name through **Settings → General → Identity**, so a rebranded
deployment keeps showing another company's name and undermines its own identity.

## What Changes

- The customer-portal notice interpolates the configured application name into
  its description instead of writing "Fintera" into the translation.
- Both onboarding welcome tour titles (admin dashboard and seller dashboard)
  interpolate the configured application name, and their hardcoded English
  fallback uses the configured name instead of "Fintera".
- The sign-in logo alt text uses the configured application name, falling back
  to the translated application name when branding has no name.
- The application-name field in General settings uses a neutral example
  placeholder instead of presenting "Fintera" as the example.
- The in-app user guide refers to "the platform" / "la plataforma" in its
  articles instead of hardcoding the bundled brand.
- No new screens, flows, endpoints or API contracts; the app name already comes
  from the existing branding context.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `branding`: the configured application name SHALL appear in the customer-portal
  notice, onboarding welcome titles, and sign-in logo alt text, and the General
  settings name field SHALL use a neutral example placeholder.
- `user-documentation`: the in-app guide SHALL refer to the product generically
  as the platform rather than naming the bundled brand, so rebranded deployments
  read accurately.

## Impact

- **Code**: `src/locales/es.json`, `src/locales/en.json`,
  `src/shared/auth/CustomerPortalNotice.jsx`, `src/contexts/OnboardingContext.jsx`,
  `src/features/auth/pages/signin/index.jsx`, and the 12 localized user-guide
  articles under `src/features/docs/content/**`.
- **Tests**: new `CustomerPortalNotice` and sign-in page tests, plus onboarding
  tour step tests covering app-name interpolation and the fallback title.
- **APIs/dependencies**: none; `branding.app_name` is already available
  client-side and keeps "Fintera" as the default.
- **Out of scope**: `src/contexts/branding.js` (default fallback) and
  `Sidebar.jsx` (already reads branding with a fallback).
