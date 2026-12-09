## MODIFIED Requirements

### Requirement: Bilingual content

The guide SHALL render titles and article bodies in the active locale (`en` or
`es`) and SHALL fall back to the other locale when a translation is missing. The
article bodies SHALL refer to the product generically as "the platform" / "la
plataforma" instead of naming the bundled brand, so a rebranded deployment does
not read another company's name in the guide.

#### Scenario: Locale switch updates content

- **WHEN** the active locale is Spanish
- **THEN** article titles and bodies are shown in Spanish
- **AND WHEN** the user switches to English
- **THEN** the same article is shown in English

#### Scenario: Rebranded deployment reads the guide

- **WHEN** the deployment configures a custom application name and a user opens
  an article that describes the product, such as the overview, glossary, or
  historical-client article
- **THEN** the article refers to the product as "la plataforma" / "the platform"
- **AND** the article does not name the bundled "Fintera" brand
