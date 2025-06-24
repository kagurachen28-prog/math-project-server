-- Create exam_details table for multilingual support
CREATE TABLE IF NOT EXISTS exam_details (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER NOT NULL,
    exam_type VARCHAR(20) NOT NULL, -- 'official', 'mock', or 'ai_generated'
    language VARCHAR(10) NOT NULL, -- 'en' or 'zh'
    title VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(exam_id, exam_type, language),
    CHECK (exam_type IN ('official', 'mock', 'ai_generated')),
    CHECK (language IN ('en', 'zh'))
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_exam_details_exam_id ON exam_details(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_details_exam_type ON exam_details(exam_type);
CREATE INDEX IF NOT EXISTS idx_exam_details_language ON exam_details(language);

-- Migrate existing data from exam_mock table
INSERT INTO exam_details (exam_id, exam_type, language, title, description)
SELECT id, 'mock', 'en', title, description
FROM exam_mock
WHERE NOT EXISTS (
    SELECT 1 FROM exam_details 
    WHERE exam_details.exam_id = exam_mock.id 
    AND exam_details.exam_type = 'mock' 
    AND exam_details.language = 'en'
);

-- Add Chinese translations for existing mock exams
INSERT INTO exam_details (exam_id, exam_type, language, title, description)
SELECT id, 'mock', 'zh', 
    CASE 
        WHEN title LIKE '%AMC 8%' THEN REPLACE(title, 'Mock Test', '模拟考卷')
        WHEN title LIKE '%AMC 10%' THEN REPLACE(title, 'Mock Test', '模拟考卷')
        WHEN title LIKE '%AMC 12%' THEN REPLACE(title, 'Mock Test', '模拟考卷')
        ELSE title
    END,
    CASE 
        WHEN description LIKE '%Practice mock test%' THEN REPLACE(description, 'Practice mock test for', '练习模拟考试 -')
        ELSE description
    END
FROM exam_mock
WHERE NOT EXISTS (
    SELECT 1 FROM exam_details 
    WHERE exam_details.exam_id = exam_mock.id 
    AND exam_details.exam_type = 'mock' 
    AND exam_details.language = 'zh'
);

-- Migrate existing data from exam_ai_generated table if it exists
INSERT INTO exam_details (exam_id, exam_type, language, title, description)
SELECT id, 'ai_generated', 'en', title, description
FROM exam_ai_generated
WHERE EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='exam_ai_generated')
AND NOT EXISTS (
    SELECT 1 FROM exam_details 
    WHERE exam_details.exam_id = exam_ai_generated.id 
    AND exam_details.exam_type = 'ai_generated' 
    AND exam_details.language = 'en'
);

-- Add Chinese translations for AI generated exams
INSERT INTO exam_details (exam_id, exam_type, language, title, description)
SELECT id, 'ai_generated', 'zh', title, description
FROM exam_ai_generated
WHERE EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='exam_ai_generated')
AND NOT EXISTS (
    SELECT 1 FROM exam_details 
    WHERE exam_details.exam_id = exam_ai_generated.id 
    AND exam_details.exam_type = 'ai_generated' 
    AND exam_details.language = 'zh'
);

-- Migrate existing data from exam_official table if it exists
INSERT INTO exam_details (exam_id, exam_type, language, title, description)
SELECT id, 'official', 'en', title, description
FROM exam_official
WHERE EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='exam_official')
AND NOT EXISTS (
    SELECT 1 FROM exam_details 
    WHERE exam_details.exam_id = exam_official.id 
    AND exam_details.exam_type = 'official' 
    AND exam_details.language = 'en'
);