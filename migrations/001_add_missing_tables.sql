-- Migration: Add missing tables required by the application
-- This migration adds only the essential missing tables that the code expects

-- 1. Create exam_result_answers table (referenced in ExamResultRepository.js)
CREATE TABLE IF NOT EXISTS exam_result_answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_result_id INTEGER NOT NULL,
  problem_id TEXT NOT NULL,
  user_answer TEXT,
  is_correct BOOLEAN DEFAULT 0,
  score REAL DEFAULT 0,
  time_spent_seconds INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_result_id) REFERENCES exam_results(id),
  FOREIGN KEY (problem_id) REFERENCES problems(id)
);

CREATE INDEX IF NOT EXISTS idx_exam_result_answers_result ON exam_result_answers(exam_result_id);
CREATE INDEX IF NOT EXISTS idx_exam_result_answers_problem ON exam_result_answers(problem_id);

-- 2. Create user_roles table (referenced in UserRepository.js)
CREATE TABLE IF NOT EXISTS user_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  role_name TEXT NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, role_name)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);

-- 3. Create problem_id_mappings table (referenced in ProblemRepository.js)
CREATE TABLE IF NOT EXISTS problem_id_mappings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  old_id TEXT NOT NULL,
  new_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'merge', 'split', 'rename', etc.
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(old_id, type)
);

CREATE INDEX IF NOT EXISTS idx_problem_mappings_old ON problem_id_mappings(old_id);
CREATE INDEX IF NOT EXISTS idx_problem_mappings_new ON problem_id_mappings(new_id);

-- 4. Create exams view to unify different exam types (referenced in multiple places)
-- This is a minimal implementation that provides a unified interface
CREATE VIEW IF NOT EXISTS exams AS
SELECT 
  id,
  competition_id,
  year,
  'official' as exam_type,
  NULL as title,
  paper_type as description,
  duration_minutes,
  is_archived,
  NULL as created_by,
  NULL as created_at,
  1 as is_public
FROM exam_official

UNION ALL

SELECT 
  id,
  NULL as competition_id,
  NULL as year,
  'mock' as exam_type,
  title,
  description,
  duration_minutes,
  FALSE as is_archived,
  creator_id as created_by,
  created_at,
  is_public
FROM exam_mock

UNION ALL

SELECT 
  id,
  competition_id,
  year,
  'ai_generated' as exam_type,
  title,
  NULL as description,
  duration_minutes,
  FALSE as is_archived,
  creator_id as created_by,
  generated_at as created_at,
  is_public
FROM exam_ai_generated;