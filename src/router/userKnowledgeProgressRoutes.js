/**
 * User Knowledge Progress Routes
 * 
 * API endpoints for tracking user's knowledge point progress
 */

const express = require('express');
const router = express.Router();
const UserKnowledgeProgressModel = require('../models/UserKnowledgeProgressModel');
const { checkAuth } = require('../middleware/auth');
const { validateSchema } = require('../middleware/validation');
const { KnowledgePointStatus } = require('../types/UserKnowledgeProgress');

/**
 * Get user's knowledge point progress with statistics
 * GET /api/users/:userId/knowledge-progress
 */
router.get('/:userId/knowledge-progress', checkAuth, async (req, res) => {
  try {
    // Verify user is accessing their own data or is an admin
    const requestUserId = parseInt(req.params.userId);
    if (req.user.id !== requestUserId && !req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get user progress
    const progress = await UserKnowledgeProgressModel.getUserKnowledgeProgress(requestUserId);
    
    // Get statistics
    const statistics = await UserKnowledgeProgressModel.getUserKnowledgeStatistics(requestUserId);
    
    res.json({
      progress,
      statistics
    });
  } catch (error) {
    console.error('Error retrieving knowledge progress:', error);
    res.status(500).json({ error: 'Failed to retrieve knowledge progress' });
  }
});

/**
 * Update progress for a specific knowledge point
 * PUT /api/users/:userId/knowledge-progress/:knowledgePointId
 */
router.put('/:userId/knowledge-progress/:knowledgePointId', 
  checkAuth,
  validateSchema({
    type: 'object',
    properties: {
      status: { 
        type: 'string', 
        enum: Object.values(KnowledgePointStatus)
      },
      proficiency_level: { 
        type: 'integer',
        minimum: 1,
        maximum: 5,
        nullable: true
      }
    },
    required: ['status'],
    additionalProperties: false
  }),
  async (req, res) => {
    try {
      // Verify user is accessing their own data or is an admin
      const requestUserId = parseInt(req.params.userId);
      if (req.user.id !== requestUserId && !req.user.isAdmin) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const knowledgePointId = parseInt(req.params.knowledgePointId);
      const { status, proficiency_level } = req.body;

      const result = await UserKnowledgeProgressModel.updateKnowledgeProgress(
        requestUserId,
        knowledgePointId,
        status,
        proficiency_level || null
      );

      res.json(result);
    } catch (error) {
      console.error('Error updating knowledge progress:', error);
      res.status(500).json({ error: 'Failed to update knowledge progress' });
    }
  }
);

/**
 * Batch update knowledge point progress
 * POST /api/users/:userId/knowledge-progress/batch
 */
router.post('/:userId/knowledge-progress/batch',
  checkAuth,
  validateSchema({
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            knowledge_point_id: { type: 'integer' },
            status: { 
              type: 'string', 
              enum: Object.values(KnowledgePointStatus)
            },
            proficiency_level: { 
              type: 'integer',
              minimum: 1,
              maximum: 5,
              nullable: true
            }
          },
          required: ['knowledge_point_id', 'status'],
          additionalProperties: false
        }
      }
    },
    required: ['items'],
    additionalProperties: false
  }),
  async (req, res) => {
    try {
      // Verify user is accessing their own data or is an admin
      const requestUserId = parseInt(req.params.userId);
      if (req.user.id !== requestUserId && !req.user.isAdmin) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { items } = req.body;
      
      const updatedCount = await UserKnowledgeProgressModel.batchUpdateKnowledgeProgress(
        requestUserId,
        items
      );

      res.json({ 
        success: true,
        updated: updatedCount
      });
    } catch (error) {
      console.error('Error batch updating knowledge progress:', error);
      res.status(500).json({ error: 'Failed to update knowledge progress' });
    }
  }
);

module.exports = router;