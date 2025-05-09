# Math Project Database Schema

## Overview

This document describes the database tables and their relationships in the math-project application.
The database structure is derived from the JSON schemas in `src/data/schema/current/`.

## Core Tables

### Users
Stores user account information.

| Column          | Type      | Description                   |
|-----------------|-----------|-------------------------------|
| id              | INTEGER   | Primary key                   |
| provider        | TEXT      | Authentication provider       |
| provider_id     | TEXT      | Unique ID from provider       |
| email           | TEXT      | User's email address          |
| name            | TEXT      | User's full name              |
| created_at      | TIMESTAMP | Account creation timestamp    |
| password        | TEXT      | Password (for local provider) |

### Problems
Stores math problems.

| Column           | Type      | Description                   |
|------------------|-----------|-------------------------------|
| id               | TEXT      | Primary key (UUID format)     |
| content          | JSON      | Problem content (JSON format) |
| metadata         | JSON      | Metadata information          |
| knowledge_tags   | TEXT      | Knowledge point tags (JSON)   |
| created_at       | TIMESTAMP | Creation timestamp            |
| updated_at       | TIMESTAMP | Last update timestamp         |

### Knowledge_Points
Stores mathematical knowledge points.

| Column           | Type      | Description                   |
|------------------|-----------|-------------------------------|
| id               | INTEGER   | Primary key                   |
| category_key     | VARCHAR   | Category key                  |
| subcategory_key  | VARCHAR   | Subcategory key               |
| created_at       | TIMESTAMP | Creation timestamp            |
| updated_at       | TIMESTAMP | Last update timestamp         |

### Knowledge_Points_I18n
Stores localized knowledge point content.

| Column               | Type      | Description                   |
|----------------------|-----------|-------------------------------|
| id                   | INTEGER   | Primary key                   |
| knowledge_point_id   | INTEGER   | Reference to Knowledge_Points |
| lang_code            | VARCHAR   | Language code (en, zh, etc.)  |
| title                | TEXT      | Localized title               |
| description          | TEXT      | Basic description             |
| detailed_description | TEXT      | Detailed content              |
| examples             | TEXT      | Examples (JSON format)        |
| created_at           | TIMESTAMP | Creation timestamp            |
| updated_at           | TIMESTAMP | Last update timestamp         |

## Competition Tables

### Competitions
Stores math competitions.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| abbreviation     | TEXT      | Competition abbreviation (unique) |
| country          | TEXT      | Country code (2 chars)          |
| created_at       | TIMESTAMP | Creation timestamp              |

### Competitions_Details
Stores localized competition details.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| competition_id   | INTEGER   | Reference to Competitions       |
| lang_code        | TEXT      | Language code (en, zh)          |
| title            | TEXT      | Localized competition title     |
| description      | TEXT      | Localized description           |

### Competition_Rules
Stores rules for competitions.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| competition_id   | INTEGER   | Reference to Competitions       |
| year             | INTEGER   | Competition year                |
| question_scores  | JSON      | Scoring rules as JSON           |
| metadata         | JSON      | Additional metadata             |

## Exam Tables

### Exam_Official
Stores official exam definitions.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | TEXT      | Primary key (UUID format)       |
| competition_id   | INTEGER   | Reference to Competitions       |
| year             | INTEGER   | Exam year                       |
| paper_type       | TEXT      | Paper type (A, B, Final)        |
| duration_minutes | INTEGER   | Exam duration in minutes        |
| is_archived      | BOOLEAN   | Whether exam is archived        |
| metadata         | JSON      | Additional metadata             |

### Exam_Mock
Stores mock exam definitions.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | TEXT      | Primary key (UUID format)       |
| creator_id       | TEXT      | Creator's user ID               |
| title            | TEXT      | Exam title                      |
| description      | TEXT      | Exam description                |
| is_public        | BOOLEAN   | Whether exam is public          |
| is_template      | BOOLEAN   | Whether it can be used as template |
| tags             | TEXT      | Tags (JSON array)               |
| duration_minutes | INTEGER   | Exam duration in minutes        |
| created_at       | TIMESTAMP | Creation timestamp              |
| updated_at       | TIMESTAMP | Last update timestamp           |
| metadata         | JSON      | Additional metadata             |

### Exam_AI_Generated
Stores AI-generated exam definitions.

| Column            | Type      | Description                    |
|-------------------|-----------|--------------------------------|
| id                | TEXT      | Primary key (UUID format)      |
| base_exam_id      | TEXT      | Original exam ID (optional)    |
| model_name        | TEXT      | AI model identifier            |
| prompt            | TEXT      | Generation prompt              |
| difficulty_target | INTEGER   | Target difficulty (1-5)        |
| question_count    | INTEGER   | Number of questions            |
| cost_credits      | INTEGER   | Computation credits used       |
| generated_at      | TIMESTAMP | Generation timestamp           |
| metadata          | JSON      | Additional metadata            |

### Exam_Problems
Maps exams to problems.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| exam_id          | TEXT      | Reference to exam tables        |
| exam_type        | TEXT      | Exam type (official, mock, ai)  |
| problem_id       | TEXT      | Reference to Problems           |
| question_order   | INTEGER   | Problem position in exam        |
| section          | TEXT      | Section (e.g., algebra, geometry) |
| custom_score_rule| JSON      | Custom scoring rule             |

## Validation Tables

### Validation_Errors
Tracks schema validation errors.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| endpoint         | TEXT      | API endpoint                    |
| method           | TEXT      | HTTP method                     |
| schema_name      | TEXT      | Schema name                     |
| error_type       | TEXT      | Error type                      |
| error_path       | TEXT      | Error path in data              |
| error_message    | TEXT      | Error message                   |
| ip_address       | TEXT      | Client IP address               |
| user_agent       | TEXT      | Client user agent               |
| request_body     | TEXT      | Request body                    |
| timestamp        | DATETIME  | Error timestamp                 |

### Validation_Performance
Tracks schema validation performance.

| Column           | Type      | Description                     |
|------------------|-----------|---------------------------------|
| id               | INTEGER   | Primary key                     |
| schema_name      | TEXT      | Schema name                     |
| operation        | TEXT      | Operation type                  |
| duration_ms      | INTEGER   | Duration in milliseconds        |
| endpoint         | TEXT      | API endpoint                    |
| method           | TEXT      | HTTP method                     |
| data_size        | INTEGER   | Data size                       |
| success          | BOOLEAN   | Validation success              |
| system_load      | TEXT      | System load                     |
| memory_usage_mb  | INTEGER   | Memory usage in MB              |
| timestamp        | DATETIME  | Performance record timestamp    |

## Backup Tables

### Knowledge_Points_Backup
Backup table for knowledge points.

| Column             | Type      | Description                   |
|--------------------|-----------|-------------------------------|
| id                 | INTEGER   | Knowledge point ID            |
| category           | TEXT      | Category                      |
| subcategory        | TEXT      | Subcategory                   |
| title              | TEXT      | Title                         |
| description        | TEXT      | Description                   |
| detailedDescription| TEXT      | Detailed description          |
| examples           | TEXT      | Examples                      |

## Schema Validation and Migrations

The database schema is maintained in sync with JSON Schema definitions through:

1. Schema-to-SQL migration utilities
2. Version control of database migrations
3. Validation of database structure against schema definitions

When schema definitions change, migrations are automatically generated and applied.

For more information on schema validation, see [Schema Validation Plan](../schema-validation-plan.md).

---

*This documentation is maintained alongside schema changes. Last updated: 2025-05-10*
