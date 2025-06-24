-- Consolidated Database Schema
-- This file contains all the schema changes from individual migrations
-- Use this for fresh database setups

-- Add admin column to users table
ALTER TABLE users ADD COLUMN is_admin BOOLEAN DEFAULT 0;

-- User progress tracking tables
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

CREATE TABLE IF NOT EXISTS user_knowledge_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  knowledge_point TEXT NOT NULL,
  total_problems INTEGER DEFAULT 0,
  solved_problems INTEGER DEFAULT 0,
  mastery_level REAL DEFAULT 0.0,
  last_practiced TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, category, knowledge_point)
);

CREATE TABLE IF NOT EXISTS user_category_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  total_problems INTEGER DEFAULT 0,
  solved_problems INTEGER DEFAULT 0,
  mastery_percentage REAL DEFAULT 0.0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, category)
);

-- Competition rules and AI exams
CREATE TABLE IF NOT EXISTS competition_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  competition_name TEXT UNIQUE NOT NULL,
  abbreviation TEXT UNIQUE NOT NULL,
  description TEXT,
  time_limit_minutes INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  difficulty_distribution TEXT,
  topics TEXT,
  scoring_rules TEXT,
  special_rules TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_generated_exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  competition_rule TEXT NOT NULL,
  target_difficulty TEXT NOT NULL,
  questions TEXT NOT NULL,
  answers TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_public BOOLEAN DEFAULT 0,
  FOREIGN KEY (created_by) REFERENCES users(id),
  FOREIGN KEY (competition_rule) REFERENCES competition_rules(abbreviation)
);

-- Welcome page statistics
CREATE TABLE IF NOT EXISTS user_learning_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  stat_type TEXT NOT NULL,
  stat_value REAL NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, stat_type)
);

CREATE TABLE IF NOT EXISTS user_daily_activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  activity_date DATE NOT NULL,
  problems_solved INTEGER DEFAULT 0,
  formulas_learned INTEGER DEFAULT 0,
  study_time_minutes INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, activity_date)
);

-- Formula learning progress
CREATE TABLE IF NOT EXISTS user_formula_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  formula_id TEXT NOT NULL,
  mastery_level INTEGER DEFAULT 0,
  times_viewed INTEGER DEFAULT 0,
  last_viewed TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE(user_id, category, formula_id)
);

CREATE TABLE IF NOT EXISTS formula_learning_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  formula_id TEXT NOT NULL,
  viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Mock exams
CREATE TABLE IF NOT EXISTS exam_mock (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  competition TEXT NOT NULL,
  year INTEGER,
  questions TEXT NOT NULL,
  answers TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_public BOOLEAN DEFAULT 1,
  time_limit_minutes INTEGER DEFAULT 75,
  paper_type VARCHAR(50) DEFAULT 'standard',
  total_score INTEGER DEFAULT 125,
  pass_score INTEGER DEFAULT 75,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

-- AI Generated exams
CREATE TABLE IF NOT EXISTS exam_ai_generated (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  competition_id INTEGER NOT NULL,
  competition_rule_id INTEGER,
  year INTEGER NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  paper_type VARCHAR(50) DEFAULT 'ai_generated',
  duration_minutes INTEGER NOT NULL DEFAULT 75,
  total_score INTEGER DEFAULT 125,
  pass_score INTEGER DEFAULT 75,
  user_id VARCHAR(255) NOT NULL,
  is_public BOOLEAN DEFAULT 0,
  target_difficulty INTEGER DEFAULT 3,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (competition_id) REFERENCES competitions(id),
  FOREIGN KEY (competition_rule_id) REFERENCES competition_rules(id),
  CHECK (year >= 2000 AND year <= 2100),
  CHECK (duration_minutes > 0),
  CHECK (target_difficulty >= 1 AND target_difficulty <= 5)
);

-- Official exams
CREATE TABLE IF NOT EXISTS exam_official (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  competition_id INTEGER NOT NULL,
  year INTEGER NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  paper_type VARCHAR(50) DEFAULT 'official',
  duration_minutes INTEGER NOT NULL DEFAULT 75,
  total_score INTEGER DEFAULT 125,
  pass_score INTEGER DEFAULT 75,
  is_public BOOLEAN DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (competition_id) REFERENCES competitions(id),
  CHECK (year >= 2000 AND year <= 2100),
  CHECK (duration_minutes > 0)
);

-- Multilingual exam details
CREATE TABLE IF NOT EXISTS exam_details (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL,
  exam_type TEXT NOT NULL,
  language TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(exam_id, exam_type, language)
);

-- Triggers for automatic progress updates
CREATE TRIGGER IF NOT EXISTS update_category_progress_on_attempt
AFTER INSERT ON user_problem_attempts
WHEN NEW.is_correct = 1
BEGIN
  INSERT OR REPLACE INTO user_category_progress (user_id, category, total_problems, solved_problems, mastery_percentage, updated_at)
  SELECT 
    NEW.user_id,
    p.category,
    (SELECT COUNT(DISTINCT id) FROM problems WHERE category = p.category),
    (SELECT COUNT(DISTINCT problem_id) FROM user_problem_attempts upa 
     JOIN problems p2 ON upa.problem_id = p2.id 
     WHERE upa.user_id = NEW.user_id AND p2.category = p.category AND upa.is_correct = 1),
    ROUND((SELECT COUNT(DISTINCT problem_id) FROM user_problem_attempts upa 
           JOIN problems p2 ON upa.problem_id = p2.id 
           WHERE upa.user_id = NEW.user_id AND p2.category = p.category AND upa.is_correct = 1) * 100.0 / 
          (SELECT COUNT(DISTINCT id) FROM problems WHERE category = p.category), 2),
    CURRENT_TIMESTAMP
  FROM problems p 
  WHERE p.id = NEW.problem_id;
END;