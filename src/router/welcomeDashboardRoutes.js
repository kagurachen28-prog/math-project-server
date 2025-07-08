/**
 * welcomeDashboardRoutes.js
 * API routes for the redesigned welcome page dashboard
 */

const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');

// Database connection
const db = new Database(path.join(__dirname, '..', '..', 'data', 'knowledge.db'));

/**
 * Get simplified dashboard data for welcome page
 * GET /api/welcome-dashboard
 */
router.get('/welcome-dashboard', async (req, res) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    // 1. Get user overview stats
    const overviewStats = db.prepare(`
      SELECT 
        (SELECT COUNT(DISTINCT problem_id) FROM user_problem_attempts WHERE user_id = ? AND is_correct = 1) as problems_solved,
        (SELECT COUNT(DISTINCT problem_id) FROM user_problem_attempts WHERE user_id = ?) as problems_attempted,
        (SELECT COUNT(DISTINCT knowledge_point_id) FROM user_knowledge_progress WHERE user_id = ? AND status = 'completed') as knowledge_completed,
        (SELECT COUNT(DISTINCT knowledge_point_id) FROM user_knowledge_progress WHERE user_id = ?) as knowledge_started,
        (SELECT AVG(score) FROM exam_results WHERE user_id = ?) as avg_exam_score,
        (SELECT SUM(time_spent_seconds)/60 FROM user_problem_attempts WHERE user_id = ?) as total_study_minutes
    `).get(userId, userId, userId, userId, userId, userId);

    // 2. Get category progress
    const categoryProgress = db.prepare(`
      SELECT 
        kp.category_key,
        COUNT(DISTINCT kp.id) as total_knowledge_points,
        COUNT(DISTINCT CASE WHEN ukp.status = 'completed' THEN ukp.knowledge_point_id END) as completed_points,
        COUNT(DISTINCT CASE WHEN ukp.status IN ('in_progress', 'completed') THEN ukp.knowledge_point_id END) as started_points,
        COALESCE(ucp.mastery_percentage, 0) as mastery_percentage,
        COALESCE(ucp.problems_solved, 0) as problems_solved,
        COALESCE(ucp.problems_correct, 0) as problems_correct
      FROM knowledge_points kp
      LEFT JOIN user_knowledge_progress ukp ON kp.id = ukp.knowledge_point_id AND ukp.user_id = ?
      LEFT JOIN user_category_progress ucp ON kp.category_key = ucp.category_key AND ucp.user_id = ?
      GROUP BY kp.category_key
    `).all(userId, userId);

    // 3. Get recent formulas for each category with user progress
    const categoryFormulas = db.prepare(`
      SELECT 
        cf.id,
        cf.category_key,
        cf.formula_name,
        cf.formula_latex,
        cf.description,
        cf.difficulty_level,
        COALESCE(ufp.is_learned, 0) as is_learned
      FROM category_formulas cf
      LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = ?
      WHERE cf.category_key IN (?, ?, ?, ?)
      ORDER BY cf.category_key, cf.usage_frequency DESC, cf.difficulty_level ASC
      LIMIT 20
    `).all(userId, 'algebra', 'geometry', 'numbers', 'counting_and_probability');

    // Group formulas by category
    const formulasByCategory = {};
    categoryFormulas.forEach(formula => {
      if (!formulasByCategory[formula.category_key]) {
        formulasByCategory[formula.category_key] = [];
      }
      formulasByCategory[formula.category_key].push(formula);
    });

    // 4. Get daily activity for the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const dailyActivity = db.prepare(`
      SELECT 
        date,
        problems_solved,
        study_minutes,
        knowledge_points_learned
      FROM user_daily_stats
      WHERE user_id = ? AND date >= ?
      ORDER BY date ASC
    `).all(userId, thirtyDaysAgo.toISOString().split('T')[0]);

    // 5. Update or create today's stats
    const today = new Date().toISOString().split('T')[0];
    const todayStats = db.prepare(`
      INSERT INTO user_daily_stats (user_id, date, problems_solved, problems_correct, study_minutes, knowledge_points_learned)
      VALUES (?, ?, 0, 0, 0, 0)
      ON CONFLICT(user_id, date) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `).get(userId, today);

    // Prepare response
    const response = {
      success: true,
      data: {
        overview: {
          problemsSolved: overviewStats.problems_solved || 0,
          problemsAttempted: overviewStats.problems_attempted || 0,
          knowledgeCompleted: overviewStats.knowledge_completed || 0,
          knowledgeStarted: overviewStats.knowledge_started || 0,
          avgExamScore: Math.round(overviewStats.avg_exam_score || 0),
          totalStudyHours: Math.round((overviewStats.total_study_minutes || 0) / 60)
        },
        categories: categoryProgress.map(cat => ({
          key: cat.category_key,
          name: getCategoryDisplayName(cat.category_key),
          totalKnowledgePoints: cat.total_knowledge_points,
          completedPoints: cat.completed_points,
          startedPoints: cat.started_points,
          masteryPercentage: Math.round(cat.mastery_percentage),
          problemsSolved: cat.problems_solved,
          accuracy: cat.problems_solved > 0 
            ? Math.round((cat.problems_correct / cat.problems_solved) * 100) 
            : 0,
          formulas: formulasByCategory[cat.category_key] || []
        })),
        dailyActivity: dailyActivity,
        todayStats: {
          date: todayStats.date,
          problemsSolved: todayStats.problems_solved,
          studyMinutes: todayStats.study_minutes
        }
      }
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching welcome dashboard data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard data',
      error: error.message
    });
  }
});

/**
 * Update user's daily statistics
 * POST /api/welcome-dashboard/update-stats
 */
router.post('/welcome-dashboard/update-stats', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { problemSolved, studyMinutes, knowledgePointLearned } = req.body;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    const today = new Date().toISOString().split('T')[0];
    
    // Update today's stats
    const updateStmt = db.prepare(`
      INSERT INTO user_daily_stats (user_id, date, problems_solved, study_minutes, knowledge_points_learned)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET
        problems_solved = problems_solved + excluded.problems_solved,
        study_minutes = study_minutes + excluded.study_minutes,
        knowledge_points_learned = knowledge_points_learned + excluded.knowledge_points_learned,
        updated_at = CURRENT_TIMESTAMP
    `);

    updateStmt.run(
      userId,
      today,
      problemSolved ? 1 : 0,
      studyMinutes || 0,
      knowledgePointLearned ? 1 : 0
    );

    res.json({
      success: true,
      message: 'Statistics updated successfully'
    });
  } catch (error) {
    console.error('Error updating daily stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update statistics',
      error: error.message
    });
  }
});

/**
 * Get category formulas
 * GET /api/welcome-dashboard/formulas/:category
 */
router.get('/welcome-dashboard/formulas/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const { limit = 10 } = req.query;
    
    const formulas = db.prepare(`
      SELECT 
        id,
        formula_name,
        formula_latex,
        formula_plain,
        description,
        examples,
        difficulty_level,
        related_knowledge_points
      FROM category_formulas
      WHERE category_key = ?
      ORDER BY usage_frequency DESC, difficulty_level ASC
      LIMIT ?
    `).all(category, parseInt(limit));

    // Update usage frequency
    if (formulas.length > 0) {
      const updateStmt = db.prepare(`
        UPDATE category_formulas 
        SET usage_frequency = usage_frequency + 1 
        WHERE id = ?
      `);
      
      formulas.forEach(formula => {
        updateStmt.run(formula.id);
      });
    }

    res.json({
      success: true,
      data: formulas
    });
  } catch (error) {
    console.error('Error fetching formulas:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch formulas',
      error: error.message
    });
  }
});

// Helper function to get display names for categories
function getCategoryDisplayName(categoryKey) {
  const displayNames = {
    'algebra': 'Algebra',
    'geometry': 'Geometry',
    'numbers': 'Number Theory',
    'counting_and_probability': 'Counting & Probability',
    'problem_solving': 'Problem Solving'
  };
  return displayNames[categoryKey] || categoryKey;
}

module.exports = router;