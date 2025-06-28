/**
 * dashboardRoutes.js
 * Handle dashboard-related API requests
 */

const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database connection
const DB_PATH = path.join(__dirname, '..', '..', 'knowledge.db');

// Helper function for error handling
const handleError = (res, err, message = 'Database error') => {
  console.error(`${message}:`, err);
  return res.status(500).json({
    success: false,
    message: `${message}: ${err.message}`
  });
};

/**
 * Get dashboard data for student or teacher
 * GET /api/exam-dashboard
 */
router.get('/exam-dashboard', async (req, res) => {
  // Check authentication
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  const userId = req.user.id;
  const { start_date, end_date } = req.query;
  const userRoles = req.user.roles || [];
  const isAdmin = req.user.is_admin === true;
  const isTeacher = userRoles.includes('teacher') || userRoles.includes('admin') || isAdmin;
  
  const db = new sqlite3.Database(DB_PATH);
  
  try {
    const dashboardData = {
      overview: {},
      myExams: [],
      upcomingExams: [],
      recentResults: [],
      performanceData: [],
      scoreDistribution: [],
      knowledgeAreas: [],
      classPerformance: [],
      studentProgress: [],
      classScoreDistribution: [],
      classWeakAreas: []
    };

    // Date filter SQL
    let dateFilter = '';
    const params = [];
    if (start_date && end_date) {
      dateFilter = ' AND er.completed_at BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }

    if (isTeacher) {
      // Teacher Dashboard Data
      
      // Overview statistics
      const teacherStats = await new Promise((resolve, reject) => {
        db.get(`
          SELECT 
            COUNT(DISTINCT em.id) as totalExamsCreated,
            COUNT(DISTINCT er.user_id) as totalStudents,
            AVG(er.score) as classAverageScore,
            COUNT(DISTINCT CASE WHEN er.status = 'in_progress' THEN er.exam_id END) as activeExams
          FROM exam_mock em
          LEFT JOIN exam_results er ON em.id = er.exam_id AND er.exam_type = 'mock'
          WHERE em.user_id = ?${dateFilter}
        `, [userId, ...params], (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });
      
      dashboardData.overview = {
        totalExamsCreated: teacherStats.totalExamsCreated || 0,
        totalStudents: teacherStats.totalStudents || 0,
        classAverageScore: Math.round(teacherStats.classAverageScore || 0),
        activeExams: teacherStats.activeExams || 0
      };

      // Teacher's exams with statistics
      dashboardData.myExams = await new Promise((resolve, reject) => {
        db.all(`
          SELECT 
            em.id,
            em.competition_id,
            em.year,
            em.paper_type,
            em.duration_minutes,
            em.is_public,
            ed.title,
            c.abbreviation as competition_name,
            COUNT(DISTINCT er.user_id) as student_count,
            AVG(er.score) as avg_score,
            AVG(CASE WHEN er.percentage >= 60 THEN 1.0 ELSE 0.0 END) * 100 as pass_rate
          FROM exam_mock em
          LEFT JOIN exam_details ed ON em.id = ed.exam_id AND ed.exam_type = 'mock' AND ed.language = 'en'
          LEFT JOIN competitions c ON em.competition_id = c.id
          LEFT JOIN exam_results er ON em.id = er.exam_id AND er.exam_type = 'mock'
          WHERE em.user_id = ?
          GROUP BY em.id
          ORDER BY em.created_at DESC
          LIMIT 20
        `, [userId], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      // Student progress
      dashboardData.studentProgress = await new Promise((resolve, reject) => {
        db.all(`
          SELECT 
            u.id as student_id,
            u.name as student_name,
            COUNT(DISTINCT er.exam_id) as exams_taken,
            AVG(er.score) as avg_score,
            MAX(er.score) - MIN(er.score) as improvement,
            MAX(er.completed_at) as last_active
          FROM users u
          JOIN exam_results er ON u.id = er.user_id
          JOIN exam_mock em ON er.exam_id = em.id AND er.exam_type = 'mock'
          WHERE em.user_id = ?${dateFilter}
          GROUP BY u.id
          ORDER BY avg_score DESC
          LIMIT 50
        `, [userId, ...params], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

    } else {
      // Student Dashboard Data
      
      // Overview statistics
      const studentStats = await new Promise((resolve, reject) => {
        db.get(`
          SELECT 
            COUNT(DISTINCT er.exam_id) as totalExamsTaken,
            AVG(er.score) as averageScore,
            AVG(CASE WHEN er.percentage >= 60 THEN 1.0 ELSE 0.0 END) * 100 as passRate,
            COUNT(DISTINCT DATE(er.completed_at)) as studyStreak
          FROM exam_results er
          WHERE er.user_id = ?${dateFilter}
        `, [userId, ...params], (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });
      
      dashboardData.overview = {
        totalExamsTaken: studentStats.totalExamsTaken || 0,
        averageScore: Math.round(studentStats.averageScore || 0),
        passRate: Math.round(studentStats.passRate || 0),
        studyStreak: studentStats.studyStreak || 0
      };

      // Available exams for student
      dashboardData.myExams = await new Promise((resolve, reject) => {
        db.all(`
          SELECT 
            e.id,
            e.competition_id,
            e.year,
            e.duration_minutes,
            ed.title,
            c.abbreviation as competition_name,
            'mock' as type,
            COUNT(er.id) as attempt_count,
            MAX(er.score) as best_score,
            CASE WHEN e.created_at > datetime('now', '-7 days') THEN 1 ELSE 0 END as is_new
          FROM exam_mock e
          LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = 'mock' AND ed.language = 'en'
          LEFT JOIN competitions c ON e.competition_id = c.id
          LEFT JOIN exam_results er ON e.id = er.exam_id AND er.user_id = ? AND er.exam_type = 'mock'
          WHERE e.is_public = 1 OR e.user_id = ?
          GROUP BY e.id
          ORDER BY e.created_at DESC
          LIMIT 20
        `, [userId, userId], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      // Recent results
      dashboardData.recentResults = await new Promise((resolve, reject) => {
        db.all(`
          SELECT 
            er.id,
            er.exam_id,
            er.score,
            CASE WHEN er.percentage >= 60 THEN 1 ELSE 0 END as passed,
            ROUND(er.time_spent_seconds / 60.0, 2) as duration_minutes,
            er.completed_at,
            ed.title as exam_title
          FROM exam_results er
          LEFT JOIN exam_details ed ON er.exam_id = ed.exam_id AND er.exam_type = ed.exam_type AND ed.language = 'en'
          WHERE er.user_id = ?${dateFilter}
          ORDER BY er.completed_at DESC
          LIMIT 10
        `, [userId, ...params], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      // Performance trend data
      dashboardData.performanceData = await new Promise((resolve, reject) => {
        db.all(`
          SELECT 
            DATE(completed_at) as date,
            AVG(score) as score
          FROM exam_results
          WHERE user_id = ?${dateFilter}
          GROUP BY DATE(completed_at)
          ORDER BY date
          LIMIT 30
        `, [userId, ...params], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      // Score distribution
      dashboardData.scoreDistribution = await new Promise((resolve, reject) => {
        db.all(`
          SELECT 
            CASE 
              WHEN score >= 90 THEN '90-100'
              WHEN score >= 80 THEN '80-89'
              WHEN score >= 70 THEN '70-79'
              WHEN score >= 60 THEN '60-69'
              ELSE '0-59'
            END as range,
            COUNT(*) as count
          FROM exam_results
          WHERE user_id = ?${dateFilter}
          GROUP BY range
          ORDER BY range
        `, [userId, ...params], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });
    }

    db.close();
    res.json(dashboardData);
    
  } catch (error) {
    db.close();
    handleError(res, error, 'Failed to fetch dashboard data');
  }
});

module.exports = router;