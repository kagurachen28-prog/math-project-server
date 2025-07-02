/**
 * knowledgeReadStatusRoutes.js
 * API routes for managing knowledge point read/unread status
 */

const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');

// Database connection
const db = new Database(path.join(__dirname, '..', '..', 'knowledge.db'));

/**
 * Toggle read status for a knowledge point
 * POST /api/knowledge-read-status/toggle
 */
router.post('/knowledge-read-status/toggle', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { knowledgePointId, isRead } = req.body;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    if (!knowledgePointId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Knowledge point ID is required' 
      });
    }

    // Map isRead to status values
    const status = isRead ? 'learning' : 'not_started';
    const progressPercentage = isRead ? 10 : 0; // 10% progress for just reading

    // Check if record exists
    const existing = db.prepare(`
      SELECT id, status FROM user_knowledge_progress 
      WHERE user_id = ? AND knowledge_point_id = ?
    `).get(userId, knowledgePointId);

    if (existing) {
      // Only update if status is changing
      if ((existing.status === 'not_started' && isRead) || 
          (existing.status !== 'not_started' && !isRead)) {
        
        // Don't downgrade from 'completed' to 'not_started'
        if (existing.status === 'completed' && !isRead) {
          return res.json({
            success: true,
            message: 'Cannot mark completed knowledge as unread',
            currentStatus: existing.status
          });
        }

        db.prepare(`
          UPDATE user_knowledge_progress 
          SET status = ?, 
              progress_percentage = CASE 
                WHEN ? > progress_percentage THEN ? 
                ELSE progress_percentage 
              END,
              last_accessed = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ? AND knowledge_point_id = ?
        `).run(status, progressPercentage, progressPercentage, userId, knowledgePointId);
      }
    } else {
      // Insert new record
      db.prepare(`
        INSERT INTO user_knowledge_progress 
        (user_id, knowledge_point_id, status, progress_percentage, time_spent_minutes, notes)
        VALUES (?, ?, ?, ?, 0, '')
      `).run(userId, knowledgePointId, status, progressPercentage);
    }

    // Get updated status
    const updated = db.prepare(`
      SELECT status, progress_percentage 
      FROM user_knowledge_progress 
      WHERE user_id = ? AND knowledge_point_id = ?
    `).get(userId, knowledgePointId);

    res.json({
      success: true,
      message: isRead ? 'Marked as read' : 'Marked as unread',
      status: updated.status,
      progressPercentage: updated.progress_percentage
    });

  } catch (error) {
    console.error('Error updating read status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update read status',
      error: error.message
    });
  }
});

/**
 * Get read status for multiple knowledge points
 * POST /api/knowledge-read-status/batch-status
 */
router.post('/knowledge-read-status/batch-status', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { knowledgePointIds } = req.body;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    if (!knowledgePointIds || !Array.isArray(knowledgePointIds)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Knowledge point IDs array is required' 
      });
    }

    const placeholders = knowledgePointIds.map(() => '?').join(',');
    const statuses = db.prepare(`
      SELECT 
        knowledge_point_id,
        status,
        progress_percentage,
        last_accessed
      FROM user_knowledge_progress 
      WHERE user_id = ? AND knowledge_point_id IN (${placeholders})
    `).all(userId, ...knowledgePointIds);

    // Create a map for easy lookup
    const statusMap = {};
    statuses.forEach(item => {
      statusMap[item.knowledge_point_id] = {
        status: item.status,
        isRead: item.status !== 'not_started',
        progressPercentage: item.progress_percentage,
        lastAccessed: item.last_accessed
      };
    });

    // Include all requested IDs, even if no progress exists
    const result = knowledgePointIds.map(id => ({
      knowledgePointId: id,
      ...(statusMap[id] || {
        status: 'not_started',
        isRead: false,
        progressPercentage: 0,
        lastAccessed: null
      })
    }));

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Error getting batch status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get read status',
      error: error.message
    });
  }
});

/**
 * Mark knowledge point as read when user views it
 * POST /api/knowledge-read-status/mark-viewed
 */
router.post('/knowledge-read-status/mark-viewed', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { knowledgePointId } = req.body;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    if (!knowledgePointId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Knowledge point ID is required' 
      });
    }

    // Check current status
    const current = db.prepare(`
      SELECT status FROM user_knowledge_progress 
      WHERE user_id = ? AND knowledge_point_id = ?
    `).get(userId, knowledgePointId);

    // Only update if currently not_started
    if (!current || current.status === 'not_started') {
      if (current) {
        db.prepare(`
          UPDATE user_knowledge_progress 
          SET status = 'learning',
              progress_percentage = CASE 
                WHEN progress_percentage < 10 THEN 10 
                ELSE progress_percentage 
              END,
              time_spent_minutes = time_spent_minutes + 1,
              last_accessed = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ? AND knowledge_point_id = ?
        `).run(userId, knowledgePointId);
      } else {
        db.prepare(`
          INSERT INTO user_knowledge_progress 
          (user_id, knowledge_point_id, status, progress_percentage, time_spent_minutes, notes)
          VALUES (?, ?, 'learning', 10, 1, '')
        `).run(userId, knowledgePointId);
      }
    } else {
      // Just update last accessed time
      db.prepare(`
        UPDATE user_knowledge_progress 
        SET last_accessed = CURRENT_TIMESTAMP,
            time_spent_minutes = time_spent_minutes + 1
        WHERE user_id = ? AND knowledge_point_id = ?
      `).run(userId, knowledgePointId);
    }

    res.json({
      success: true,
      message: 'View recorded'
    });

  } catch (error) {
    console.error('Error marking as viewed:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark as viewed',
      error: error.message
    });
  }
});

module.exports = router;