-- Initialize user category progress from existing user_knowledge_progress data
-- This will calculate and populate the user_category_progress table

-- Clear existing data (optional, remove if you want to keep existing data)
-- DELETE FROM user_category_progress;

-- Insert calculated progress for all users and categories
INSERT OR REPLACE INTO user_category_progress (
  user_id,
  category_key,
  mastery_percentage,
  knowledge_points_learned,
  problems_solved,
  problems_correct,
  last_activity_date
)
SELECT 
  u.user_id,
  kp.category_key,
  -- Calculate mastery percentage
  ROUND(
    COALESCE(
      (COUNT(DISTINCT CASE WHEN ukp.status = 'completed' THEN ukp.knowledge_point_id END) * 100.0 / 
       NULLIF(COUNT(DISTINCT kp.id), 0)), 
      0
    ), 2
  ) as mastery_percentage,
  -- Count learned knowledge points
  COUNT(DISTINCT CASE WHEN ukp.status IN ('learning', 'completed') THEN ukp.knowledge_point_id END) as knowledge_points_learned,
  -- Count problems solved
  COUNT(DISTINCT upa.problem_id) as problems_solved,
  -- Count correct problems
  COUNT(DISTINCT CASE WHEN upa.is_correct = 1 THEN upa.problem_id END) as problems_correct,
  -- Get last activity date
  MAX(COALESCE(ukp.last_accessed, upa.attempted_at)) as last_activity_date
FROM (
  -- Get all unique users who have any progress
  SELECT DISTINCT user_id FROM user_knowledge_progress
  UNION
  SELECT DISTINCT user_id FROM user_problem_attempts
) u
CROSS JOIN (
  -- Get all unique categories
  SELECT DISTINCT category_key FROM knowledge_points
) c
LEFT JOIN knowledge_points kp ON kp.category_key = c.category_key
LEFT JOIN user_knowledge_progress ukp ON ukp.knowledge_point_id = kp.id AND ukp.user_id = u.user_id
LEFT JOIN problems p ON p.knowledge_tags LIKE '%' || c.category_key || '%'
LEFT JOIN user_problem_attempts upa ON upa.problem_id = p.id AND upa.user_id = u.user_id
GROUP BY u.user_id, c.category_key
HAVING knowledge_points_learned > 0 OR problems_solved > 0;