-- Check if exam_details table already exists and has data
-- If not, ensure existing mock exam data is migrated

-- First, ensure we have the exam_details entries for existing mock exams
INSERT OR IGNORE INTO exam_details (exam_id, exam_type, language, title, description)
SELECT id, 'mock', 'en', title, description
FROM exam_mock;

-- Add Chinese translations for existing mock exams
INSERT OR IGNORE INTO exam_details (exam_id, exam_type, language, title, description)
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
FROM exam_mock;