/**
 * knowledgeReadStatusRoutes.ts
 * API routes for managing knowledge point read/unread status
 * TypeScript version using shared types
 */

import express, { Request, Response } from 'express';
import Database from 'better-sqlite3';
import path from 'path';
import { 
  ToggleReadStatusRequest, 
  BatchReadStatusRequest,
  ReadStatusItem,
  ApiResponse
} from '@iamtouchskyer/math-project-types';
import KnowledgeReadStatusService from '../services/knowledgeReadStatusService';

const router = express.Router();

// Database connection
const db = new Database(path.join(__dirname, '..', '..', 'knowledge.db'));

// Initialize service
const knowledgeReadStatusService = new KnowledgeReadStatusService(db);

// Extend Express Request to include user
interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
    [key: string]: any;
  };
}

/**
 * Toggle read status for a knowledge point
 * POST /api/knowledge-read-status/toggle
 */
router.post('/knowledge-read-status/toggle', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { knowledgePointId, isRead }: ToggleReadStatusRequest = req.body;
    console.log('Toggle endpoint - userId:', userId, 'user object:', req.user);
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      } as ApiResponse<void>);
    }

    if (!knowledgePointId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Knowledge point ID is required' 
      } as ApiResponse<void>);
    }

    // Use the service to toggle read status
    const result = knowledgeReadStatusService.toggleReadStatus(userId, knowledgePointId, isRead);

    if (result.success) {
      const response: ApiResponse<void> = {
        success: true,
        message: isRead ? 'Marked as read' : 'Marked as unread',
        data: undefined
      };
      res.json(response);
    } else {
      res.status(500).json(result);
    }

  } catch (error) {
    console.error('Error updating read status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update read status',
      error: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<void>);
  }
});

/**
 * Get read status for multiple knowledge points
 * POST /api/knowledge-read-status/batch-status
 */
router.post('/knowledge-read-status/batch-status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { knowledgePointIds }: BatchReadStatusRequest = req.body;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      } as ApiResponse<ReadStatusItem[]>);
    }

    if (!knowledgePointIds || !Array.isArray(knowledgePointIds)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Knowledge point IDs array is required' 
      } as ApiResponse<ReadStatusItem[]>);
    }

    // Use the service to get batch status
    const result = knowledgeReadStatusService.getBatchReadStatus(userId, knowledgePointIds);

    if (result.success) {
      // Format response to match the ReadStatusItem type
      const formattedData: ReadStatusItem[] = knowledgePointIds.map(id => {
        const status = result.data.find(item => item.knowledge_point_id === id);
        return {
          knowledgePointId: id,
          isRead: status ? status.is_read : false
        };
      });

      const response: ApiResponse<ReadStatusItem[]> = {
        success: true,
        data: formattedData
      };
      res.json(response);
    } else {
      res.status(500).json(result);
    }

  } catch (error) {
    console.error('Error getting batch status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get read status',
      error: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<ReadStatusItem[]>);
  }
});

/**
 * Get user's learning progress
 * GET /api/knowledge-read-status/progress
 */
router.get('/knowledge-read-status/progress', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { category } = req.query as { category?: string };
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      } as ApiResponse<any>);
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
      error: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<any>);
  }
});

/**
 * Reset progress for a specific category
 * DELETE /api/knowledge-read-status/reset/:category
 */
router.delete('/knowledge-read-status/reset/:category', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { category } = req.params;
    
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      } as ApiResponse<void>);
    }

    if (!category) {
      return res.status(400).json({ 
        success: false, 
        message: 'Category is required' 
      } as ApiResponse<void>);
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
      error: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<void>);
  }
});

export default router;