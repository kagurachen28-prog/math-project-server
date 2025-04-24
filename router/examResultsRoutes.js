/**
 * Exam Results API Routes
 * 
 * This module handles all routes related to exam results, including
 * submission, grading, and retrieval of exam performance data.
 */

const express = require('express');
const router = express.Router();
const { authenticateToken, checkAdminRole } = require('../middleware/auth');
const { validateSchema } = require('../middleware/schemaValidation');
const ExamResultModel = require('../models/ExamResultModel');

/**
 * @route GET /api/exam-results
 * @description Get list of exam results with filtering options
 * @access Authenticated
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { user_id, exam_id, status } = req.query;
    
    // Build filters
    const filters = {};
    if (status) filters.status = status;
    if (exam_id) filters.exam_id = exam_id;
    
    let results;
    
    // Regular users can only see their own results
    if (req.user.roles?.includes('admin') && user_id) {
      // Admin can view any user's results
      results = await ExamResultModel.getResultsByUser(parseInt(user_id, 10), filters);
    } else {
      // Non-admin users or admin without user_id specified
      results = await ExamResultModel.getResultsByUser(req.user.id, filters);
    }
    
    res.json(results);
  } catch (error) {
    console.error('Error fetching exam results:', error);
    res.status(500).json({ message: 'Server error', details: error.message });
  }
});

/**
 * @route GET /api/exam-results/:id
 * @description Get a specific exam result by ID
 * @access Authenticated (with permission check)
 */
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const result = await ExamResultModel.getDetailedResult(req.params.id);
    
    if (!result) {
      return res.status(404).json({ message: 'Exam result not found' });
    }
    
    // Permission check - users can only view their own results, admin can view all
    if (result.user_id !== req.user.id && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ message: 'Not authorized to view this result' });
    }
    
    res.json(result);
  } catch (error) {
    console.error('Error fetching exam result:', error);
    res.status(500).json({ message: 'Server error', details: error.message });
  }
});

/**
 * @route POST /api/exam-results
 * @description Submit a new exam result
 * @access Authenticated (and validated against schema)
 */
router.post('/', authenticateToken, validateSchema('exam_result'), async (req, res) => {
  try {
    // Ensure user can only submit results for themselves
    if (req.body.user_id && req.body.user_id !== req.user.id && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ message: 'Can only submit results for your own user account' });
    }
    
    // Set the user ID from the authenticated user if not provided
    const resultData = {
      ...req.body,
      user_id: req.body.user_id || req.user.id
    };
    
    const newResult = await ExamResultModel.submitResult(resultData);
    res.status(201).json(newResult);
  } catch (error) {
    console.error('Error submitting exam result:', error);
    
    // Handle validation errors specifically
    if (error.code === 'SCHEMA_VALIDATION_ERROR') {
      return res.status(400).json({ 
        message: 'Validation error', 
        details: error.errors 
      });
    }
    
    res.status(500).json({ message: 'Server error', details: error.message });
  }
});

/**
 * @route PUT /api/exam-results/:id
 * @description Update an exam result (e.g., for grading)
 * @access Authenticated (admin or teacher role required for grading)
 */
router.put('/:id', authenticateToken, validateSchema('exam_result'), async (req, res) => {
  try {
    const existingResult = await ExamResultModel.findById(req.params.id);
    
    if (!existingResult) {
      return res.status(404).json({ message: 'Exam result not found' });
    }
    
    // Permission check based on the type of update
    const isGrading = req.body.status === 'graded' || req.body.graded_by || req.body.graded_at;
    
    if (isGrading) {
      // Grading operations require admin or teacher role
      if (!req.user.roles?.includes('admin') && !req.user.roles?.includes('teacher')) {
        return res.status(403).json({ message: 'Not authorized to grade exams' });
      }
      
      // Grade the result
      const updatedResult = await ExamResultModel.gradeResult(req.params.id, {
        ...req.body,
        graded_by: req.user.id
      });
      
      return res.json(updatedResult);
    } else {
      // Non-grading updates require ownership
      if (existingResult.user_id !== req.user.id && !req.user.roles?.includes('admin')) {
        return res.status(403).json({ message: 'Not authorized to update this result' });
      }
      
      // Regular update
      const updatedResult = await ExamResultModel.update(req.params.id, req.body);
      res.json(updatedResult);
    }
  } catch (error) {
    console.error('Error updating exam result:', error);
    
    // Handle validation errors specifically
    if (error.code === 'SCHEMA_VALIDATION_ERROR') {
      return res.status(400).json({ 
        message: 'Validation error', 
        details: error.errors 
      });
    }
    
    res.status(500).json({ message: 'Server error', details: error.message });
  }
});

/**
 * @route GET /api/exam-results/user/:userId
 * @description Get all results for a specific user
 * @access Authenticated (user can see own results, admin can see all)
 */
router.get('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId, 10);
    
    // Permission check - users can only view their own results, admin can view all
    if (userId !== req.user.id && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ message: 'Not authorized to view these results' });
    }
    
    const results = await ExamResultModel.getResultsByUser(userId);
    res.json(results);
  } catch (error) {
    console.error('Error fetching user exam results:', error);
    res.status(500).json({ message: 'Server error', details: error.message });
  }
});

/**
 * @route GET /api/exam-results/exam/:examId
 * @description Get all results for a specific exam
 * @access Admin only (for privacy reasons)
 */
router.get('/exam/:examId', authenticateToken, checkAdminRole, async (req, res) => {
  try {
    const results = await ExamResultModel.getResultsByExam(req.params.examId);
    res.json(results);
  } catch (error) {
    console.error('Error fetching exam results:', error);
    res.status(500).json({ message: 'Server error', details: error.message });
  }
});

/**
 * @route GET /api/exam-results/analytics
 * @description Get analytics data for exam results
 * @access Admin or filtered by user
 */
router.get('/analytics', authenticateToken, async (req, res) => {
  try {
    const { exam_id, user_id } = req.query;
    const filters = {};
    
    // Apply exam filter if provided
    if (exam_id) {
      filters.exam_id = exam_id;
    }
    
    // Apply user filter based on permissions
    if (req.user.roles?.includes('admin')) {
      // Admin can filter by any user or get all users
      if (user_id) {
        filters.user_id = parseInt(user_id, 10);
      }
    } else {
      // Non-admin users can only get their own analytics
      filters.user_id = req.user.id;
    }
    
    const analytics = await ExamResultModel.getAnalytics(filters);
    res.json(analytics);
  } catch (error) {
    console.error('Error getting exam results analytics:', error);
    res.status(500).json({ message: 'Server error', details: error.message });
  }
});

module.exports = router;