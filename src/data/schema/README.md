# Schema Documentation

## Overview

This directory contains JSON Schema definitions for all data structures used in the math-project application. 
The schemas are organized into a clear hierarchy based on their purpose and complexity.

## Directory Structure

```
src/data/schema/
├── current/                 # Current schema files
│   ├── base/                # Base data types (e.g., user, problem)
│   │   ├── user.schema.json
│   │   ├── problem.schema.json
│   │   └── index.js         # Exports all base schemas
│   ├── composite/           # Composite data types (e.g., exam-result, competition-rule)
│   │   ├── exam-result.schema.json
│   │   ├── competition-rule.schema.json
│   │   └── index.js         # Exports all composite schemas
│   └── request_response/    # API request/response schemas
│       ├── auth/            # Authentication-related schemas
│       ├── exams/           # Exam-related request/response schemas
│       ├── problems/        # Problem-related request/response schemas
│       ├── competitions/    # Competition-related request/response schemas
│       └── index.js         # Exports all request/response schemas
├── versions/                # Historical versions
│   ├── user-schema/         # Historical versions of specific schemas
│   │   ├── v1.0.0.json
│   │   └── v1.1.0.json
│   └── exam-result-schema/
│       ├── v1.0.0.json
│       └── v1.1.0.json
├── migrations/              # Migration scripts between schema versions
│   ├── user-schema_1.0.0_to_1.1.0.js
│   └── exam-result-schema_1.0.0_to_1.1.0.js
├── changelogs/              # Change logs for schema versions
│   └── user-schema/
│       └── v1.1.0.changelog.json
├── archive/                 # Archived schemas no longer in use
├── schema-versions.json     # Version tracking file
├── README.md                # This file - main documentation
└── index.js                 # Main index file exporting all schemas
```

## Schema Categories

### Base Schemas
Base schemas define fundamental data types used throughout the application. They represent core domain entities like users and problems.

Examples:
- **user.schema.json**: Defines user account data structure
- **problem.schema.json**: Defines math problem structure

### Composite Schemas
Composite schemas combine or extend multiple base schemas to represent more complex entities. They typically model specific business objects.

Examples:
- **exam-result.schema.json**: Represents a user's result for a specific exam
- **competition-rule.schema.json**: Defines rules for a math competition

### Request/Response Schemas
Request/response schemas define the structure of API requests and responses. They ensure proper validation for data sent to and from the API.

Organized by domain:
- **auth/**: Authentication-related schemas (login, registration, etc.)
- **exams/**: Exam-related API schemas
- **problems/**: Problem-related API schemas
- **competitions/**: Competition-related API schemas

## Naming Conventions

- All schema files use kebab-case naming: `entity-name.schema.json`
- Base data types use singular form: `user.schema.json`, `problem.schema.json`
- Composite types use hyphenated relationships: `exam-result.schema.json`
- Request/response schemas include operation type: `create-problem-request.schema.json`

## Version Control

Schemas follow semantic versioning (MAJOR.MINOR.PATCH):

- **MAJOR version**: Breaking changes that require migration scripts
- **MINOR version**: Backward-compatible additions
- **PATCH version**: Documentation or non-structural changes

When updating a schema:
1. Create a new version in the appropriate folder under `versions/`
2. Update the current schema in `current/`
3. Add a changelog entry in `changelogs/`
4. For breaking changes, create a migration script in `migrations/`

## Usage in Code

### Importing Schemas

```javascript
// Import all schemas
const schemas = require('../data/schema');

// Access by direct property
const { userSchema, problemSchema } = schemas;

// Access by category
const { userSchema } = schemas.base;
const { examResultSchema } = schemas.composite;
const { loginRequestSchema } = schemas.requestResponse;
```

### Schema Validation

```javascript
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });

// Validate data against a schema
function validateUser(userData) {
  const { userSchema } = require('../data/schema').base;
  const validate = ajv.compile(userSchema);
  
  const isValid = validate(userData);
  if (!isValid) {
    return {
      valid: false,
      errors: validate.errors
    };
  }
  
  return { valid: true };
}
```

## Client-Server Synchronization

Schemas are synchronized between server and client to ensure consistent validation:

```bash
# Synchronize schemas to the client
npm run schema:sync
```

This command:
1. Copies schemas from server to client
2. Preserves the directory structure
3. Generates TypeScript types for client-side usage
4. Creates index files for easy importing

For detailed information, see [Schema Client-Server Integration Guide](../docs/schema-client-server-integration.md).

## Schema Documentation

Generated schema documentation is available at:

```
docs/schema-docs/schema-index.md
```

To update the documentation, run:

```bash
npm run docs:schema
```

## Testing Schemas

Schemas are tested using:

1. **Unit tests**: Validate schema structure and validation logic
2. **Integration tests**: Ensure schemas work with models
3. **E2E tests**: Verify schema validation in API requests/responses

Run schema validation tests:

```bash
npm run test:schema
```

## Schema Migration Process

When introducing breaking changes to a schema:

1. Create a new version with MAJOR version increment
2. Create a migration script in `migrations/`
3. Test migration with sample data
4. Document changes in changelog
5. Update client code to handle both versions during transition
6. Run migration in production with backup
7. Verify data integrity after migration

See [Schema Version Control Guide](../docs/schema-version-control.md) for details.
