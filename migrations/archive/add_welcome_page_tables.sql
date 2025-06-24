-- Migration: Add new tables for welcome page redesign
-- Date: 2025-06-24

-- 1. Create user_daily_stats table for tracking daily progress
CREATE TABLE IF NOT EXISTS user_daily_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date DATE NOT NULL,
    problems_solved INTEGER DEFAULT 0,
    problems_correct INTEGER DEFAULT 0,
    study_minutes INTEGER DEFAULT 0,
    knowledge_points_learned INTEGER DEFAULT 0,
    exams_taken INTEGER DEFAULT 0,
    category_progress JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, date),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Create index for faster queries
CREATE INDEX idx_user_daily_stats_user_date ON user_daily_stats(user_id, date);

-- 2. Create category_formulas table for mathematical formulas by category
CREATE TABLE IF NOT EXISTS category_formulas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_key VARCHAR(50) NOT NULL,
    formula_name VARCHAR(200) NOT NULL,
    formula_latex TEXT NOT NULL,
    formula_plain TEXT,
    description TEXT,
    examples JSON,
    difficulty_level INTEGER DEFAULT 1 CHECK (difficulty_level BETWEEN 1 AND 5),
    usage_frequency INTEGER DEFAULT 0,
    related_knowledge_points JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for category queries
CREATE INDEX idx_category_formulas_category ON category_formulas(category_key);
CREATE INDEX idx_category_formulas_difficulty ON category_formulas(difficulty_level);

-- 3. Add missing fields to problems table if they don't exist
-- Note: SQLite doesn't support ADD COLUMN IF NOT EXISTS, so we'll handle this in code

-- 4. Create category_stats view for easier querying
CREATE VIEW IF NOT EXISTS category_stats AS
SELECT 
    kp.category_key,
    COUNT(DISTINCT kp.id) as total_knowledge_points,
    COUNT(DISTINCT p.id) as total_problems,
    COUNT(DISTINCT cf.id) as total_formulas
FROM knowledge_points kp
LEFT JOIN problems p ON p.knowledge_tags LIKE '%' || kp.category_key || '%'
LEFT JOIN category_formulas cf ON cf.category_key = kp.category_key
GROUP BY kp.category_key;

-- 5. Create user_category_progress table for tracking progress by category
CREATE TABLE IF NOT EXISTS user_category_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    category_key VARCHAR(50) NOT NULL,
    mastery_percentage REAL DEFAULT 0 CHECK (mastery_percentage BETWEEN 0 AND 100),
    problems_solved INTEGER DEFAULT 0,
    problems_correct INTEGER DEFAULT 0,
    knowledge_points_learned INTEGER DEFAULT 0,
    last_activity_date TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, category_key),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Create index for user category progress
CREATE INDEX idx_user_category_progress_user ON user_category_progress(user_id);