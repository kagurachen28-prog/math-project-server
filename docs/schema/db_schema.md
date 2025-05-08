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

*This documentation is maintained alongside schema changes. Last updated: 2025-05-08*
