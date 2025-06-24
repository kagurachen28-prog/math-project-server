-- Add missing columns to exam_mock table
ALTER TABLE exam_mock ADD COLUMN paper_type VARCHAR(50) DEFAULT 'standard';
ALTER TABLE exam_mock ADD COLUMN total_score INTEGER DEFAULT 125;
ALTER TABLE exam_mock ADD COLUMN pass_score INTEGER DEFAULT 75;

-- Update existing records with appropriate values based on competition
UPDATE exam_mock 
SET paper_type = 'standard',
    total_score = CASE 
        WHEN competition_id = 1 THEN 125  -- AMC 8: 25 questions * 5 points
        WHEN competition_id = 2 THEN 150  -- AMC 10: 30 questions * 5 points
        WHEN competition_id = 3 THEN 150  -- AMC 12: 30 questions * 5 points
        ELSE 125
    END,
    pass_score = CASE 
        WHEN competition_id = 1 THEN 75   -- AMC 8: 60% of 125
        WHEN competition_id = 2 THEN 90   -- AMC 10: 60% of 150
        WHEN competition_id = 3 THEN 90   -- AMC 12: 60% of 150
        ELSE 75
    END
WHERE paper_type IS NULL;

-- Create exam_ai_generated table if it doesn't exist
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

-- Create exam_official table if it doesn't exist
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