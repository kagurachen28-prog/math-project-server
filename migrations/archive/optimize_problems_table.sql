-- Migration: Optimize problems table
-- Date: 2025-06-24

-- Add difficulty_level column if it doesn't exist
-- Since SQLite doesn't support ADD COLUMN IF NOT EXISTS, we'll use ALTER TABLE
-- This might fail if column already exists, which is fine

-- Try to add difficulty_level column
ALTER TABLE problems ADD COLUMN difficulty_level INTEGER DEFAULT 3 CHECK (difficulty_level BETWEEN 1 AND 5);

-- Try to add category column for faster queries
ALTER TABLE problems ADD COLUMN category VARCHAR(50);

-- Create additional indexes for better performance
CREATE INDEX IF NOT EXISTS idx_problems_difficulty ON problems(difficulty_level);
CREATE INDEX IF NOT EXISTS idx_problems_category ON problems(category);

-- Update category column based on knowledge_tags
-- This will parse the JSON knowledge_tags and extract the primary category
UPDATE problems 
SET category = CASE
    WHEN knowledge_tags LIKE '%algebra%' THEN 'algebra'
    WHEN knowledge_tags LIKE '%geometry%' THEN 'geometry'
    WHEN knowledge_tags LIKE '%numbers%' THEN 'numbers'
    WHEN knowledge_tags LIKE '%counting_and_probability%' THEN 'counting_and_probability'
    WHEN knowledge_tags LIKE '%problem_solving%' THEN 'problem_solving'
    ELSE 'general'
END
WHERE category IS NULL;