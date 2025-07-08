/**
 * knowledgeReadStatusRoutes.js
 * API routes for managing knowledge point read/unread status
 */

const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');
const KnowledgeReadStatusService = require('../services/knowledgeReadStatusService');

// Database connection
const db = new Database(path.join(__dirname, '..', '..', 'data', 'knowledge.db'));

// Initialize service
const knowledgeReadStatusService = new KnowledgeReadStatusService(db);

/**
 * Toggle read status for a knowledge point
 * POST /api/knowledge-read-status/toggle
 */
router.post('/knowledge-read-status/toggle', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { knowledgePointId, isRead } = req.body;
    console.log('Toggle endpoint - userId:', userId, 'user object:', req.user);
    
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

    // Use the service to toggle read status
    const result = knowledgeReadStatusService.toggleReadStatus(userId, knowledgePointId, isRead);

    if (result.success) {
      res.json({
        success: true,
        message: isRead ? 'Marked as read' : 'Marked as unread',
        data: result.data
      });
    } else {
      res.status(500).json(result);
    }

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

    // Use the service to get batch status
    const result = knowledgeReadStatusService.getBatchReadStatus(userId, knowledgePointIds);

    if (result.success) {
      // Format response to match expected structure
      const formattedData = knowledgePointIds.map(id => {
        const status = result.data.find(item => item.knowledge_point_id === id);
        return {
          knowledgePointId: id,
          isRead: status ? status.is_read : false
        };
      });

      res.json({
        success: true,
        data: formattedData
      });
    } else {
      res.status(500).json(result);
    }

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
 * Get user's learning progress
 * GET /api/knowledge-read-status/progress
 */
router.get('/knowledge-read-status/progress', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { category } = req.query;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    // Use the service to get progress
    const result = knowledgeReadStatusService.getUserProgress(userId, category);

    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }

  } catch (error) {
    console.error('Error getting progress:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get progress',
      error: error.message
    });
  }
});

/**
 * Reset progress for a specific category
 * DELETE /api/knowledge-read-status/reset/:category
 */
router.delete('/knowledge-read-status/reset/:category', async (req, res) => {
  try {
    const userId = req.user?.id;
    const { category } = req.params;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    if (!category) {
      return res.status(400).json({ 
        success: false, 
        message: 'Category is required' 
      });
    }

    // Use the service to reset progress
    const result = knowledgeReadStatusService.resetCategoryProgress(userId, category);

    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }

  } catch (error) {
    console.error('Error resetting progress:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset progress',
      error: error.message
    });
  }
});

module.exports = router;