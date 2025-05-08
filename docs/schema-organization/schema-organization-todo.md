# Schema Organization Todo List

This document serves as a tracking tool for organizing the schema files in the math-project-server. Each task is marked with a checkbox to track progress. The document includes a detailed plan and the target architecture.

## Progress Tracking

### 1. Analysis and Planning
- [x] Identify current schema file locations
- [x] Analyze existing schema structure in various directories
- [x] Create comprehensive todo list (this document)
- [x] Define target architecture

### 2. Cleanup - Dead Code Removal
- [ ] Remove duplicate schema files in `src/data/schema/` root:
  - [x] `user_schema.json` (already exists in `current/base/user.schema.json`)
  - [x] `problems_schema.json` (already exists in `current/base/problem.schema.json`)
  - [x] `exam_*_schema.json` files (already exist in `current/composite/` with hyphenated names)
  - [x] `competition_*_schema.json` files (already exist in `current/composite/` with hyphenated names)
- [ ] Remove deprecated/unused schema scripts:
  - [x] `scripts/schema-docs/` (since `src/scripts/schema-docs` exists)
  - [x] `scripts/schema-sync/` (since `src/scripts/schema-sync` exists)
  - [x] Move any useful content from `scripts/archive/*` to `src/data/schema/archive/`

### 3. Cleanup - Duplicate Files Removal
- [x] Standardize on kebab-case for schema files:
  - [x] Fix versioning inconsistencies in `versions/` directory
  - [x] Remove duplicate version directories like `exam_result_schema` vs. `exam-result-schema`
  - [x] Ensure all schema file references are updated

### 4. Structure Consolidation
- [x] Ensure all schemas follow the target architecture (see below)
- [x] Update `src/data/schema/index.js` to properly export all schemas
- [x] Create any missing index.js files in subdirectories
- [x] Add proper JSDoc documentation to schema exports

### 5. Documentation Update
- [x] Update/enhance `src/data/schema/README.md` with complete documentation
- [x] Move relevant content from `docs/schema*` to `src/data/schema/README.md`
- [x] Generate updated documentation with `src/scripts/schema-docs`
- [x] Update DB schema documentation in `docs/schema/db_schema.md`

### 6. Script Updates
- [x] Update schema generation scripts paths:
  - [x] `src/scripts/schema-docs/generateSchemaDocs.js`
  - [x] `src/scripts/schema-sync/sync-schemas.js`
- [x] Update any schema references in model files

### 7. Testing and Validation
- [ ] Test schema validation with existing data
- [ ] Verify models can properly use schema validation
- [ ] Run tests to ensure everything works with updated schema organization

### 8. Model Integration
- [ ] Ensure each schema has a corresponding model in `src/models/`
- [ ] Update models to use schemas for validation
- [ ] Standardize CRUD operations across models

## Target Architecture

The finalized schema structure should follow this organization:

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
│       └── index.js         # Exports all request/response schemas
├── versions/                # Historical versions
│   ├── user-schema/         # Historical versions of specific schemas
│   │   ├── v1.0.0.json
│   │   └── v1.1.0.json
│   └── exam-result-schema/
│       ├── v1.0.0.json
│       └── v1.1.0.json
├── migrations/              # Migration scripts
│   ├── user-schema_1.0.0_to_1.1.0.js
│   └── exam-result-schema_1.0.0_to_1.1.0.js
├── changelogs/              # Change logs for schema versions
│   └── user-schema/
│       └── v1.1.0.changelog.json
├── archive/                 # Archived schemas no longer in use
├── schema-versions.json     # Version tracking file
├── README.md                # Main documentation for schema structure
└── index.js                 # Main index file exporting all schemas
```

## Integration with Models

Each schema should be used by a corresponding model for validation and CRUD operations:

```javascript
// Example usage in a model file
const userSchema = require('../data/schema').base.user;
const validator = new SchemaValidator(userSchema);

class UserModel {
  validate(data) {
    return validator.validate(data);
  }
  
  async create(data) {
    // Validate data against schema before saving
    const validation = this.validate(data);
    if (!validation.valid) {
      throw new ValidationError(validation.errors);
    }
    
    // Continue with database operations...
  }
  
  // Additional CRUD operations...
}
```

## Documentation Generation

Schema documentation should be generated using:

```bash
# Generate schema documentation
npm run docs:schema
```

This will create documentation in `docs/schema-docs/` based on the schema files in `src/data/schema/current/`.

## Notes for Continuity

- This document will be used to track progress across multiple sessions
- The target architecture should be considered the source of truth
- When in doubt about organization, refer to `src/data/schema/README.md`