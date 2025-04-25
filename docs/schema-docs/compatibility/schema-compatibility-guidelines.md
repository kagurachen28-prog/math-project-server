# Schema Compatibility Guidelines

## Introduction

This document outlines the schema compatibility guidelines for the Math Project. Following these guidelines ensures that schema changes are controlled, predictable, and maintain data integrity throughout the application lifecycle.

## Semantic Versioning Rules

We use semantic versioning (MAJOR.MINOR.PATCH) for all schema definitions:

### MAJOR Version Changes (x.0.0)

Major version changes indicate **breaking changes** that:
- Require custom migration scripts
- May result in data loss if not properly migrated
- Cannot be automatically handled by the system

Examples of major changes:
- Deleting a required field
- Changing a field type (e.g., string to number)
- Renaming fields without providing compatibility
- Changing primary key structure
- Changing field constraints in a more restrictive way

Each major version change MUST:
- Include comprehensive migration scripts
- Provide rollback capabilities
- Be thoroughly tested with production data samples
- Include detailed developer documentation

### MINOR Version Changes (0.x.0)

Minor version changes indicate **backward compatible additions** that:
- Can be automatically migrated in most cases
- Add new capabilities without breaking existing data
- Maintain compatibility with previous versions of the same major version

Examples of minor changes:
- Adding new fields (with sensible defaults or nullable)
- Adding new validation rules that don't invalidate existing data
- Relaxing constraints (e.g., increasing a max length)
- Adding new options to enums
- Adding new capabilities to objects

### PATCH Version Changes (0.0.x)

Patch version changes are **non-structural changes** that:
- Don't change the data structure
- Don't require migration
- Don't affect validation logic

Examples of patch changes:
- Updating field descriptions
- Improving schema documentation
- Adding examples
- Fixing typos in schema definitions
- Enhancing UI metadata without changing validation

## Backward Compatibility Guidelines

### Always Required

1. **Maintain Field Compatibility**
   - Avoid renaming fields
   - Never delete fields in minor versions
   - Consider backwards-compatible paths before breaking changes

2. **Additive-Only Design**
   - Keep changes additive in minor versions
   - Set sensible defaults for new fields
   - Make new fields nullable or optional

3. **Validation Constraints**
   - Prefer relaxing constraints in minor versions
   - Only tighten constraints in major versions
   - Consider the impact on existing data

### Strongly Recommended

1. **Deprecation Strategy**
   - Mark fields for deprecation before removal
   - Support legacy fields for at least one major version
   - Provide clear migration documentation

2. **Schema Documentation**
   - Document schema changes comprehensively
   - Note deprecated fields in the schema definition
   - Include examples of valid data for new fields

3. **Client Compatibility**
   - Ensure client-side validations adapt to schema changes
   - Test old clients with new schemas (where applicable)
   - Test new clients with old data

## Version Change Recording

### Change Log Requirements

For every schema version change, the following information MUST be recorded:

1. **Version Numbers**
   - Previous version
   - New version
   - Whether a custom migration script is required

2. **Change Description**
   - Clear description of all changes made
   - Justification for each change
   - Impact assessment

3. **Compatibility Impacts**
   - Fields affected
   - Validation changes
   - Client-side impacts

### Change Log Format

```json
{
  "schemaType": "user_schema",
  "fromVersion": "1.0.0",
  "toVersion": "1.1.0",
  "date": "2025-04-23",
  "author": "Developer Name",
  "requiresMigration": true,
  "customMigrationScript": "user_schema_1.0.0_to_1.1.0.js",
  "changes": [
    {
      "type": "add",
      "field": "emailVerified",
      "description": "Boolean flag indicating if email is verified",
      "default": false,
      "impact": "None - new optional field"
    },
    {
      "type": "modify",
      "field": "email",
      "description": "Added format validation for email",
      "impact": "Low - validates email format"
    }
  ],
  "compatibilityNotes": "This version maintains backward compatibility with v1.0.0. All existing data will be valid against the new schema.",
  "clientImpact": "Client applications should update to display email verification status."
}
```

### Repository Location

Schema change logs are stored in:
- `/math-project-server/data/schema/changelogs/[schema_type]/v[version].changelog.json`

## Naming Conventions

### Schema Files

Schema files follow these naming conventions:
- Current schema: `[schema_type].schema.json`
- Versioned schema: `v[major].[minor].[patch].json`

Examples:
- `user_schema.schema.json` (current version)
- `v1.0.0.json` (initial version)
- `v1.1.0.json` (minor update)
- `v2.0.0.json` (major update)

### Migration Scripts

Migration scripts follow these naming conventions:
- `[schema_type]_[from_version]_to_[to_version].js`

Examples:
- `user_schema_1.0.0_to_1.1.0.js`
- `exam_result_schema_2.0.0_to_2.1.0.js`

## Testing Requirements

Before implementing any schema changes, the following tests MUST pass:

1. **Validation Tests**
   - Existing valid data should pass (for minor/patch changes)
   - Invalid data should fail appropriately
   - Edge cases should be handled correctly

2. **Migration Tests**
   - Migration scripts must be tested against sample data
   - Automated migrations must be verified
   - Performance impact must be assessed

3. **Rollback Tests**
   - Rollback functionality must be verified
   - Data integrity must be maintained after rollback

## Conclusion

These guidelines ensure that schema changes in the Math Project are predictable, manageable, and maintain data integrity. By following these practices, we can evolve our data structures while minimizing disruptions and preventing data loss.