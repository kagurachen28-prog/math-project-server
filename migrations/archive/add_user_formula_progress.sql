-- Migration: Add user_formula_progress table
-- Date: 2025-06-24

-- Create table to track user's formula learning progress
CREATE TABLE IF NOT EXISTS user_formula_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    formula_id INTEGER NOT NULL,
    is_learned BOOLEAN DEFAULT 0,
    learned_at TIMESTAMP,
    review_count INTEGER DEFAULT 0,
    last_reviewed_at TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, formula_id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (formula_id) REFERENCES category_formulas(id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_user_formula_progress_user ON user_formula_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_user_formula_progress_formula ON user_formula_progress(formula_id);
CREATE INDEX IF NOT EXISTS idx_user_formula_progress_learned ON user_formula_progress(is_learned);

-- Add a learned_count column to category_formulas to track popularity
ALTER TABLE category_formulas ADD COLUMN learned_count INTEGER DEFAULT 0;

-- Create a view for user formula statistics by category
CREATE VIEW IF NOT EXISTS user_formula_stats AS
SELECT 
    ufp.user_id,
    cf.category_key,
    COUNT(DISTINCT cf.id) as total_formulas,
    COUNT(DISTINCT CASE WHEN ufp.is_learned = 1 THEN ufp.formula_id END) as learned_formulas,
    ROUND(
        COUNT(DISTINCT CASE WHEN ufp.is_learned = 1 THEN ufp.formula_id END) * 100.0 / 
        NULLIF(COUNT(DISTINCT cf.id), 0), 2
    ) as mastery_percentage
FROM category_formulas cf
CROSS JOIN (SELECT DISTINCT user_id FROM users) u
LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = u.user_id
GROUP BY ufp.user_id, cf.category_key;