/**
 * formulaProgressRoutes.js
 * API routes for managing user's formula learning progress
 */

const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');
const { updateUserCategoryProgress } = require('../utils/updateCategoryProgress');

// Database connection
const db = new Database(path.join(__dirname, '..', '..', 'data', 'knowledge.db'));

/**
 * Mark a formula as learned/unlearned
 * POST /api/formulas/progress
 */
router.post('/formulas/progress', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { formulaId, isLearned } = req.body;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    if (!formulaId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Formula ID is required' 
      });
    }

    // Get formula details
    const formula = db.prepare(`
      SELECT id, category_key FROM category_formulas WHERE id = ?
    `).get(formulaId);

    if (!formula) {
      return res.status(404).json({ 
        success: false, 
        message: 'Formula not found' 
      });
    }

    // Update or insert user formula progress
    const stmt = db.prepare(`
      INSERT INTO user_formula_progress (user_id, formula_id, is_learned, learned_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, formula_id) DO UPDATE SET
        is_learned = excluded.is_learned,
        learned_at = CASE 
          WHEN excluded.is_learned = 1 THEN excluded.learned_at 
          ELSE NULL 
        END,
        review_count = CASE 
          WHEN excluded.is_learned = 1 THEN review_count + 1 
          ELSE review_count 
        END,
        last_reviewed_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    `);

    stmt.run(
      userId, 
      formulaId, 
      isLearned ? 1 : 0, 
      isLearned ? new Date().toISOString() : null
    );

    // Update formula learned count
    if (isLearned) {
      db.prepare(`
        UPDATE category_formulas 
        SET learned_count = learned_count + 1 
        WHERE id = ?
      `).run(formulaId);
    }

    // Update category progress
    updateUserCategoryProgress(userId, formula.category_key);

    // Update daily stats
    const today = new Date().toISOString().split('T')[0];
    db.prepare(`
      INSERT INTO user_daily_stats (user_id, date)
      VALUES (?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP
    `).run(userId, today);

    res.json({
      success: true,
      message: isLearned ? 'Formula marked as learned' : 'Formula marked as unlearned'
    });
  } catch (error) {
    console.error('Error updating formula progress:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update formula progress',
      error: error.message
    });
  }
});

/**
 * Get user's formula progress for a category
 * GET /api/formulas/progress/:category
 */
router.get('/formulas/progress/:category', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { category } = req.params;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    const formulas = db.prepare(`
      SELECT 
        cf.id,
        cf.formula_name,
        cf.formula_latex,
        cf.formula_plain,
        cf.description,
        cf.difficulty_level,
        cf.examples,
        COALESCE(ufp.is_learned, 0) as is_learned,
        ufp.learned_at,
        ufp.review_count,
        ufp.last_reviewed_at
      FROM category_formulas cf
      LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = ?
      WHERE cf.category_key = ?
      ORDER BY cf.difficulty_level, cf.usage_frequency DESC
    `).all(userId, category);

    const stats = db.prepare(`
      SELECT 
        COUNT(DISTINCT cf.id) as total_formulas,
        COUNT(DISTINCT CASE WHEN ufp.is_learned = 1 THEN cf.id END) as learned_formulas
      FROM category_formulas cf
      LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = ?
      WHERE cf.category_key = ?
    `).get(userId, category);

    res.json({
      success: true,
      data: {
        formulas,
        stats: {
          totalFormulas: stats.total_formulas,
          learnedFormulas: stats.learned_formulas,
          masteryPercentage: Math.round((stats.learned_formulas / stats.total_formulas) * 100) || 0
        }
      }
    });
  } catch (error) {
    console.error('Error fetching formula progress:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch formula progress',
      error: error.message
    });
  }
});

/**
 * Get user's overall formula learning statistics
 * GET /api/formulas/stats
 */
router.get('/formulas/stats', async (req, res) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    const stats = db.prepare(`
      SELECT 
        cf.category_key,
        COUNT(DISTINCT cf.id) as total_formulas,
        COUNT(DISTINCT CASE WHEN ufp.is_learned = 1 THEN cf.id END) as learned_formulas,
        ROUND(
          COUNT(DISTINCT CASE WHEN ufp.is_learned = 1 THEN cf.id END) * 100.0 / 
          NULLIF(COUNT(DISTINCT cf.id), 0), 2
        ) as mastery_percentage
      FROM category_formulas cf
      LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = ?
      GROUP BY cf.category_key
    `).all(userId);

    const overall = db.prepare(`
      SELECT 
        COUNT(DISTINCT cf.id) as total_formulas,
        COUNT(DISTINCT CASE WHEN ufp.is_learned = 1 THEN cf.id END) as learned_formulas
      FROM category_formulas cf
      LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = ?
    `).get(userId);

    res.json({
      success: true,
      data: {
        overall: {
          totalFormulas: overall.total_formulas,
          learnedFormulas: overall.learned_formulas,
          masteryPercentage: Math.round((overall.learned_formulas / overall.total_formulas) * 100) || 0
        },
        byCategory: stats
      }
    });
  } catch (error) {
    console.error('Error fetching formula statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch formula statistics',
      error: error.message
    });
  }
});

module.exports = router;