-- Migration: Add trigger to update user_category_progress
-- Date: 2025-06-24

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_category_progress_on_knowledge_update;

-- Create trigger to update user_category_progress when user_knowledge_progress is updated
CREATE TRIGGER update_category_progress_on_knowledge_update
AFTER INSERT OR UPDATE ON user_knowledge_progress
BEGIN
  -- Insert or update the category progress
  INSERT INTO user_category_progress (
    user_id,
    category_key,
    mastery_percentage,
    knowledge_points_learned,
    last_activity_date
  )
  SELECT 
    NEW.user_id,
    kp.category_key,
    -- Calculate mastery percentage for this category
    (COUNT(CASE WHEN ukp.status = 'completed' THEN 1 END) * 100.0 / COUNT(DISTINCT kp2.id)) as mastery_percentage,
    COUNT(CASE WHEN ukp.status IN ('learning', 'completed') THEN 1 END) as knowledge_points_learned,
    CURRENT_TIMESTAMP
  FROM knowledge_points kp
  INNER JOIN knowledge_points kp2 ON kp2.category_key = kp.category_key
  LEFT JOIN user_knowledge_progress ukp ON ukp.knowledge_point_id = kp2.id AND ukp.user_id = NEW.user_id
  WHERE kp.id = NEW.knowledge_point_id
  GROUP BY kp.category_key
  ON CONFLICT(user_id, category_key) DO UPDATE SET
    mastery_percentage = excluded.mastery_percentage,
    knowledge_points_learned = excluded.knowledge_points_learned,
    last_activity_date = excluded.last_activity_date,
    updated_at = CURRENT_TIMESTAMP;
END;

-- Also create a function to recalculate all category progress for a user
-- This can be called manually if needed
CREATE VIEW IF NOT EXISTS user_category_stats AS
SELECT 
  ukp.user_id,
  kp.category_key,
  COUNT(DISTINCT kp.id) as total_points,
  COUNT(DISTINCT CASE WHEN ukp.status = 'completed' THEN ukp.knowledge_point_id END) as completed_points,
  COUNT(DISTINCT CASE WHEN ukp.status IN ('learning', 'completed') THEN ukp.knowledge_point_id END) as started_points,
  (COUNT(DISTINCT CASE WHEN ukp.status = 'completed' THEN ukp.knowledge_point_id END) * 100.0 / 
   NULLIF(COUNT(DISTINCT kp.id), 0)) as mastery_percentage
FROM knowledge_points kp
CROSS JOIN (SELECT DISTINCT user_id FROM user_knowledge_progress) u
LEFT JOIN user_knowledge_progress ukp ON kp.id = ukp.knowledge_point_id AND ukp.user_id = u.user_id
GROUP BY ukp.user_id, kp.category_key;