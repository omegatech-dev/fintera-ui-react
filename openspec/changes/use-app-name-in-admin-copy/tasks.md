## 1. Copy and translations

- [x] 1.1 In `src/locales/es.json`, change `customerPortal.description` to "Las reservas, pagos y el seguimiento ahora se gestionan en el portal de clientes de {appName}."
- [x] 1.2 In `src/locales/en.json`, change `customerPortal.description` to "Reservations, payments and tracking are now managed in the {appName} customer portal."
- [x] 1.3 Change `onboarding.welcome.title` and `onboarding.sellerHome.welcome.title` in both locales to "¡Bienvenido a {appName}!" / "Welcome to {appName}!", keeping key parity
- [x] 1.4 Change `branding.appNamePlaceholder` to "p. ej. Mi Inmobiliaria" (es) and "e.g. My Real Estate Co." (en), keeping `common.appName` as the fallback

## 2. Component wiring

- [x] 2.1 In `src/shared/auth/CustomerPortalNotice.jsx`, import `useBranding`, read `branding.app_name`, and pass `{ appName: branding.app_name }` to `t("customerPortal.description", ...)`
- [x] 2.2 In `src/contexts/OnboardingContext.jsx`, import `useBranding`, read `branding.app_name`, and pass `{ appName }` to both welcome-title translations; replace the hardcoded "Welcome to Fintera!" fallbacks with `Welcome to ${appName}!`
- [x] 2.3 In `src/features/auth/pages/signin/index.jsx`, import `useBranding` and set the logo `alt` to `branding.app_name || t("common.appName")`

## 3. User guide copy

- [x] 3.1 Replace the hardcoded "Fintera" mentions in `src/features/docs/content/{es,en}/**` with "la plataforma" / "the platform", keeping the sentences grammatically correct (12 mentions across the overview, glossary, historical-client, and seller-client articles)

## 4. Tests

- [x] 4.1 Add `src/shared/auth/CustomerPortalNotice.test.jsx` mocking `useBranding` with `app_name: "Acme"` and asserting the Spanish and English descriptions show "Acme" instead of "Fintera"
- [x] 4.2 Extend `src/contexts/__tests__/OnboardingContext.steps.test.jsx` to mock branding with `app_name: "Acme"` and assert both welcome titles receive the name and the fallback title reads "Welcome to Acme!"
- [x] 4.3 Add `src/features/auth/pages/signin/index.test.jsx` asserting the logo alt uses the configured name and falls back to `t("common.appName")`

## 5. Verification

- [x] 5.1 Run `npm run lint` and fix any errors
- [x] 5.2 Run `npm run test:run` and fix any failures
- [x] 5.3 Run `npm run build` and confirm the production build passes
- [x] 5.4 Run `npm run verify` (lint + test:run + build) successfully
