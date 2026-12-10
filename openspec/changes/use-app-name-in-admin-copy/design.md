## Context

The deployment's application name is exposed client-side by `useBranding()`
(`src/contexts/branding.js`), which returns `branding.app_name` with "Fintera"
as the default when nothing is configured. Several admin and seller screens do
not read it:

- `CustomerPortalNotice` renders `customerPortal.description`, whose Spanish and
  English strings hardcode "Fintera".
- `OnboardingContext` renders `onboarding.welcome.title` and
  `onboarding.sellerHome.welcome.title`, both hardcoded to "Fintera", with
  English fallbacks also saying "Welcome to Fintera!".
- The sign-in page uses `t("common.appName") || "Fintera"` as the logo alt text
  instead of the live branding value.
- The General settings app-name field uses "p. ej. Fintera" / "e.g. Fintera" as
  its placeholder.
- The localized user-guide articles under `src/features/docs/content/**` are
  static markdown that names "Fintera" in overview, glossary, historical-client,
  and seller-client articles.

The Terms pages already interpolate `{appName}` through `t()` and the WhatsApp
share message added the same pattern recently, so the project has an established
convention for brand-aware copy.

## Goals / Non-Goals

**Goals:**

- Admin and seller copy reflects the configured application name in every place
  that currently hardcodes the bundled brand.
- Zero-config deployments keep reading the bundled "Fintera" fallback, so their
  behavior does not change.
- Keep translations in control of word order through `{appName}` placeholders.

**Non-Goals:**

- Changing how branding is configured, fetched, cached, or defaulted.
- Replacing the `common.appName` key; it stays as the translation fallback.
- Making the static user-guide articles interpolate branding at runtime; they
  use brand-neutral wording instead.
- Touching the customer site or the API.
- Reworking remaining brand strings outside this copy (for example the PWA
  manifest or promotional landing copy), tracked separately if wanted.

## Decisions

1. **Interpolate `{appName}` in the locale strings and read branding in the
   consuming component.**
   `customerPortal.description`, `onboarding.welcome.title`, and
   `onboarding.sellerHome.welcome.title` gain an `{appName}` placeholder in both
   locales; `CustomerPortalNotice` and `OnboardingContext` read
   `branding.app_name` and pass `{ appName }` to `t()`.
   *Why:* it follows the existing interpolation convention, keeps both locales
   in sync, and lets translators reorder the sentence.
   *Alternative considered:* replacing "Fintera" in the rendered string with a
   helper — rejected; it breaks when a translation reorders or omits the name.

2. **Sign-in alt text reads branding directly, with the translated name as the
   fallback.**
   `alt={branding.app_name || t("common.appName")}` replaces the fixed
   `"Fintera"` fallback.
   *Why:* the logo belongs to the deployment, so its accessible name should match
   the configured brand; the translation key still covers an empty branding
   value.

3. **Use neutral example copy in the General settings placeholder.**
   The placeholder becomes "p. ej. Mi Inmobiliaria" / "e.g. My Real Estate Co."
   *Why:* an example that names the bundled brand implies it is the default or
   expected name, which is confusing for rebranded deployments.

4. **Keep the user guide brand-neutral instead of interpolating branding.**
   Replace "Fintera" with "la plataforma" / "the platform" in the article bodies.
   *Why:* the guide is static localized markdown rendered outside `t()`;
   introducing a runtime marker would add a resolver layer and new failure modes
   for no reader benefit. Neutral wording stays accurate under any brand.
   *Alternative considered:* an `{appName}` token resolved when rendering the
   guide — rejected as unnecessary scope for this change.

5. **Leave the branding default and sidebar untouched.**
   `DEFAULT_BRANDING.app_name` stays "Fintera", and `Sidebar.jsx` already reads
   branding with a fallback.
   *Why:* the fallback is the intended zero-config behavior and no sidebar bug
   exists.

## Risks / Trade-offs

- [Translation mock drift in tests] Existing tests stub `t` with simplified
  strings that ignore params → update the Onboarding tour stub to interpolate
  `{appName}` and add tests asserting the configured name is passed and shown.
- [Missing placeholder in one locale] If a locale string omits `{appName}`, the
  name disappears from that copy → both locales change together and tests cover
  the Spanish and English customer-portal description.
- [Docs wording loses brand specificity] Neutral wording is less branded, but it
  is accurate for every deployment and avoids stale names after a rename.
- [Old cached bundle shows old copy] Trivial risk; no migration or rollback
  concern beyond a normal deploy.
