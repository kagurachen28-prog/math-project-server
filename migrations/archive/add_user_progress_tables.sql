-- Migration: Add user progress tracking tables
-- Date: 2025-06-24

-- Track user practice problem attempts
CREATE TABLE IF NOT EXISTS user_problem_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  problem_id TEXT NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  answer TEXT,
  is_correct BOOLEAN NOT NULL DEFAULT 0,
  time_spent_seconds INTEGER,
  attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (problem_id) REFERENCES problems(id),
  UNIQUE(user_id, problem_id, attempt_number)
);

-- Track user knowledge point learning progress
CREATE TABLE IF NOT EXISTS user_knowledge_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  knowledge_point_id INTEGER NOT NULL,
  status TEXT CHECK(status IN ('not_started', 'learning', 'completed')) DEFAULT 'not_started',
  progress_percentage INTEGER DEFAULT 0 CHECK(progress_percentage >= 0 AND progress_percentage <= 100),
  last_accessed TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  time_spent_minutes INTEGER DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (knowledge_point_id) REFERENCES knowledge_points(id),
  UNIQUE(user_id, knowledge_point_id)
);

-- Track user exam attempts (for the summary page)
CREATE TABLE IF NOT EXISTS user_exam_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  exam_id TEXT NOT NULL,
  exam_type TEXT CHECK(exam_type IN ('official', 'mock', 'ai')) NOT NULL,
  score INTEGER,
  total_score INTEGER,
  percentage REAL,
  time_spent_minutes INTEGER,
  completed BOOLEAN DEFAULT 0,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  answers JSON,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Create indexes for better performance
CREATE INDEX idx_problem_attempts_user ON user_problem_attempts(user_id);
CREATE INDEX idx_problem_attempts_problem ON user_problem_attempts(problem_id);
CREATE INDEX idx_problem_attempts_date ON user_problem_attempts(attempted_at);

CREATE INDEX idx_knowledge_progress_user ON user_knowledge_progress(user_id);
CREATE INDEX idx_knowledge_progress_status ON user_knowledge_progress(status);
CREATE INDEX idx_knowledge_progress_date ON user_knowledge_progress(last_accessed);

CREATE INDEX idx_exam_attempts_user ON user_exam_attempts(user_id);
CREATE INDEX idx_exam_attempts_exam ON user_exam_attempts(exam_id, exam_type);
CREATE INDEX idx_exam_attempts_date ON user_exam_attempts(started_at);

-- Create a view for user summary statistics
CREATE VIEW IF NOT EXISTS user_summary_stats AS
SELECT 
  u.id as user_id,
  u.name,
  u.email,
  -- Practice problems stats
  (SELECT COUNT(DISTINCT problem_id) FROM user_problem_attempts WHERE user_id = u.id) as total_problems_attempted,
  (SELECT COUNT(DISTINCT problem_id) FROM user_problem_attempts WHERE user_id = u.id AND is_correct = 1) as problems_solved_correctly,
  (SELECT COUNT(*) FROM user_problem_attempts WHERE user_id = u.id) as total_problem_attempts,
  -- Knowledge points stats
  (SELECT COUNT(*) FROM user_knowledge_progress WHERE user_id = u.id AND status != 'not_started') as knowledge_points_started,
  (SELECT COUNT(*) FROM user_knowledge_progress WHERE user_id = u.id AND status = 'completed') as knowledge_points_completed,
  (SELECT SUM(time_spent_minutes) FROM user_knowledge_progress WHERE user_id = u.id) as total_knowledge_time_minutes,
  -- Exam stats
  (SELECT COUNT(*) FROM user_exam_attempts WHERE user_id = u.id) as total_exams_attempted,
  (SELECT COUNT(*) FROM user_exam_attempts WHERE user_id = u.id AND completed = 1) as exams_completed,
  (SELECT AVG(percentage) FROM user_exam_attempts WHERE user_id = u.id AND completed = 1) as average_exam_score
FROM users u;