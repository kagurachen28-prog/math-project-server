/**
 * Utility function to update user category progress
 * This should be called whenever user_knowledge_progress is updated
 */

const Database = require('better-sqlite3');
const path = require('path');

function updateUserCategoryProgress(userId, categoryKey = null) {
  const db = new Database(path.join(__dirname, '..', '..', 'data', 'knowledge.db'));
  
  try {
    // If categoryKey is provided, update only that category
    // Otherwise, update all categories for the user
    const categoryFilter = categoryKey ? 'AND kp.category_key = ?' : '';
    const params = categoryKey ? [userId, userId, categoryKey] : [userId, userId];
    
    const stmt = db.prepare(`
      INSERT INTO user_category_progress (
        user_id,
        category_key,
        mastery_percentage,
        knowledge_points_learned,
        problems_solved,
        problems_correct,
        last_activity_date
      )
      SELECT 
        ? as user_id,
        kp.category_key,
        COALESCE(
          (COUNT(DISTINCT CASE WHEN ukp.status = 'completed' THEN ukp.knowledge_point_id END) * 100.0 / 
           NULLIF(COUNT(DISTINCT kp.id), 0)), 
          0
        ) as mastery_percentage,
        COUNT(DISTINCT CASE WHEN ukp.status IN ('learning', 'completed') THEN ukp.knowledge_point_id END) as knowledge_points_learned,
        COUNT(DISTINCT upa.problem_id) as problems_solved,
        COALESCE(SUM(CASE WHEN upa.is_correct = 1 THEN 1 ELSE 0 END), 0) as problems_correct,
        CURRENT_TIMESTAMP
      FROM knowledge_points kp
      LEFT JOIN user_knowledge_progress ukp ON kp.id = ukp.knowledge_point_id AND ukp.user_id = ?
      LEFT JOIN problems p ON p.knowledge_tags LIKE '%' || kp.category_key || '%'
      LEFT JOIN user_problem_attempts upa ON upa.problem_id = p.id AND upa.user_id = ?
      WHERE 1=1 ${categoryFilter}
      GROUP BY kp.category_key
      ON CONFLICT(user_id, category_key) DO UPDATE SET
        mastery_percentage = excluded.mastery_percentage,
        knowledge_points_learned = excluded.knowledge_points_learned,
        problems_solved = excluded.problems_solved,
        problems_correct = excluded.problems_correct,
        last_activity_date = excluded.last_activity_date,
        updated_at = CURRENT_TIMESTAMP
    `);
    
    stmt.run(...params, userId);
    
    return { success: true };
  } catch (error) {
    console.error('Error updating category progress:', error);
    return { success: false, error: error.message };
  } finally {
    db.close();
  }
}

module.exports = { updateUserCategoryProgress };