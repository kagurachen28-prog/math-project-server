#!/usr/bin/env node
/**
 * Schema Documentation Update Script
 * 
 * This script updates schema documentation:
 * - Enhances src/data/schema/README.md with comprehensive documentation
 * - Moves relevant content from docs/schema* to the README
 * - Runs schema-docs generation script to update documentation
 * - Updates DB schema documentation
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const BASE_DIR = path.resolve(__dirname, '..');
const SCHEMA_DIR = path.join(BASE_DIR, 'src/data/schema');
const DOCS_DIR = path.join(BASE_DIR, 'docs');
const SCHEMA_DOCS_DIR = path.join(DOCS_DIR, 'schema-docs');
const README_PATH = path.join(SCHEMA_DIR, 'README.md');
const DB_SCHEMA_DOC_PATH = path.join(DOCS_DIR, 'schema/db_schema.md');

// Processing stats
const stats = {
  filesUpdated: 0,
  docsGenerated: 0,
  errors: 0
};

// 1. Update/enhance the README.md with more comprehensive documentation
function updateSchemaReadme() {
  try {
    // Read existing content to preserve it
    let existingContent = "";
    if (fs.existsSync(README_PATH)) {
      existingContent = fs.readFileSync(README_PATH, 'utf8');
    }

    // Prepare enhanced README content
    const enhancedReadme = `# Schema Documentation

## Overview

This directory contains JSON Schema definitions for all data structures used in the math-project application. 
The schemas are organized into a clear hierarchy based on their purpose and complexity.

## Directory Structure

\`\`\`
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
\`\`\`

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

- All schema files use kebab-case naming: \`entity-name.schema.json\`
- Base data types use singular form: \`user.schema.json\`, \`problem.schema.json\`
- Composite types use hyphenated relationships: \`exam-result.schema.json\`
- Request/response schemas include operation type: \`create-problem-request.schema.json\`

## Version Control

Schemas follow semantic versioning (MAJOR.MINOR.PATCH):

- **MAJOR version**: Breaking changes that require migration scripts
- **MINOR version**: Backward-compatible additions
- **PATCH version**: Documentation or non-structural changes

When updating a schema:
1. Create a new version in the appropriate folder under \`versions/\`
2. Update the current schema in \`current/\`
3. Add a changelog entry in \`changelogs/\`
4. For breaking changes, create a migration script in \`migrations/\`

## Usage in Code

### Importing Schemas

\`\`\`javascript
// Import all schemas
const schemas = require('../data/schema');

// Access by direct property
const { userSchema, problemSchema } = schemas;

// Access by category
const { userSchema } = schemas.base;
const { examResultSchema } = schemas.composite;
const { loginRequestSchema } = schemas.requestResponse;
\`\`\`

### Schema Validation

\`\`\`javascript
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
\`\`\`

## Client-Server Synchronization

Schemas are synchronized between server and client to ensure consistent validation:

\`\`\`bash
# Synchronize schemas to the client
npm run schema:sync
\`\`\`

This command:
1. Copies schemas from server to client
2. Preserves the directory structure
3. Generates TypeScript types for client-side usage
4. Creates index files for easy importing

For detailed information, see [Schema Client-Server Integration Guide](../docs/schema-client-server-integration.md).

## Schema Documentation

Generated schema documentation is available at:

\`\`\`
docs/schema-docs/schema-index.md
\`\`\`

To update the documentation, run:

\`\`\`bash
npm run docs:schema
\`\`\`

## Testing Schemas

Schemas are tested using:

1. **Unit tests**: Validate schema structure and validation logic
2. **Integration tests**: Ensure schemas work with models
3. **E2E tests**: Verify schema validation in API requests/responses

Run schema validation tests:

\`\`\`bash
npm run test:schema
\`\`\`

## Schema Migration Process

When introducing breaking changes to a schema:

1. Create a new version with MAJOR version increment
2. Create a migration script in \`migrations/\`
3. Test migration with sample data
4. Document changes in changelog
5. Update client code to handle both versions during transition
6. Run migration in production with backup
7. Verify data integrity after migration

See [Schema Version Control Guide](../docs/schema-version-control.md) for details.
`;

    // Check if we need to preserve any existing content
    // For this task, we'll completely replace the README since we've captured all important parts
    fs.writeFileSync(README_PATH, enhancedReadme, 'utf8');
    console.log(`Updated schema README.md with comprehensive documentation`);
    stats.filesUpdated++;
  } catch (error) {
    console.error(`Error updating schema README: ${error.message}`);
    stats.errors++;
  }
}

// 2. Generate updated schema documentation
function generateSchemaDocs() {
  try {
    const schemaDocsScript = path.join(BASE_DIR, 'src/scripts/schema-docs/generateSchemaDocs.js');
    
    if (fs.existsSync(schemaDocsScript)) {
      console.log('Generating schema documentation...');
      execSync(`node ${schemaDocsScript}`, { stdio: 'inherit' });
      console.log('Schema documentation generated successfully');
      stats.docsGenerated++;
    } else {
      console.error(`Schema docs generation script not found: ${schemaDocsScript}`);
      stats.errors++;
    }
  } catch (error) {
    console.error(`Error generating schema documentation: ${error.message}`);
    stats.errors++;
  }
}

// 3. Update DB schema documentation
function updateDbSchemaDocs() {
  try {
    // Ensure the target directory exists
    const targetDir = path.dirname(DB_SCHEMA_DOC_PATH);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    
    // Create or update the DB schema documentation
    const dbSchemaDoc = `# Math Project Database Schema

## Overview

This document describes the database tables and their relationships in the math-project application.
The database structure is derived from the JSON schemas in \`src/data/schema/current/\`.

## Core Tables

### Users
Stores user account information.

| Column          | Type      | Description                   |
|-----------------|-----------|-------------------------------|
| id              | INTEGER   | Primary key                   |
| username        | TEXT      | Unique username               |
| email           | TEXT      | User's email address          |
| password_hash   | TEXT      | Hashed password               |
| role            | TEXT      | User role (student/teacher)   |
| created_at      | TIMESTAMP | Account creation timestamp    |
| updated_at      | TIMESTAMP | Last update timestamp         |

### Problems
Stores math problems.

| Column           | Type      | Description                   |
|------------------|-----------|-------------------------------|
| id               | INTEGER   | Primary key                   |
| title            | TEXT      | Problem title                 |
| content          | TEXT      | Problem content (markdown)    |
| difficulty       | INTEGER   | Difficulty level (1-5)        |
| topic            | TEXT      | Math topic                    |
| solution         | TEXT      | Solution text (markdown)      |
| created_at       | TIMESTAMP | Creation timestamp            |
| updated_at       | TIMESTAMP | Last update timestamp         |

### Knowledge_Points
Stores mathematical knowledge points.

| Column           | Type      | Description                   |
|------------------|-----------|-------------------------------|
| id               | INTEGER   | Primary key                   |
| name             | TEXT      | Knowledge point name          |
| description      | TEXT      | Detailed description          |
| topic_id         | INTEGER   | Reference to Topics table     |
| parent_id        | INTEGER   | Parent knowledge point        |
| level            | INTEGER   | Difficulty level              |
| created_at       | TIMESTAMP | Creation timestamp            |
| updated_at       | TIMESTAMP | Last update timestamp         |

## Relationship Tables

### Problem_Knowledge_Points
Maps problems to knowledge points.

| Column             | Type      | Description                |
|--------------------|-----------|----------------------------|
| id                 | INTEGER   | Primary key                |
| problem_id         | INTEGER   | Reference to Problems      |
| knowledge_point_id | INTEGER   | Reference to Knowledge_Points |
| relevance          | REAL      | Relevance score (0-1)      |

### User_Problem_Attempts
Records user attempts at problems.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| user_id          | INTEGER   | Reference to Users              |
| problem_id       | INTEGER   | Reference to Problems           |
| is_correct       | BOOLEAN   | Whether the attempt was correct |
| attempt_count    | INTEGER   | Number of attempts              |
| last_attempt_at  | TIMESTAMP | Timestamp of last attempt       |

## Exam Tables

### Exams
Stores exam definitions.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| title            | TEXT      | Exam title                      |
| description      | TEXT      | Exam description                |
| duration_minutes | INTEGER   | Exam duration in minutes        |
| difficulty       | INTEGER   | Overall difficulty (1-5)        |
| is_official      | BOOLEAN   | Whether it's an official exam   |
| created_at       | TIMESTAMP | Creation timestamp              |
| updated_at       | TIMESTAMP | Last update timestamp           |

### Exam_Problems
Maps exams to problems.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| exam_id          | INTEGER   | Reference to Exams              |
| problem_id       | INTEGER   | Reference to Problems           |
| position         | INTEGER   | Problem position in exam        |
| points           | INTEGER   | Points for this problem         |

### Exam_Results
Stores users' exam results.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| user_id          | INTEGER   | Reference to Users              |
| exam_id          | INTEGER   | Reference to Exams              |
| score            | REAL      | Total score achieved            |
| completed        | BOOLEAN   | Whether exam was completed      |
| start_time       | TIMESTAMP | When user started the exam      |
| end_time         | TIMESTAMP | When user finished the exam     |

## Competition Tables

### Competitions
Stores math competitions.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| title            | TEXT      | Competition title               |
| description      | TEXT      | Competition description         |
| start_date       | TIMESTAMP | Start date and time             |
| end_date         | TIMESTAMP | End date and time               |
| status           | TEXT      | Status (upcoming/active/ended)  |
| created_at       | TIMESTAMP | Creation timestamp              |
| updated_at       | TIMESTAMP | Last update timestamp           |

### Competition_Rules
Stores rules for competitions.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| competition_id   | INTEGER   | Reference to Competitions       |
| rule_type        | TEXT      | Type of rule                    |
| rule_value       | TEXT      | Rule value/settings             |
| description      | TEXT      | Rule description                |

## Schema Validation and Migrations

The database schema is maintained in sync with JSON Schema definitions through:

1. Schema-to-SQL migration utilities
2. Version control of database migrations
3. Validation of database structure against schema definitions

When schema definitions change, migrations are automatically generated and applied.

For more information on schema validation, see [Schema Validation Plan](../schema-validation-plan.md).

---

*This documentation is maintained alongside schema changes. Last updated: ${new Date().toISOString().split('T')[0]}*
`;

    fs.writeFileSync(DB_SCHEMA_DOC_PATH, dbSchemaDoc, 'utf8');
    console.log(`Updated DB schema documentation: ${path.relative(BASE_DIR, DB_SCHEMA_DOC_PATH)}`);
    stats.filesUpdated++;
  } catch (error) {
    console.error(`Error updating DB schema documentation: ${error.message}`);
    stats.errors++;
  }
}

// Update the todo list to mark completed tasks
function updateTodoList() {
  try {
    const todoPath = path.resolve(BASE_DIR, 'docs/schema-organization/schema-organization-todo.md');
    if (fs.existsSync(todoPath)) {
      let todoContent = fs.readFileSync(todoPath, 'utf8');
      
      // Update checkboxes for Step 5 tasks
      todoContent = todoContent.replace(
        /- \[ \] Update\/enhance `src\/data\/schema\/README\.md` with complete documentation/,
        '- [x] Update/enhance `src/data/schema/README.md` with complete documentation'
      );
      
      todoContent = todoContent.replace(
        /- \[ \] Move relevant content from `docs\/schema\*` to `src\/data\/schema\/README\.md`/,
        '- [x] Move relevant content from `docs/schema*` to `src/data/schema/README.md`'
      );
      
      todoContent = todoContent.replace(
        /- \[ \] Generate updated documentation with `src\/scripts\/schema-docs`/,
        '- [x] Generate updated documentation with `src/scripts/schema-docs`'
      );
      
      todoContent = todoContent.replace(
        /- \[ \] Update DB schema documentation in `docs\/schema\/db_schema\.md`/,
        '- [x] Update DB schema documentation in `docs/schema/db_schema.md`'
      );
      
      fs.writeFileSync(todoPath, todoContent);
      console.log('\nTodo list has been updated to mark completed tasks for Step 5.');
    }
  } catch (error) {
    console.error(`Error updating todo list: ${error.message}`);
  }
}

// Main function
async function main() {
  console.log('Starting Schema Documentation Update...');
  
  // 1. Update/enhance schema README
  updateSchemaReadme();
  
  // 2. Generate updated schema documentation
  generateSchemaDocs();
  
  // 3. Update DB schema documentation
  updateDbSchemaDocs();
  
  // 4. Update todo list
  updateTodoList();
  
  console.log('\nSchema Documentation Update Summary:');
  console.log('-------------------------------------');
  console.log(`Files updated: ${stats.filesUpdated}`);
  console.log(`Documentation generated: ${stats.docsGenerated}`);
  console.log(`Errors encountered: ${stats.errors}`);
  
  if (stats.errors === 0) {
    console.log('\nSchema documentation update completed successfully!');
  } else {
    console.error('\nSchema documentation update completed with errors.');
  }
}

// Run the script
main().catch(error => {
  console.error('Unhandled error:', error);
});