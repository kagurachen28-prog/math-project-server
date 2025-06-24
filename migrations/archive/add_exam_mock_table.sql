-- Create exam_mock table if it doesn't exist
CREATE TABLE IF NOT EXISTS exam_mock (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    competition_id INTEGER NOT NULL,
    year INTEGER NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 75,
    user_id VARCHAR(255) NOT NULL,
    is_public BOOLEAN DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (competition_id) REFERENCES competitions(id),
    CHECK (year >= 2000 AND year <= 2100),
    CHECK (duration_minutes > 0)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_exam_mock_competition_id ON exam_mock(competition_id);
CREATE INDEX IF NOT EXISTS idx_exam_mock_year ON exam_mock(year);
CREATE INDEX IF NOT EXISTS idx_exam_mock_user_id ON exam_mock(user_id);
CREATE INDEX IF NOT EXISTS idx_exam_mock_is_public ON exam_mock(is_public);
CREATE INDEX IF NOT EXISTS idx_exam_mock_created_at ON exam_mock(created_at);

-- Insert some sample mock exams if the table is empty
INSERT INTO exam_mock (competition_id, year, title, description, duration_minutes, user_id, is_public)
SELECT 
    1, 
    2024, 
    'AMC 8 Mock Test #1', 
    'Practice mock test for AMC 8 competition', 
    40, 
    '1', 
    1
WHERE NOT EXISTS (SELECT 1 FROM exam_mock);

INSERT INTO exam_mock (competition_id, year, title, description, duration_minutes, user_id, is_public)
SELECT 
    2, 
    2024, 
    'AMC 10 Mock Test #1', 
    'Practice mock test for AMC 10 competition', 
    75, 
    '1', 
    1
WHERE NOT EXISTS (SELECT 1 FROM exam_mock WHERE title = 'AMC 10 Mock Test #1');

INSERT INTO exam_mock (competition_id, year, title, description, duration_minutes, user_id, is_public)
SELECT 
    3, 
    2024, 
    'AMC 12 Mock Test #1', 
    'Practice mock test for AMC 12 competition', 
    75, 
    '1', 
    1
WHERE NOT EXISTS (SELECT 1 FROM exam_mock WHERE title = 'AMC 12 Mock Test #1');