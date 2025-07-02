# Math Project Database Q&A Guide

## Table of Contents

1. [General Database Questions](#general-database-questions)
2. [User Management](#user-management)
3. [Competition and Exam Management](#competition-and-exam-management)
4. [Problem Management](#problem-management)
5. [Progress Tracking](#progress-tracking)
6. [Knowledge Management](#knowledge-management)
7. [Performance and Optimization](#performance-and-optimization)
8. [Data Access Patterns](#data-access-patterns)

---

## General Database Questions

### Q1: What database engine does the Math Project use?
**A:** SQLite 3. The main database file is `knowledge.db` located at the project root.

### Q2: Why was SQLite chosen over other databases?
**A:** SQLite provides:
- Zero configuration and easy deployment
- File-based storage ideal for educational applications
- Excellent performance for read-heavy workloads
- Full ACID compliance
- Built-in JSON support for flexible data structures

### Q3: How do I connect to the database in Node.js?
**A:** Use either `sqlite3` or `better-sqlite3` package:

```javascript
// Using sqlite3 (callback-based)
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

// Using better-sqlite3 (synchronous)
const Database = require('better-sqlite3');
const db = new Database('./knowledge.db');
```

### Q4: What's the difference between using sqlite3 and better-sqlite3?
**A:** 
- `sqlite3`: Asynchronous, callback-based, more widely used
- `better-sqlite3`: Synchronous, faster, better for transactions, cleaner API

### Q5: How are IDs generated in the database?
**A:** Two approaches:
- **INTEGER PRIMARY KEY AUTOINCREMENT**: For user-related tables (users, user_roles, etc.)
- **TEXT PRIMARY KEY (UUID)**: For content tables (problems, exams) to support distributed generation

### Q6: How is JSON data stored and queried?
**A:** SQLite stores JSON as TEXT but provides JSON functions:

```sql
-- Extract JSON field
SELECT json_extract(metadata, '$.difficulty') FROM problems;

-- Query JSON array
SELECT * FROM problems 
WHERE json_extract(knowledge_tags, '$[0]') = 'algebra';
```

---

## User Management

### Q7: How do I create a new user?
**A:** Insert into the users table with proper authentication info:

```javascript
// Using better-sqlite3
const stmt = db.prepare(`
  INSERT INTO users (provider, provider_id, email, name, password)
  VALUES (?, ?, ?, ?, ?)
`);
stmt.run('local', email, email, name, hashedPassword);
```

### Q8: How is user authentication handled?
**A:** The `provider` and `provider_id` fields support multiple auth methods:
- Local auth: provider='local', provider_id=email, password field used
- OAuth: provider='google'/'github', provider_id=external ID, password NULL

### Q9: How do I check if a user is an admin?
**A:** Query the `is_admin` boolean field:

```sql
SELECT is_admin FROM users WHERE id = ?;
```

### Q10: How are user roles managed beyond admin?
**A:** Use the `user_roles` table for fine-grained permissions:

```sql
-- Assign a role
INSERT INTO user_roles (user_id, role_name) VALUES (?, ?);

-- Check user roles
SELECT role_name FROM user_roles WHERE user_id = ?;
```

### Q11: Can a user have multiple roles?
**A:** Yes, the unique constraint is on (user_id, role_name), allowing multiple roles per user.

### Q12: How do I get all users with their roles?
**A:**

```sql
SELECT u.*, GROUP_CONCAT(ur.role_name) as roles
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id
GROUP BY u.id;
```

---

## Competition and Exam Management

### Q13: How are competitions structured in the database?
**A:** Three-table design:
- `competitions`: Core competition data (id, abbreviation, country)
- `competitions_details`: Localized names/descriptions
- `competition_rules`: Year-specific rules and configurations

### Q14: How do I create a new competition?
**A:**

```sql
-- 1. Create competition
INSERT INTO competitions (abbreviation, country) VALUES ('AMC10', 'US');

-- 2. Add localized details
INSERT INTO competitions_details (competition_id, lang_code, title, description)
VALUES (?, 'en', 'AMC 10', 'American Mathematics Competition 10');

-- 3. Add rules for specific year
INSERT INTO competition_rules (competition_id, year, rule_name, time_limit_minutes)
VALUES (?, 2024, 'standard', 75);
```

### Q15: What's the difference between exam types?
**A:**
- **exam_official**: Real competition exams with verified problems
- **exam_mock**: User-created practice exams
- **exam_ai_generated**: AI-generated exams based on competition rules

### Q16: How do I query all exams regardless of type?
**A:** Use the `exams` view:

```sql
SELECT * FROM exams WHERE competition_id = ? AND year = ?;
```

### Q17: How are exam problems linked?
**A:** Through the `exam_problems` junction table:

```sql
-- Add problem to exam
INSERT INTO exam_problems (exam_id, exam_type, problem_id, question_order)
VALUES (?, 'mock', ?, ?);

-- Get all problems for an exam
SELECT p.* FROM problems p
JOIN exam_problems ep ON p.id = ep.problem_id
WHERE ep.exam_id = ? AND ep.exam_type = ?
ORDER BY ep.question_order;
```

### Q18: How do I create a complete mock exam?
**A:**

```javascript
db.transaction(() => {
  // 1. Create exam
  const examId = generateUUID();
  db.prepare(`
    INSERT INTO exam_mock (id, creator_id, title, duration_minutes)
    VALUES (?, ?, ?, ?)
  `).run(examId, userId, title, 75);
  
  // 2. Add problems
  const addProblem = db.prepare(`
    INSERT INTO exam_problems (exam_id, exam_type, problem_id, question_order)
    VALUES (?, 'mock', ?, ?)
  `);
  
  problems.forEach((problemId, index) => {
    addProblem.run(examId, problemId, index + 1);
  });
})();
```

### Q19: How do I handle multi-language exam titles?
**A:** Use the `exam_details` table:

```sql
INSERT INTO exam_details (exam_id, exam_type, language, title, description)
VALUES (?, 'official', 'zh', '美国数学竞赛10年级', '描述...');
```

### Q20: How do I track exam metadata like scoring rules?
**A:** Use the JSON `metadata` column:

```sql
UPDATE exam_official 
SET metadata = json_object(
  'scoring', json_object('correct', 6, 'blank', 1.5, 'wrong', 0),
  'sections', json_array('algebra', 'geometry', 'number_theory')
)
WHERE id = ?;
```

---

## Problem Management

### Q21: How are problems structured?
**A:** Problems use JSON columns for flexibility:
- `content`: Complete problem data (question, choices, solution)
- `metadata`: Source, author, tags, teaching notes
- `knowledge_tags`: Array of knowledge point references

### Q22: How do I create a new problem?
**A:**

```javascript
const problem = {
  id: generateUUID(),
  content: JSON.stringify({
    question: "Solve for x: 2x + 5 = 13",
    choices: ["A) 3", "B) 4", "C) 5", "D) 6"],
    answer: "B",
    solution: "2x + 5 = 13\n2x = 8\nx = 4"
  }),
  metadata: JSON.stringify({
    source: "AMC 8 2023",
    author: "MAA",
    year: 2023
  }),
  knowledge_tags: JSON.stringify(["linear_equations", "algebra"]),
  difficulty_level: 2,
  category: "algebra"
};

db.prepare(`
  INSERT INTO problems (id, content, metadata, knowledge_tags, difficulty_level, category)
  VALUES (?, ?, ?, ?, ?, ?)
`).run(...Object.values(problem));
```

### Q23: How do I search problems by knowledge tags?
**A:**

```sql
-- Find problems with specific tag
SELECT * FROM problems 
WHERE json_extract(knowledge_tags, '$') LIKE '%algebra%';

-- Find problems with multiple tags
SELECT * FROM problems
WHERE json_extract(knowledge_tags, '$') LIKE '%algebra%'
  AND json_extract(knowledge_tags, '$') LIKE '%equations%';
```

### Q24: How do I handle problem ID changes?
**A:** Use the `problem_id_mappings` table:

```sql
-- Record a problem split
INSERT INTO problem_id_mappings (old_id, new_id, type)
VALUES ('old-uuid', 'new-uuid-1', 'split'),
       ('old-uuid', 'new-uuid-2', 'split');

-- Find new ID for old problem
SELECT new_id FROM problem_id_mappings 
WHERE old_id = ? AND type = 'rename';
```

### Q25: How do I get problems by difficulty and category?
**A:**

```sql
SELECT * FROM problems 
WHERE difficulty_level BETWEEN ? AND ?
  AND category = ?
ORDER BY created_at DESC
LIMIT ?;
```

### Q26: How do I update problem content while preserving history?
**A:** Update the problem and use `updated_at`:

```sql
UPDATE problems 
SET content = ?,
    metadata = json_set(metadata, '$.revision', 
      coalesce(json_extract(metadata, '$.revision'), 0) + 1),
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?;
```

---

## Progress Tracking

### Q27: How do I record a problem attempt?
**A:**

```sql
-- Get current attempt number
SELECT MAX(attempt_number) as last_attempt 
FROM user_problem_attempts 
WHERE user_id = ? AND problem_id = ?;

-- Insert new attempt
INSERT INTO user_problem_attempts 
  (user_id, problem_id, attempt_number, answer, is_correct, time_spent_seconds)
VALUES (?, ?, ?, ?, ?, ?);
```

### Q28: How do I calculate user statistics?
**A:**

```sql
-- Overall problem statistics
SELECT 
  COUNT(DISTINCT problem_id) as problems_attempted,
  COUNT(DISTINCT CASE WHEN is_correct = 1 THEN problem_id END) as problems_solved,
  AVG(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) * 100 as success_rate
FROM user_problem_attempts
WHERE user_id = ?;
```

### Q29: How do I track exam results?
**A:**

```javascript
db.transaction(() => {
  // 1. Create exam result
  const resultId = db.prepare(`
    INSERT INTO exam_results 
      (user_id, exam_id, exam_type, score, total_questions, correct_answers, time_spent_minutes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(userId, examId, examType, score, totalQuestions, correctAnswers, timeSpent).lastInsertRowid;
  
  // 2. Record individual answers
  const addAnswer = db.prepare(`
    INSERT INTO exam_result_answers
      (exam_result_id, problem_id, user_answer, is_correct, score, time_spent_seconds)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  
  answers.forEach(answer => {
    addAnswer.run(resultId, answer.problemId, answer.userAnswer, 
                  answer.isCorrect, answer.score, answer.timeSpent);
  });
})();
```

### Q30: How do I get a user's exam history?
**A:**

```sql
SELECT 
  er.*,
  e.title,
  c.abbreviation as competition
FROM exam_results er
JOIN exams e ON er.exam_id = e.id
LEFT JOIN competitions c ON e.competition_id = c.id
WHERE er.user_id = ?
ORDER BY er.completed_at DESC;
```

### Q31: How do I update daily statistics?
**A:**

```sql
INSERT INTO user_daily_stats 
  (user_id, date, problems_attempted, problems_solved, study_time_minutes)
VALUES (?, DATE('now'), ?, ?, ?)
ON CONFLICT(user_id, date) DO UPDATE SET
  problems_attempted = problems_attempted + excluded.problems_attempted,
  problems_solved = problems_solved + excluded.problems_solved,
  study_time_minutes = study_time_minutes + excluded.study_time_minutes,
  updated_at = CURRENT_TIMESTAMP;
```

### Q32: How do I track knowledge point progress?
**A:**

```sql
-- Update progress
INSERT INTO user_knowledge_progress
  (user_id, knowledge_point_id, status, progress_percentage, time_spent_minutes)
VALUES (?, ?, 'in_progress', ?, ?)
ON CONFLICT(user_id, knowledge_point_id) DO UPDATE SET
  status = excluded.status,
  progress_percentage = excluded.progress_percentage,
  time_spent_minutes = time_spent_minutes + excluded.time_spent_minutes,
  last_accessed = CURRENT_TIMESTAMP,
  updated_at = CURRENT_TIMESTAMP;
```

---

## Knowledge Management

### Q33: How are knowledge points organized?
**A:** Hierarchical structure:
- Categories (top level)
- Subcategories 
- Knowledge points
- Multi-language content in separate table

### Q34: How do I add a new knowledge point?
**A:**

```sql
-- 1. Create knowledge point
INSERT INTO knowledge_points (category_key, subcategory_key)
VALUES ('algebra', 'linear_equations');

-- 2. Add translations
INSERT INTO knowledge_points_i18n 
  (knowledge_point_id, lang_code, title, description, examples)
VALUES 
  (?, 'en', 'Linear Equations', 'Equations of degree 1', '["2x + 3 = 7"]'),
  (?, 'zh', '一次方程', '一次方程的解法', '["2x + 3 = 7"]');
```

### Q35: How do I get knowledge points by category?
**A:**

```sql
SELECT 
  kp.id,
  kpi.title,
  kpi.description,
  kp.category_key,
  kp.subcategory_key
FROM knowledge_points kp
JOIN knowledge_points_i18n kpi ON kp.id = kpi.knowledge_point_id
WHERE kp.category_key = ? AND kpi.lang_code = ?;
```

### Q36: How are formulas managed?
**A:** Formulas are stored in `category_formulas` with LaTeX content:

```sql
INSERT INTO category_formulas 
  (category_key, formula_name, formula_content, difficulty_level, display_order)
VALUES 
  ('algebra', 'Quadratic Formula', 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', 3, 1);
```

### Q37: How do I track formula learning progress?
**A:**

```sql
-- Mark formula as learned
INSERT INTO user_formula_progress (user_id, formula_id, is_learned, confidence_level)
VALUES (?, ?, 1, 80)
ON CONFLICT(user_id, formula_id) DO UPDATE SET
  is_learned = 1,
  times_reviewed = times_reviewed + 1,
  confidence_level = excluded.confidence_level,
  last_reviewed = CURRENT_TIMESTAMP;
```

---

## Performance and Optimization

### Q38: Which columns should have indexes?
**A:** Already indexed:
- Foreign keys (user_id, problem_id, etc.)
- Timestamp columns used in ORDER BY
- Status/type columns used in WHERE
- JSON columns used for searching

### Q39: How do I optimize queries for large datasets?
**A:**

```sql
-- Use covering indexes
CREATE INDEX idx_user_attempts_covering 
ON user_problem_attempts(user_id, problem_id, is_correct, attempted_at);

-- Use EXPLAIN QUERY PLAN
EXPLAIN QUERY PLAN
SELECT * FROM user_problem_attempts WHERE user_id = ? AND is_correct = 1;
```

### Q40: How should I handle database transactions?
**A:**

```javascript
// Use transactions for multi-table operations
db.transaction(() => {
  // All queries here run in a single transaction
  // Automatically rolled back on error
})();

// Or manually
db.prepare('BEGIN').run();
try {
  // Operations...
  db.prepare('COMMIT').run();
} catch (error) {
  db.prepare('ROLLBACK').run();
  throw error;
}
```

### Q41: What's the best way to handle pagination?
**A:**

```sql
-- Offset-based (simple but slow for large offsets)
SELECT * FROM problems 
ORDER BY created_at DESC 
LIMIT ? OFFSET ?;

-- Cursor-based (better for large datasets)
SELECT * FROM problems 
WHERE created_at < ? 
ORDER BY created_at DESC 
LIMIT ?;
```

### Q42: How do I monitor query performance?
**A:** Use the validation_performance table:

```javascript
const start = Date.now();
const result = db.prepare('SELECT ...').all();
const duration = Date.now() - start;

db.prepare(`
  INSERT INTO validation_performance 
    (schema_type, operation, duration_ms, data_size, is_successful)
  VALUES (?, ?, ?, ?, ?)
`).run('problems', 'select', duration, result.length, 1);
```

---

## Data Access Patterns

### Q43: Should I use the repository pattern or direct queries?
**A:** Use repositories for:
- Complex business logic
- Reusable query patterns
- Data transformation
- Caching logic

Direct queries for:
- Simple CRUD operations
- One-off reports
- Performance-critical paths

### Q44: How do I implement a repository pattern?
**A:**

```javascript
class ProblemRepository {
  constructor(db) {
    this.db = db;
    this.statements = {
      findById: db.prepare('SELECT * FROM problems WHERE id = ?'),
      findByCategory: db.prepare('SELECT * FROM problems WHERE category = ?'),
      create: db.prepare(`
        INSERT INTO problems (id, content, metadata, knowledge_tags, difficulty_level, category)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
    };
  }
  
  findById(id) {
    const row = this.statements.findById.get(id);
    return row ? this.transform(row) : null;
  }
  
  transform(row) {
    return {
      ...row,
      content: JSON.parse(row.content),
      metadata: JSON.parse(row.metadata),
      knowledgeTags: JSON.parse(row.knowledge_tags)
    };
  }
}
```

### Q45: How do I handle concurrent access?
**A:** SQLite handles concurrency with:
- WAL mode for better concurrent reads
- Automatic retry on SQLITE_BUSY

```javascript
// Enable WAL mode
db.pragma('journal_mode = WAL');

// Set busy timeout
db.pragma('busy_timeout = 5000');
```

### Q46: How do I implement soft deletes?
**A:** Add is_deleted or deleted_at columns:

```sql
-- Soft delete
UPDATE problems SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?;

-- Query only active records
CREATE VIEW active_problems AS
SELECT * FROM problems WHERE deleted_at IS NULL;
```

### Q47: How do I handle data migrations?
**A:**

```javascript
// Example: Migrate from old schema to new
db.transaction(() => {
  // 1. Create new structure
  db.exec('CREATE TABLE problems_new (...)');
  
  // 2. Migrate data
  db.prepare(`
    INSERT INTO problems_new (id, content, ...)
    SELECT id, json_object('question', question, 'answer', answer), ...
    FROM problems_old
  `).run();
  
  // 3. Swap tables
  db.exec('DROP TABLE problems_old');
  db.exec('ALTER TABLE problems_new RENAME TO problems');
})();
```

### Q48: How do I implement caching?
**A:**

```javascript
class CachedRepository {
  constructor(db) {
    this.db = db;
    this.cache = new Map();
  }
  
  findById(id) {
    if (this.cache.has(id)) {
      return this.cache.get(id);
    }
    
    const result = this.db.prepare('SELECT * FROM problems WHERE id = ?').get(id);
    if (result) {
      this.cache.set(id, result);
    }
    return result;
  }
  
  invalidate(id) {
    this.cache.delete(id);
  }
}
```

### Q49: How do I handle bulk operations efficiently?
**A:**

```javascript
// Bulk insert
const insert = db.prepare(`
  INSERT INTO user_problem_attempts (user_id, problem_id, answer, is_correct)
  VALUES (?, ?, ?, ?)
`);

const insertMany = db.transaction((attempts) => {
  for (const attempt of attempts) {
    insert.run(attempt.userId, attempt.problemId, attempt.answer, attempt.isCorrect);
  }
});

// Execute
insertMany(attempts); // Much faster than individual inserts
```

### Q50: How do I implement search functionality?
**A:**

```sql
-- Full-text search on JSON content
SELECT * FROM problems 
WHERE json_extract(content, '$.question') LIKE '%' || ? || '%'
   OR json_extract(metadata, '$.source') LIKE '%' || ? || '%';

-- Create FTS virtual table for better performance
CREATE VIRTUAL TABLE problems_fts USING fts5(
  id, question, source, content=problems
);

-- Search using FTS
SELECT * FROM problems_fts WHERE problems_fts MATCH ?;
```

### Q51: How do I handle database backups?
**A:**

```javascript
// Online backup
const backup = require('better-sqlite3-backup');
backup(db, './backup.db', {
  progress: ({ totalPages, remainingPages }) => {
    console.log(`Progress: ${totalPages - remainingPages}/${totalPages}`);
  }
});

// Or use SQLite's backup API
db.exec('VACUUM INTO ?', './backup.db');
```

### Q52: How do I ensure data consistency?
**A:**

```sql
-- Use foreign key constraints
PRAGMA foreign_keys = ON;

-- Use CHECK constraints
ALTER TABLE problems ADD CONSTRAINT 
  CHECK (difficulty_level BETWEEN 1 AND 5);

-- Use triggers for complex rules
CREATE TRIGGER update_category_progress
AFTER INSERT ON user_problem_attempts
WHEN NEW.is_correct = 1
BEGIN
  -- Update aggregated progress
END;
```

## Best Practices Summary

1. **Always use prepared statements** to prevent SQL injection
2. **Use transactions** for multi-table operations
3. **Enable foreign keys** with `PRAGMA foreign_keys = ON`
4. **Use appropriate indexes** but don't over-index
5. **Store complex data as JSON** for flexibility
6. **Use views** for complex queries that are frequently used
7. **Implement proper error handling** and retry logic
8. **Use connection pooling** in production
9. **Regular VACUUM** to maintain performance
10. **Monitor slow queries** using validation_performance table