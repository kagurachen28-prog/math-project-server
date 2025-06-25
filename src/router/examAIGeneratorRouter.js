/**
 * Exam AI Generator Router
 * 
 * Handles AI-based exam generation using competition rules
 */

const express = require('express');
const router = express.Router();
const ExamAIGeneratorService = require('../services/examAIGeneratorService');

// Middleware to check if user is authenticated
const requireAuth = (req, res, next) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
};

// Get all active competition rules
router.get('/competition-rules', requireAuth, async (req, res) => {
  try {
    const rules = ExamAIGeneratorService.getCompetitionRules();
    res.json(rules);
  } catch (error) {
    console.error('Error fetching competition rules:', error);
    res.status(500).json({ error: 'Failed to fetch competition rules' });
  }
});

// Get specific competition rule
router.get('/competition-rules/:ruleId', requireAuth, async (req, res) => {
  try {
    const { ruleId } = req.params;
    const rule = ExamAIGeneratorService.getCompetitionRule(ruleId);
    
    if (!rule) {
      return res.status(404).json({ error: 'Competition rule not found' });
    }
    
    res.json(rule);
  } catch (error) {
    console.error('Error fetching competition rule:', error);
    res.status(500).json({ error: 'Failed to fetch competition rule' });
  }
});

// Generate a new AI exam
router.post('/generate', requireAuth, async (req, res) => {
  try {
    const {
      competitionRuleId,
      title,
      description,
      targetDifficulty,
      isPublic,
      generationParams
    } = req.body;

    // Validate required fields
    if (!competitionRuleId || !title) {
      return res.status(400).json({ 
        error: 'Missing required fields: competitionRuleId and title are required' 
      });
    }

    // Generate the exam
    const exam = await ExamAIGeneratorService.generateExam({
      competitionRuleId,
      title,
      description,
      targetDifficulty: targetDifficulty || 3, // Default difficulty
      creatorId: req.user.id,
      isPublic: isPublic || false,
      generationParams: generationParams || {}
    });

    res.json({
      success: true,
      exam
    });
  } catch (error) {
    console.error('Error generating exam:', error);
    res.status(500).json({ 
      error: 'Failed to generate exam',
      message: error.message 
    });
  }
});

// Get user's generated exams
router.get('/my-exams', requireAuth, async (req, res) => {
  try {
    const exams = ExamAIGeneratorService.getUserGeneratedExams(req.user.id);
    res.json(exams);
  } catch (error) {
    console.error('Error fetching user exams:', error);
    res.status(500).json({ error: 'Failed to fetch user exams' });
  }
});

// Get public generated exams
router.get('/public-exams', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const exams = ExamAIGeneratorService.getPublicGeneratedExams(limit);
    res.json(exams);
  } catch (error) {
    console.error('Error fetching public exams:', error);
    res.status(500).json({ error: 'Failed to fetch public exams' });
  }
});

// Get exam details (including problems)
router.get('/exam/:examId', requireAuth, async (req, res) => {
  try {
    const { examId } = req.params;
    
    // Get exam from database
    const Database = require('better-sqlite3');
    const path = require('path');
    const db = new Database(path.join(__dirname, '..', '..', 'knowledge.db'));
    
    const query = `
      SELECT 
        e.*,
        cr.rule_name,
        cr.duration_minutes,
        cr.scoring_rules,
        cr.display_rules,
        c.abbreviation as competition_abbreviation,
        u.username as creator_name
      FROM exam_ai_generated e
      JOIN competition_rules cr ON e.competition_rule_id = cr.id
      JOIN competitions c ON cr.competition_id = c.id
      LEFT JOIN users u ON e.creator_id = u.id
      WHERE e.id = ?
    `;
    
    const exam = db.prepare(query).get(examId);
    
    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }
    
    // Check access permissions
    if (!exam.is_public && exam.creator_id !== req.user.id && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Parse JSON fields
    exam.problems_selected = JSON.parse(exam.problems_selected);
    exam.generation_params = JSON.parse(exam.generation_params);
    exam.scoring_rules = JSON.parse(exam.scoring_rules);
    exam.display_rules = JSON.parse(exam.display_rules);
    
    res.json(exam);
  } catch (error) {
    console.error('Error fetching exam details:', error);
    res.status(500).json({ error: 'Failed to fetch exam details' });
  }
});

// Update exam visibility
router.patch('/exam/:examId/visibility', requireAuth, async (req, res) => {
  try {
    const { examId } = req.params;
    const { isPublic } = req.body;
    
    // Get database connection
    const Database = require('better-sqlite3');
    const path = require('path');
    const db = new Database(path.join(__dirname, '..', '..', 'knowledge.db'));
    
    // Check if user owns the exam
    const checkQuery = 'SELECT creator_id FROM exam_ai_generated WHERE id = ?';
    const exam = db.prepare(checkQuery).get(examId);
    
    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }
    
    if (exam.creator_id !== req.user.id && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ error: 'Only the creator can change visibility' });
    }
    
    // Update visibility
    const updateQuery = 'UPDATE exam_ai_generated SET is_public = ? WHERE id = ?';
    db.prepare(updateQuery).run(isPublic ? 1 : 0, examId);
    
    res.json({ 
      success: true,
      message: `Exam visibility updated to ${isPublic ? 'public' : 'private'}`
    });
  } catch (error) {
    console.error('Error updating exam visibility:', error);
    res.status(500).json({ error: 'Failed to update exam visibility' });
  }
});

// Delete generated exam
router.delete('/exam/:examId', requireAuth, async (req, res) => {
  try {
    const { examId } = req.params;
    
    // Get database connection
    const Database = require('better-sqlite3');
    const path = require('path');
    const db = new Database(path.join(__dirname, '..', '..', 'knowledge.db'));
    
    // Check if user owns the exam
    const checkQuery = 'SELECT creator_id FROM exam_ai_generated WHERE id = ?';
    const exam = db.prepare(checkQuery).get(examId);
    
    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }
    
    if (exam.creator_id !== req.user.id && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ error: 'Only the creator can delete this exam' });
    }
    
    // Delete from exam_problems first (foreign key constraint)
    db.prepare('DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = ?').run(examId, 'ai');
    
    // Delete the exam
    db.prepare('DELETE FROM exam_ai_generated WHERE id = ?').run(examId);
    
    res.json({ 
      success: true,
      message: 'Exam deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting exam:', error);
    res.status(500).json({ error: 'Failed to delete exam' });
  }
});

module.exports = router;