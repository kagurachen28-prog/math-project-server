# Schema Version Control System

## Overview

This document outlines the schema version control system implemented for the Math Project. The system is designed to track schema changes over time, automatically apply migrations when needed, and ensure data integrity during schema updates.

## Core Principles

1. **Versioned Schemas**: All database schemas have explicit version numbers using semantic versioning (X.Y.Z).
2. **Version Tracking**: The current version of each schema is stored in a dedicated database table.
3. **Migration Path**: Clear upgrade paths between versions with explicit migration scripts.
4. **Backward Compatibility**: When possible, schema changes maintain backward compatibility.
5. **Validation**: Data is validated against schemas before and after migrations.

## Directory Structure

```
math-project-server/
└── data/
    ├── schema/
    │   ├── current/            # Latest schema definitions
    │   │   ├── user_schema.json
    │   │   ├── exam_result_schema.json
    │   │   └── ...
    │   ├── versions/           # Historical schema versions
    │   │   ├── user_schema/
    │   │   │   ├── v1.0.0.json
    │   │   │   ├── v1.1.0.json
    │   │   │   └── ...
    │   │   ├── exam_result_schema/
    │   │   │   ├── v1.0.0.json
    │   │   │   └── ...
    │   │   └── ...
    │   └── migrations/         # Migration scripts
    │       ├── user_schema_1.0.0_to_1.1.0.js
    │       └── ...
    └── schema-version-control.js  # Schema version control implementation
```

## Schema Versioning

### Version Format

We use semantic versioning (MAJOR.MINOR.PATCH) for schema versions:

- **MAJOR**: Breaking changes that require custom migration scripts
- **MINOR**: Backward compatible schema additions (new fields, etc.)
- **PATCH**: Documentation updates or non-structural changes

### Schema File Format

Each schema version is defined in a JSON file with the following structure:

```json
{
  "version": "1.0.0",
  "description": "Initial user schema",
  "schema": {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "properties": {
      // Schema definition
    }
  },
  "components": {
    "sql": "CREATE TABLE users (...);"
  }
}
```

## Migration System

### Automatic Migrations

For simple schema changes (adding new fields), the system can generate migrations automatically by comparing the source and target schemas.

### Custom Migration Scripts

For complex changes (renaming fields, changing types, etc.), custom migration scripts are required. These scripts have a standard format:

```javascript
// File: user_schema_1.0.0_to_1.1.0.js
module.exports = {
  sourceVersion: "1.0.0",
  targetVersion: "1.1.0",
  description: "Adds email verification fields to user schema",
  
  async execute(db, sourceSchema, targetSchema) {
    // Migration logic here
    await db.run("ALTER TABLE users ADD COLUMN email_verified BOOLEAN DEFAULT 0;");
    await db.run("ALTER TABLE users ADD COLUMN verification_token TEXT;");
    return true;
  },
  
  async validateMigration(db) {
    // Optional validation logic
    const result = await db.get("SELECT email_verified FROM users LIMIT 1;");
    return result !== undefined;
  }
};
```

## Usage

### Checking for Migrations

```javascript
const { checkSchemaMigrationNeeded, SCHEMA_TYPES } = require('./data/schema-version-control');

async function checkUserSchemaMigration() {
  const { needsMigration, currentVersion, latestVersion } = 
    await checkSchemaMigrationNeeded(SCHEMA_TYPES.USER);
  
  if (needsMigration) {
    console.log(`User schema needs migration from ${currentVersion || 'none'} to ${latestVersion}`);
  }
}
```

### Running Migrations

```javascript
const { migrateSchemaToLatest, SCHEMA_TYPES } = require('./data/schema-version-control');

async function migrateUserSchema() {
  const result = await migrateSchemaToLatest(SCHEMA_TYPES.USER);
  
  if (result.success) {
    console.log(`Successfully migrated user schema from ${result.fromVersion} to ${result.toVersion}`);
  } else {
    console.error(`Migration failed: ${result.error}`);
  }
}
```

## Migration CLI Tool

A command-line tool is available for executing schema migrations:

```bash
node scripts/migrate-schemas.js --schema=user_schema
node scripts/migrate-schemas.js --all
```

## Adding a New Schema Version

1. Create a new JSON schema file in the appropriate versions directory
2. If complex changes are needed, create a custom migration script
3. Update the current schema file
4. Run migration tests
5. Deploy changes and execute migration on target environment

## Best Practices

1. **Test Migrations**: Always test migrations thoroughly on a copy of production data
2. **Backup First**: Create database backups before applying migrations
3. **Minimize Disruption**: Design migrations to be fast and non-blocking when possible
4. **Rollback Plan**: Always have a plan to rollback a migration if issues occur
5. **Document Changes**: Keep a changelog of schema changes and their justifications