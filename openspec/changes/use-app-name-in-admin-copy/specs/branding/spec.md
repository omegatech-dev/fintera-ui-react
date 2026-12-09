## MODIFIED Requirements

### Requirement: General settings

The General section SHALL let an admin update the application name and SHALL
show a browser-tab preview of that name. The application-name field SHALL use a
neutral example placeholder that does not present the bundled brand as the
default or expected name.

#### Scenario: Save the application name

- **WHEN** an admin enters a new name and saves
- **THEN** the name is sent to the API, branding is refreshed, and a success
  toast confirms the update

#### Scenario: Empty name

- **WHEN** an admin submits an empty or whitespace-only name
- **THEN** saving is blocked and an inline error explains that the name is
  required

#### Scenario: Neutral name placeholder

- **WHEN** an admin opens the General settings section
- **THEN** the application-name field shows a generic example such as
  "p. ej. Mi Inmobiliaria" / "e.g. My Real Estate Co."
- **AND** the example does not name the bundled "Fintera" brand

### Requirement: Branding applied across the app

The application SHALL render the configured logo in the expanded sidebar,
collapsed sidebar, login header, and signup page, and SHALL use the configured
name for the browser tab title, the login footer copyright, the sign-in logo alt
text, the customer-portal notice description, and both onboarding welcome tour
titles. The name SHALL come from the branding context, falling back to the
bundled name when none is configured.

#### Scenario: Custom logo replaces bundled assets

- **WHEN** a custom light logo is configured and a user opens the dashboard
- **THEN** the sidebar shows the custom logo instead of the bundled asset

#### Scenario: Dark mode uses the dark variant

- **WHEN** dark mode is active and a dark logo is configured
- **THEN** the sidebar and auth screens show the dark variant

#### Scenario: Name applied

- **WHEN** the configured name is "Acme" and a user loads the app
- **THEN** the browser tab title contains "Acme" and the login footer shows an
  "Acme" copyright

#### Scenario: Name applied to admin and seller copy

- **WHEN** the configured name is "Acme" and an admin or seller sees the
  customer-portal notice, starts a dashboard onboarding tour, or opens the
  sign-in screen
- **THEN** the notice description and welcome tour titles name "Acme", and the
  sign-in logo alt text is "Acme"
- **AND** none of that copy names the bundled "Fintera" brand

#### Scenario: Bundled fallback remains

- **WHEN** no custom application name is configured
- **THEN** the customer-portal notice, onboarding welcome titles, and sign-in
  logo alt text use the bundled "Fintera" name
