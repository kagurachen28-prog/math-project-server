const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const Database = require('better-sqlite3');
const { updateUserCategoryProgress } = require('../utils/updateCategoryProgress');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'knowledge.db');
const db = new Database(DB_PATH);

// Get user summary statistics
router.get('/summary/:userId', (req, res) => {
  const userId = req.params.userId;
  
  // Verify user is requesting their own data or is admin
  if (req.user.id !== parseInt(userId) && !req.user.roles?.includes('admin')) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  try {
    // Get summary statistics
    const summaryStats = db.prepare(`
      SELECT * FROM user_summary_stats WHERE user_id = ?
    `).get(userId);

    // Get total counts
    const totalCounts = db.prepare(`
      SELECT 
        (SELECT COUNT(*) FROM problems) as total_problems,
        (SELECT COUNT(*) FROM knowledge_points) as total_knowledge_points
    `).get();

    // Get recent problem attempts
    const recentProblems = db.prepare(`
      SELECT 
        p.id,
        p.content,
        p.metadata,
        upa.is_correct,
        upa.attempted_at,
        upa.time_spent_seconds
      FROM user_problem_attempts upa
      JOIN problems p ON upa.problem_id = p.id
      WHERE upa.user_id = ?
      ORDER BY upa.attempted_at DESC
      LIMIT 10
    `).all(userId);

    // Get knowledge point progress
    const knowledgeProgress = db.prepare(`
      SELECT 
        kp.id,
        kp.category_key,
        kp.subcategory_key,
        kpi.title,
        kpi.description,
        ukp.status,
        ukp.progress_percentage,
        ukp.last_accessed,
        ukp.time_spent_minutes
      FROM user_knowledge_progress ukp
      JOIN knowledge_points kp ON ukp.knowledge_point_id = kp.id
      LEFT JOIN knowledge_points_i18n kpi ON kp.id = kpi.knowledge_point_id 
        AND kpi.lang_code = ?
      WHERE ukp.user_id = ?
      ORDER BY ukp.last_accessed DESC
    `).all(req.query.lang || 'en', userId);

    // Get recent exam attempts
    const recentExams = db.prepare(`
      SELECT 
        id,
        exam_id,
        exam_type,
        score,
        total_score,
        percentage,
        time_spent_minutes,
        completed,
        started_at,
        completed_at
      FROM user_exam_attempts
      WHERE user_id = ?
      ORDER BY started_at DESC
      LIMIT 10
    `).all(userId);

    // Get daily activity for the last 30 days
    const dailyActivity = db.prepare(`
      SELECT 
        DATE(attempted_at) as date,
        COUNT(*) as problem_count,
        SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct_count
      FROM user_problem_attempts
      WHERE user_id = ? AND attempted_at >= datetime('now', '-30 days')
      GROUP BY DATE(attempted_at)
      ORDER BY date DESC
    `).all(userId);

    res.json({
      summary: {
        ...(summaryStats || {
          total_problems_attempted: 0,
          problems_solved_correctly: 0,
          total_problem_attempts: 0,
          knowledge_points_started: 0,
          knowledge_points_completed: 0,
          total_knowledge_time_minutes: 0,
          total_exams_attempted: 0,
          exams_completed: 0,
          average_exam_score: 0
        }),
        total_problems: totalCounts?.total_problems || 0,
        total_knowledge_points: totalCounts?.total_knowledge_points || 0
      },
      recentProblems,
      knowledgeProgress,
      recentExams,
      dailyActivity
    });
  } catch (error) {
    console.error('Error fetching user summary:', error);
    res.status(500).json({ error: 'Failed to fetch user summary' });
  }
});

// Record problem attempt
router.post('/problems/attempt', (req, res) => {
  const { problemId, answer, isCorrect, timeSpentSeconds } = req.body;
  const userId = req.user.id;

  try {
    // Get the current attempt number
    const currentAttempts = db.prepare(`
      SELECT MAX(attempt_number) as max_attempt 
      FROM user_problem_attempts 
      WHERE user_id = ? AND problem_id = ?
    `).get(userId, problemId);

    const attemptNumber = (currentAttempts?.max_attempt || 0) + 1;

    // Insert the attempt
    const result = db.prepare(`
      INSERT INTO user_problem_attempts 
      (user_id, problem_id, attempt_number, answer, is_correct, time_spent_seconds)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, problemId, attemptNumber, answer, isCorrect ? 1 : 0, timeSpentSeconds);

    res.json({ 
      success: true, 
      attemptId: result.lastInsertRowid,
      attemptNumber 
    });
  } catch (error) {
    console.error('Error recording problem attempt:', error);
    res.status(500).json({ error: 'Failed to record problem attempt' });
  }
});

// Update knowledge point progress
router.post('/knowledge/progress', (req, res) => {
  const { knowledgePointId, status, progressPercentage, timeSpentMinutes, notes } = req.body;
  const userId = req.user.id;

  try {
    // Check if record exists
    const existing = db.prepare(`
      SELECT id FROM user_knowledge_progress 
      WHERE user_id = ? AND knowledge_point_id = ?
    `).get(userId, knowledgePointId);

    if (existing) {
      // Update existing record
      db.prepare(`
        UPDATE user_knowledge_progress 
        SET status = ?, 
            progress_percentage = ?, 
            time_spent_minutes = time_spent_minutes + ?,
            notes = ?,
            last_accessed = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ? AND knowledge_point_id = ?
      `).run(status, progressPercentage, timeSpentMinutes || 0, notes, userId, knowledgePointId);
    } else {
      // Insert new record
      db.prepare(`
        INSERT INTO user_knowledge_progress 
        (user_id, knowledge_point_id, status, progress_percentage, time_spent_minutes, notes)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(userId, knowledgePointId, status, progressPercentage, timeSpentMinutes || 0, notes);
    }

    // Get category key for this knowledge point
    const knowledgePoint = db.prepare(`
      SELECT category_key FROM knowledge_points WHERE id = ?
    `).get(knowledgePointId);

    // Update category progress
    if (knowledgePoint) {
      updateUserCategoryProgress(userId, knowledgePoint.category_key);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating knowledge progress:', error);
    res.status(500).json({ error: 'Failed to update knowledge progress' });
  }
});

// Record exam attempt
router.post('/exams/attempt', (req, res) => {
  const { 
    examId, 
    examType, 
    score, 
    totalScore, 
    percentage, 
    timeSpentMinutes, 
    completed, 
    completedAt,
    answers 
  } = req.body;
  const userId = req.user.id;

  try {
    const result = db.prepare(`
      INSERT INTO user_exam_attempts 
      (user_id, exam_id, exam_type, score, total_score, percentage, 
       time_spent_minutes, completed, completed_at, answers)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId, 
      examId, 
      examType, 
      score, 
      totalScore, 
      percentage, 
      timeSpentMinutes, 
      completed ? 1 : 0, 
      completedAt,
      JSON.stringify(answers || {})
    );

    res.json({ 
      success: true, 
      attemptId: result.lastInsertRowid 
    });
  } catch (error) {
    console.error('Error recording exam attempt:', error);
    res.status(500).json({ error: 'Failed to record exam attempt' });
  }
});

module.exports = router;