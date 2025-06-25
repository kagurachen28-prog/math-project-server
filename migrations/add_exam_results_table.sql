-- Create exam_results table for tracking user exam attempts and results
CREATE TABLE IF NOT EXISTS exam_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    exam_type VARCHAR(20) NOT NULL, -- 'official', 'mock', or 'ai_generated'
    status VARCHAR(20) NOT NULL DEFAULT 'not_started', -- 'not_started', 'in_progress', 'completed', 'abandoned'
    score DECIMAL(5,2) DEFAULT NULL, -- User's score (can be null for in-progress exams)
    max_score DECIMAL(5,2) DEFAULT NULL, -- Maximum possible score
    percentage DECIMAL(5,2) DEFAULT NULL, -- Percentage score (calculated)
    time_spent_seconds INTEGER DEFAULT NULL, -- Time spent in seconds
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP DEFAULT NULL,
    answers_json TEXT DEFAULT NULL, -- JSON string of user's answers
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    CHECK (exam_type IN ('official', 'mock', 'ai_generated')),
    CHECK (status IN ('not_started', 'in_progress', 'completed', 'abandoned')),
    CHECK (score >= 0 OR score IS NULL),
    CHECK (percentage >= 0 AND percentage <= 100 OR percentage IS NULL),
    UNIQUE(user_id, exam_id, exam_type) -- One result per user per exam
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_exam_results_user_id ON exam_results(user_id);
CREATE INDEX IF NOT EXISTS idx_exam_results_exam_id ON exam_results(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_results_exam_type ON exam_results(exam_type);
CREATE INDEX IF NOT EXISTS idx_exam_results_status ON exam_results(status);
CREATE INDEX IF NOT EXISTS idx_exam_results_completed_at ON exam_results(completed_at);

-- Insert some sample exam results for testing
INSERT OR IGNORE INTO exam_results (user_id, exam_id, exam_type, status, score, max_score, percentage, time_spent_seconds, completed_at)
VALUES 
(1, 1, 'mock', 'completed', 85.5, 125.0, 68.4, 3600, datetime('now', '-1 day')),
(1, 2, 'mock', 'completed', 92.0, 150.0, 61.3, 4200, datetime('now', '-2 days')),
(1, 3, 'mock', 'in_progress', NULL, 150.0, NULL, NULL, NULL),
(2, 1, 'mock', 'completed', 78.0, 125.0, 62.4, 3900, datetime('now', '-3 days')),
(2, 2, 'mock', 'completed', 88.5, 150.0, 59.0, 4100, datetime('now', '-1 day'));