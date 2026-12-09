## ADDED Requirements

### Requirement: Project direct-financing markup

The project create and edit screens SHALL include a **Direct financing markup
(%)** field inside the financing section, validated from 0 to 100. When the
project is created, the field SHALL default to the deployment's current markup
setting; when editing, it SHALL show the project's stored value. Changing it
SHALL only affect contracts created afterwards.

#### Scenario: New project defaults to the deployment markup

- **WHEN** an admin opens the create-project form with a deployment markup of 10
- **THEN** the field shows 10 and can be changed before saving

#### Scenario: Save a project markup

- **WHEN** an admin saves a project with a markup of 15
- **THEN** the project stores 15 and the next direct contracts use it

#### Scenario: Existing project keeps its markup

- **WHEN** an admin edits a project created before the feature
- **THEN** the field shows 0 and the helper explains that only new contracts use
  the value

#### Scenario: Invalid markup

- **WHEN** the markup is below 0 or above 100
- **THEN** the project form blocks saving with inline feedback
