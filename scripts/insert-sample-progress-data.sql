-- Sample data for testing user progress features
-- Run this script after creating the progress tables

-- Insert some sample problem attempts for user 1
INSERT INTO user_problem_attempts (user_id, problem_id, attempt_number, answer, is_correct, time_spent_seconds, attempted_at)
VALUES 
  (1, 'prob-001', 1, 'A', 0, 120, datetime('now', '-5 days')),
  (1, 'prob-001', 2, 'B', 1, 90, datetime('now', '-5 days')),
  (1, 'prob-002', 1, 'C', 1, 180, datetime('now', '-4 days')),
  (1, 'prob-003', 1, 'D', 0, 240, datetime('now', '-3 days')),
  (1, 'prob-004', 1, 'A', 1, 150, datetime('now', '-2 days')),
  (1, 'prob-005', 1, 'B', 1, 200, datetime('now', '-1 days')),
  (1, 'prob-006', 1, 'C', 0, 300, datetime('now'));

-- Insert some knowledge point progress for user 1
INSERT INTO user_knowledge_progress (user_id, knowledge_point_id, status, progress_percentage, time_spent_minutes, last_accessed)
VALUES 
  (1, 1, 'completed', 100, 120, datetime('now', '-7 days')),
  (1, 2, 'learning', 75, 90, datetime('now', '-3 days')),
  (1, 3, 'learning', 50, 60, datetime('now', '-2 days')),
  (1, 4, 'not_started', 0, 0, datetime('now', '-1 days')),
  (1, 5, 'completed', 100, 150, datetime('now'));

-- Insert some exam attempts for user 1
INSERT INTO user_exam_attempts (user_id, exam_id, exam_type, score, total_score, percentage, time_spent_minutes, completed, started_at, completed_at)
VALUES 
  (1, 'exam-001', 'official', 85, 100, 85.0, 60, 1, datetime('now', '-10 days'), datetime('now', '-10 days', '+60 minutes')),
  (1, 'exam-002', 'mock', 72, 100, 72.0, 45, 1, datetime('now', '-5 days'), datetime('now', '-5 days', '+45 minutes')),
  (1, 'exam-003', 'ai', 90, 100, 90.0, 50, 1, datetime('now', '-2 days'), datetime('now', '-2 days', '+50 minutes')),
  (1, 'exam-004', 'official', 30, 100, 30.0, 20, 0, datetime('now', '-1 days'), NULL);

-- Verify the data
SELECT 'Problem Attempts:' as section;
SELECT * FROM user_problem_attempts WHERE user_id = 1;

SELECT 'Knowledge Progress:' as section;
SELECT * FROM user_knowledge_progress WHERE user_id = 1;

SELECT 'Exam Attempts:' as section;
SELECT * FROM user_exam_attempts WHERE user_id = 1;

SELECT 'Summary Stats:' as section;
SELECT * FROM user_summary_stats WHERE user_id = 1;