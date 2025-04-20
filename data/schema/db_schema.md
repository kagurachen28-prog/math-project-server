# Exam Module Database Schema

## Core Tables

### `exam_official` (Official Exams)
| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key (UUID) |
| `competition_id` | INTEGER | Reference to competitions table |
| `year` | INTEGER | Exam year |
| `paper_type` | TEXT | Type identifier (e.g., "A", "B") |
| `duration_minutes` | INTEGER | Exam duration in minutes |
| `question_count` | INTEGER | Number of questions |
| `total_score` | INTEGER | Maximum possible score (default: 100) |
| `pass_score` | INTEGER | Minimum score to pass |
| `is_archived` | BOOLEAN | Whether this exam is archived |
| `metadata` | JSON | Additional flexible properties |
| `created_at` | TIMESTAMP | Creation timestamp |
| `updated_at` | TIMESTAMP | Last update timestamp |

### `exam_mock` (Mock Exams)
| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key (UUID) |
| `competition_id` | INTEGER | Reference to competitions table |
| `year` | INTEGER | Exam year |
| `title` | TEXT | Descriptive title |
| `duration_minutes` | INTEGER | Exam duration in minutes |
| `question_count` | INTEGER | Number of questions |
| `total_score` | INTEGER | Maximum possible score (default: 100) |
| `pass_score` | INTEGER | Minimum score to pass |
| `user_id` | INTEGER | Creator reference |
| `is_public` | BOOLEAN | Whether this exam is publicly accessible |
| `metadata` | JSON | Additional flexible properties |
| `created_at` | TIMESTAMP | Creation timestamp |
| `updated_at` | TIMESTAMP | Last update timestamp |

### `exam_ai_generated` (AI-Generated Exams)
| Column | Type | Description |
|--------|------|-------------|
| `id` | TEXT | Primary key (UUID) |
| `competition_id` | INTEGER | Reference to competitions table |
| `year` | INTEGER | Exam year |
| `title` | TEXT | Descriptive title |
| `duration_minutes` | INTEGER | Exam duration in minutes |
| `question_count` | INTEGER | Number of questions |
| `total_score` | INTEGER | Maximum possible score (default: 100) |
| `pass_score` | INTEGER | Minimum score to pass |
| `prompt` | TEXT | AI generation prompt |
| `model_version` | TEXT | AI model identifier |
| `user_id` | INTEGER | Creator reference |
| `is_public` | BOOLEAN | Whether this exam is publicly accessible |
| `metadata` | JSON | Additional flexible properties |
| `created_at` | TIMESTAMP | Creation timestamp |
| `updated_at` | TIMESTAMP | Last update timestamp |

## Support Tables

### `exam_details` (Multilingual Exam Details)
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key (autoincrement) |
| `exam_id` | TEXT | Reference to exam ID |
| `exam_type` | TEXT | Type of exam ('official', 'mock', 'ai_generated') |
| `language` | TEXT | Language code ('en', 'zh') |
| `title` | TEXT | Localized title |
| `description` | TEXT | Localized description |
| `created_at` | TIMESTAMP | Creation timestamp |

### `exam_sections` (Exam Sections)
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key (autoincrement) |
| `exam_id` | TEXT | Reference to exam ID |
| `exam_type` | TEXT | Type of exam ('official', 'mock', 'ai_generated') |
| `section_index` | INTEGER | Order within exam |
| `title` | TEXT | Section title |
| `instructions` | TEXT | Section instructions |
| `max_score` | INTEGER | Maximum score for this section |
| `time_minutes` | INTEGER | Time allocation for section (if applicable) |
| `created_at` | TIMESTAMP | Creation timestamp |

### `exam_problems` (Exam-Problem Relationships)
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key (autoincrement) |
| `exam_id` | TEXT | Reference to exam ID |
| `exam_type` | TEXT | Type of exam ('official', 'mock', 'ai_generated') |
| `section_id` | INTEGER | Reference to section (if applicable) |
| `problem_id` | INTEGER | Reference to problems table |
| `problem_index` | INTEGER | Order within exam or section |
| `points` | INTEGER | Points value for this problem |
| `is_bonus` | BOOLEAN | Whether this is a bonus problem |
| `created_at` | TIMESTAMP | Creation timestamp |

## Schema Design Notes

1. The three exam types (official, mock, AI-generated) have distinct tables to reflect their different purposes and characteristics.

2. Official exams use `paper_type` to distinguish between different papers (A/B versions).

3. Mock and AI-generated exams use `title` for user-friendly identification.

4. All tables include a `metadata` JSON field to allow for future extensibility without schema changes.

5. The `exam_problems` table maps problems to exams, maintaining the problem ordering and point values.

| 主体表              | 关系类型 | 目标表               | 业务含义                         |
|---------------------|----------|----------------------|----------------------------------|
| `competitions`      | 1:N      | `competition_rules`  | 一个竞赛有多套评分规则           |
| `competitions`      | 1:N      | `competition_details`| 一个竞赛有多语言描述             |
| `competitions`      | 1:N      | `exam_official`      | 一个竞赛有多场正式考试           |
| `competitions`      | 1:N      | `exam_mock`         | 一个竞赛有多场模拟考试           |
| `competitions`      | 1:N      | `exam_ai_generated` | 一个竞赛有多场AI生成考试         |
| `problems`          | 1:N      | `exam_problems`      | 一道题可被多份考试引用           |
| `exam_official`     | 1:N      | `exam_problems`      | 一份正式考试包含多道题           |
| `exam_mock`        | 1:N      | `exam_problems`      | 一份模拟考试包含多道题           |
| `exam_ai_generated` | 1:N      | `exam_problems`      | 一份AI考试包含多道题             |
