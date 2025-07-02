# Math Project Database Schema

## Overview

The Math Project uses SQLite as its database engine. The database is designed to support a comprehensive mathematics learning platform with features including:
- User management and authentication
- Math competitions and exams
- Problem tracking and attempts
- Knowledge point management
- Progress tracking
- AI-generated content

## Database Location

- **Primary Database**: `knowledge.db` (located at project root)
- **Database Engine**: SQLite 3

## Table Structure

### 1. User Management

#### users
Stores user account information and authentication details.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | User's unique identifier |
| provider | TEXT | NOT NULL | Authentication provider (e.g., 'local', 'google') |
| provider_id | TEXT | NOT NULL | Provider-specific user ID |
| email | TEXT | NOT NULL | User's email address |
| name | TEXT | | User's display name |
| password | TEXT | | Hashed password (for local auth) |
| is_admin | BOOLEAN | DEFAULT FALSE | Admin privileges flag |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Account creation time |

**Indexes**: 
- `idx_users_is_admin` on (is_admin)
- **Unique Constraint**: (provider, provider_id)

#### user_roles
Manages user role assignments for fine-grained permissions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Role assignment ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| role_name | TEXT | NOT NULL DEFAULT 'student' | Role name |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Assignment time |

**Indexes**: 
- `idx_user_roles_user` on (user_id)
- **Unique Constraint**: (user_id, role_name)

### 2. Competition Management

#### competitions
Stores math competition definitions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Competition ID |
| abbreviation | TEXT | UNIQUE NOT NULL | Competition code (e.g., 'AMC8') |
| country | TEXT | CHECK(length=2) | Two-letter country code |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |

#### competitions_details
Multi-language competition information.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Detail record ID |
| competition_id | INTEGER | NOT NULL, FK→competitions(id) | Competition reference |
| lang_code | TEXT | NOT NULL CHECK(IN 'en','zh') | Language code |
| title | TEXT | NOT NULL | Competition title |
| description | TEXT | | Competition description |

**Unique Constraint**: (competition_id, lang_code)

#### competition_rules
Competition-specific rules and configurations.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Rule ID |
| competition_id | INTEGER | NOT NULL, FK→competitions(id) | Competition reference |
| year | INTEGER | NOT NULL | Rule year |
| rule_name | TEXT | NOT NULL | Rule identifier |
| description | TEXT | | Rule description |
| time_limit_minutes | INTEGER | DEFAULT 75 | Time limit |
| total_questions | INTEGER | DEFAULT 25 | Number of questions |
| difficulty_levels | TEXT | | JSON difficulty distribution |
| scoring_rules | TEXT | | JSON scoring configuration |
| is_active | BOOLEAN | DEFAULT 1 | Active status |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_competition_rules_competition` on (competition_id)
- `idx_competition_rules_year` on (year)
- `idx_competition_rules_active` on (is_active)
- **Unique Constraint**: (competition_id, year, rule_name)

### 3. Problem Management

#### problems
Central repository for all math problems.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PRIMARY KEY | UUID format problem ID |
| content | JSON | NOT NULL | Complete problem content |
| metadata | JSON | NOT NULL | Problem metadata |
| knowledge_tags | TEXT | | JSON array of knowledge tags |
| difficulty_level | INTEGER | DEFAULT 3, CHECK(1-5) | Difficulty rating |
| category | VARCHAR(50) | | Problem category |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_problems_created_at` on (created_at)
- `idx_problems_knowledge_tags` on (knowledge_tags)
- `idx_problems_difficulty` on (difficulty_level)
- `idx_problems_category` on (category)

#### problem_id_mappings
Tracks problem ID transitions for data migrations.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Mapping ID |
| old_id | TEXT | NOT NULL | Original problem ID |
| new_id | TEXT | NOT NULL | New problem ID |
| type | TEXT | NOT NULL | Mapping type (merge/split/rename) |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Mapping creation time |

**Indexes**: 
- `idx_problem_mappings_old` on (old_id)
- `idx_problem_mappings_new` on (new_id)
- **Unique Constraint**: (old_id, type)

### 4. Exam Management

#### exam_official
Official competition exams.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PRIMARY KEY | UUID format exam ID |
| competition_id | INTEGER | NOT NULL, FK→competitions(id) | Competition reference |
| year | INTEGER | NOT NULL, CHECK(2000-2100) | Exam year |
| paper_type | TEXT | NOT NULL, CHECK(IN 'A','B','Final') | Paper variant |
| duration_minutes | INTEGER | CHECK(>0) | Exam duration |
| is_archived | BOOLEAN | DEFAULT FALSE | Archive status |
| metadata | JSON | | Additional metadata |

**Indexes**: 
- `idx_exam_official_competition_year` on (competition_id, year)
- **Unique Constraint**: (competition_id, year, paper_type)

#### exam_mock
User-created mock exams.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PRIMARY KEY | UUID format exam ID |
| creator_id | TEXT | NOT NULL | Creator user ID |
| title | TEXT | NOT NULL, CHECK(length≤100) | Exam title |
| description | TEXT | | Exam description |
| is_public | BOOLEAN | DEFAULT FALSE | Public visibility |
| is_template | BOOLEAN | DEFAULT FALSE | Template status |
| tags | TEXT | | JSON array of tags |
| duration_minutes | INTEGER | CHECK(>0) | Exam duration |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |
| metadata | JSON | | Additional metadata |

#### exam_ai_generated
AI-generated practice exams.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PRIMARY KEY | UUID format exam ID |
| creator_id | TEXT | NOT NULL | Creator user ID |
| competition_id | INTEGER | NOT NULL, FK→competitions(id) | Competition reference |
| competition_rule_id | INTEGER | FK→competition_rules(id) | Rule reference |
| year | INTEGER | NOT NULL | Target year |
| title | TEXT | NOT NULL | Exam title |
| target_difficulty | INTEGER | DEFAULT 3, CHECK(1-5) | Target difficulty |
| is_public | BOOLEAN | DEFAULT FALSE | Public visibility |
| duration_minutes | INTEGER | DEFAULT 75 | Exam duration |
| generated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Generation time |
| expires_at | TIMESTAMP | | Expiration time |
| metadata | JSON | | Additional metadata |

**Indexes**: 
- `idx_ai_exams_rule` on (competition_rule_id)
- `idx_ai_exams_creator` on (creator_id)
- `idx_ai_exams_public` on (is_public)
- `idx_ai_exams_generated` on (generated_at)

#### exam_problems
Junction table linking exams to problems.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| exam_id | TEXT | NOT NULL | Exam ID |
| exam_type | TEXT | NOT NULL, CHECK(IN 'official','mock','ai') | Exam type |
| problem_id | TEXT | NOT NULL, FK→problems(id) | Problem reference |
| question_order | INTEGER | NOT NULL, CHECK(>0) | Display order |
| section | TEXT | | Section name |
| custom_score_rule | JSON | | Custom scoring override |

**Primary Key**: (exam_id, exam_type, problem_id)
**Indexes**: 
- `idx_exam_problems_order` on (exam_id, exam_type, question_order)

#### exam_details
Multi-language exam information.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Detail record ID |
| exam_id | TEXT | NOT NULL | Exam ID |
| exam_type | TEXT | NOT NULL | Exam type |
| language | TEXT | NOT NULL | Language code |
| title | TEXT | NOT NULL | Localized title |
| description | TEXT | | Localized description |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |

**Indexes**: 
- `idx_exam_details_exam_id` on (exam_id)
- `idx_exam_details_exam_type` on (exam_type)
- `idx_exam_details_language` on (language)
- **Unique Constraint**: (exam_id, exam_type, language)

#### exam_results
User exam attempt results.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Result ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| exam_id | TEXT | NOT NULL | Exam ID |
| exam_type | TEXT | DEFAULT 'mock' | Exam type |
| score | REAL | NOT NULL | User's score |
| total_questions | INTEGER | NOT NULL | Total question count |
| correct_answers | INTEGER | NOT NULL | Correct answer count |
| time_spent_minutes | INTEGER | | Time spent |
| status | TEXT | DEFAULT 'completed' | Result status |
| is_passed | BOOLEAN | DEFAULT 0 | Pass/fail status |
| submit_time | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Submission time |
| completed_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Completion time |

#### exam_result_answers
Individual answer details for exam results.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Answer ID |
| exam_result_id | INTEGER | NOT NULL, FK→exam_results(id) | Result reference |
| problem_id | TEXT | NOT NULL, FK→problems(id) | Problem reference |
| user_answer | TEXT | | User's answer |
| is_correct | BOOLEAN | DEFAULT 0 | Correctness flag |
| score | REAL | DEFAULT 0 | Points earned |
| time_spent_seconds | INTEGER | | Time on problem |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Answer time |

**Indexes**: 
- `idx_exam_result_answers_result` on (exam_result_id)
- `idx_exam_result_answers_problem` on (problem_id)

### 5. Progress Tracking

#### user_problem_attempts
Tracks individual problem solving attempts.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Attempt ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| problem_id | TEXT | NOT NULL, FK→problems(id) | Problem reference |
| attempt_number | INTEGER | NOT NULL DEFAULT 1 | Attempt sequence |
| answer | TEXT | | User's answer |
| is_correct | BOOLEAN | NOT NULL DEFAULT 0 | Correctness flag |
| time_spent_seconds | INTEGER | | Time spent |
| attempted_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Attempt time |

**Indexes**: 
- `idx_problem_attempts_user` on (user_id)
- `idx_problem_attempts_problem` on (problem_id)
- `idx_problem_attempts_date` on (attempted_at)
- **Unique Constraint**: (user_id, problem_id, attempt_number)

#### user_knowledge_progress
Tracks progress on knowledge points.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Progress ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| knowledge_point_id | INTEGER | NOT NULL, FK→knowledge_points(id) | Knowledge point reference |
| status | TEXT | DEFAULT 'not_started', CHECK(IN statuses) | Progress status |
| progress_percentage | REAL | DEFAULT 0.0, CHECK(0-100) | Completion percentage |
| last_accessed | TIMESTAMP | | Last access time |
| completed_at | TIMESTAMP | | Completion time |
| time_spent_minutes | INTEGER | DEFAULT 0 | Total time spent |
| notes | TEXT | | User notes |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_knowledge_progress_user` on (user_id)
- `idx_knowledge_progress_status` on (status)
- `idx_knowledge_progress_date` on (last_accessed)
- **Unique Constraint**: (user_id, knowledge_point_id)

#### user_category_progress
Aggregated progress by category.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Progress ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| category_key | VARCHAR(50) | NOT NULL | Category identifier |
| total_knowledge_points | INTEGER | DEFAULT 0 | Total points in category |
| completed_knowledge_points | INTEGER | DEFAULT 0 | Completed points |
| in_progress_knowledge_points | INTEGER | DEFAULT 0 | In-progress points |
| progress_percentage | REAL | DEFAULT 0.0 | Overall progress |
| last_accessed | TIMESTAMP | | Last access time |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_user_category_progress_user` on (user_id)
- **Unique Constraint**: (user_id, category_key)

#### user_exam_attempts
Tracks exam taking sessions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Attempt ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| exam_id | TEXT | NOT NULL | Exam ID |
| exam_type | TEXT | NOT NULL, CHECK(IN types) | Exam type |
| started_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Start time |
| completed_at | TIMESTAMP | | Completion time |
| completed | BOOLEAN | DEFAULT 0 | Completion flag |
| score | REAL | | Final score |
| total_score | REAL | | Maximum possible score |
| time_spent_minutes | INTEGER | | Time spent |
| answers | JSON | | Answer data |
| metadata | JSON | | Additional data |

**Indexes**: 
- `idx_exam_attempts_user` on (user_id)
- `idx_exam_attempts_exam` on (exam_id, exam_type)
- `idx_exam_attempts_date` on (started_at)

### 6. Knowledge Management

#### knowledge_points
Knowledge point definitions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Knowledge point ID |
| category_key | VARCHAR(50) | NOT NULL | Category reference |
| subcategory_key | VARCHAR(50) | NOT NULL | Subcategory reference |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_knowledge_points_category` on (category_key)
- `idx_knowledge_points_subcategory` on (subcategory_key)

#### knowledge_points_i18n
Multi-language knowledge point content.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Translation ID |
| knowledge_point_id | INTEGER | NOT NULL, FK→knowledge_points(id) | Knowledge point reference |
| lang_code | VARCHAR(10) | NOT NULL | Language code |
| title | TEXT | NOT NULL | Localized title |
| description | TEXT | | Brief description |
| detailed_description | TEXT | | Detailed explanation |
| examples | TEXT | | JSON array of examples |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_knowledge_points_i18n_knowledge_point_id` on (knowledge_point_id)
- `idx_knowledge_points_i18n_lang_code` on (lang_code)
- **Unique Constraint**: (knowledge_point_id, lang_code)

### 7. Formula Management

#### category_formulas
Mathematical formulas by category.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Formula ID |
| category_key | VARCHAR(50) | NOT NULL | Category reference |
| formula_name | TEXT | NOT NULL | Formula name |
| formula_content | TEXT | NOT NULL | LaTeX formula content |
| difficulty_level | INTEGER | DEFAULT 1, CHECK(1-5) | Difficulty rating |
| display_order | INTEGER | DEFAULT 0 | Display sequence |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_category_formulas_category` on (category_key)
- `idx_category_formulas_difficulty` on (difficulty_level)

#### user_formula_progress
Tracks user's formula learning progress.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Progress ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| formula_id | INTEGER | NOT NULL, FK→category_formulas(id) | Formula reference |
| is_learned | BOOLEAN | DEFAULT 0 | Learning status |
| times_reviewed | INTEGER | DEFAULT 0 | Review count |
| last_reviewed | TIMESTAMP | | Last review time |
| confidence_level | INTEGER | DEFAULT 0, CHECK(0-100) | Confidence percentage |
| notes | TEXT | | User notes |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_user_formula_progress_user` on (user_id)
- `idx_user_formula_progress_formula` on (formula_id)
- `idx_user_formula_progress_learned` on (is_learned)
- **Unique Constraint**: (user_id, formula_id)

### 8. Statistics and Analytics

#### user_daily_stats
Daily activity statistics per user.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Stat record ID |
| user_id | INTEGER | NOT NULL, FK→users(id) | User reference |
| date | DATE | NOT NULL | Activity date |
| problems_attempted | INTEGER | DEFAULT 0 | Problems tried |
| problems_solved | INTEGER | DEFAULT 0 | Problems solved |
| knowledge_points_studied | INTEGER | DEFAULT 0 | Knowledge points accessed |
| formulas_learned | INTEGER | DEFAULT 0 | Formulas learned |
| exams_taken | INTEGER | DEFAULT 0 | Exams attempted |
| study_time_minutes | INTEGER | DEFAULT 0 | Total study time |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update time |

**Indexes**: 
- `idx_user_daily_stats_user_date` on (user_id, date)
- **Unique Constraint**: (user_id, date)

### 9. System Tables

#### validation_performance
Schema validation performance metrics.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Record ID |
| schema_type | VARCHAR(100) | NOT NULL | Schema identifier |
| operation | VARCHAR(50) | NOT NULL | Operation type |
| duration_ms | INTEGER | NOT NULL | Duration in milliseconds |
| data_size | INTEGER | | Data size in bytes |
| is_successful | BOOLEAN | DEFAULT 1 | Success flag |
| error_message | TEXT | | Error details |
| timestamp | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Event time |
| metadata | JSON | | Additional data |

**Indexes**: 
- `idx_validation_perf_schema_op` on (schema_type, operation)

#### validation_errors
Schema validation error log.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Error ID |
| schema_type | VARCHAR(100) | NOT NULL | Schema identifier |
| error_type | VARCHAR(100) | NOT NULL | Error category |
| error_message | TEXT | NOT NULL | Error description |
| field_path | TEXT | | Field location |
| invalid_value | TEXT | | Problematic value |
| timestamp | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Error time |
| metadata | JSON | | Additional context |

**Indexes**: 
- `idx_validation_errors_schema_type` on (schema_type)

#### migrations
Database migration tracking.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT | Migration ID |
| filename | TEXT | UNIQUE NOT NULL | Migration file name |
| applied_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Application time |

## Views

### exams
Unified view of all exam types for simplified querying.

```sql
CREATE VIEW exams AS
SELECT 
  id, competition_id, year, 'official' as exam_type,
  NULL as title, paper_type as description, duration_minutes,
  is_archived, NULL as created_by, NULL as created_at, 1 as is_public
FROM exam_official
UNION ALL
SELECT 
  id, NULL as competition_id, NULL as year, 'mock' as exam_type,
  title, description, duration_minutes, FALSE as is_archived,
  creator_id as created_by, created_at, is_public
FROM exam_mock
UNION ALL
SELECT 
  id, competition_id, year, 'ai_generated' as exam_type,
  title, NULL as description, duration_minutes, FALSE as is_archived,
  creator_id as created_by, generated_at as created_at, is_public
FROM exam_ai_generated;
```

## Key Design Principles

1. **UUID Primary Keys**: Problems and exams use TEXT UUID primary keys for distributed generation
2. **Multi-language Support**: Separate i18n tables for content localization
3. **JSON Storage**: Flexible metadata and configuration storage using JSON columns
4. **Audit Trail**: Most tables include created_at and updated_at timestamps
5. **Soft References**: Some foreign keys use TEXT to support external ID systems
6. **Performance Indexes**: Strategic indexes on frequently queried columns
7. **Data Integrity**: CHECK constraints ensure valid data states

## Migration Strategy

1. Migrations are tracked in the `migrations` table
2. Migration files are numbered sequentially (e.g., 001_add_missing_tables.sql)
3. The consolidated schema (000_consolidated_schema.sql) represents the complete current state
4. Use the migration runner script to apply pending migrations