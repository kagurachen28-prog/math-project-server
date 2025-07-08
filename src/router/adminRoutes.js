const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const router = express.Router();
const DB_PATH = path.join(__dirname, '..', '..', 'data', 'knowledge.db');

// Helper function for database operations
const runQuery = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH);
    db.get(sql, params, (err, row) => {
      db.close();
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const runQueryAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH);
    db.all(sql, params, (err, rows) => {
      db.close();
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

// Middleware to check admin role
const requireAdmin = async (req, res, next) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    // Check is_admin from JWT token first
    if (req.user.is_admin === true) {
      return next();
    }
    
    // If not in token, check database
    const user = await runQuery('SELECT is_admin FROM users WHERE id = ?', [req.user.id]);
    
    if (!user || !user.is_admin) {
      return res.status(403).json({ error: 'Access denied: Admin privileges required' });
    }
    
    next();
  } catch (error) {
    console.error('Error in admin middleware:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Apply admin check to all routes
router.use(requireAdmin);

// Check if current user is admin
router.get('/check-admin', async (req, res) => {
  try {
    // Return admin status
    res.json({
      isAdmin: req.user.is_admin === true,
      user: {
        id: req.user.id,
        email: req.user.email,
        is_admin: req.user.is_admin,
        roles: req.user.roles || []
      }
    });
  } catch (error) {
    console.error('Error checking admin status:', error);
    res.status(500).json({ error: 'Failed to check admin status' });
  }
});

// Get dashboard statistics
router.get('/dashboard', async (req, res) => {
  try {
    const { timeRange = 'week' } = req.query;
    
    // Calculate date range
    let startDate = new Date();
    switch (timeRange) {
      case 'today':
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case 'year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
    }
    
    const dateFilter = startDate.toISOString();
    
    // Get overview statistics
    const totalUsers = await runQuery('SELECT COUNT(*) as count FROM users');
    const activeUsers = await runQuery(
      'SELECT COUNT(DISTINCT user_id) as count FROM exam_results WHERE completed_at > ?',
      [dateFilter]
    );
    
    const totalExams = await runQuery(
      'SELECT (SELECT COUNT(*) FROM exam_mock) + (SELECT COUNT(*) FROM exam_ai_generated) as count'
    );
    
    const totalProblems = await runQuery('SELECT COUNT(*) as count FROM problems');
    
    const totalAttempts = await runQuery('SELECT COUNT(*) as count FROM exam_results');
    
    const avgScore = await runQuery(
      'SELECT AVG(score) as avg FROM exam_results WHERE score IS NOT NULL'
    );
    
    const newUsersToday = await runQuery(
      'SELECT COUNT(*) as count FROM users WHERE DATE(created_at) = DATE(?)',
      [new Date().toISOString()]
    );
    
    // Get user growth stats for charts
    const userStats = await runQueryAll(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as count,
        'New Users' as type
      FROM users
      WHERE created_at > ?
      GROUP BY DATE(created_at)
      ORDER BY date
    `, [dateFilter]);
    
    // Get exam distribution
    const examStats = await runQueryAll(`
      SELECT 
        c.abbreviation as competition,
        COUNT(DISTINCT e.id) as count
      FROM exam_official e
      JOIN competitions c ON e.competition_id = c.id
      GROUP BY c.abbreviation
      ORDER BY count DESC
      LIMIT 10
    `);
    
    // Get recent system logs (simulated)
    const systemLogs = [
      {
        timestamp: new Date().toISOString(),
        level: 'info',
        action: 'Dashboard accessed',
        message: 'Admin dashboard viewed',
        user: req.user.email
      }
    ];
    
    // Get recent user activity
    const userActivity = await runQueryAll(`
      SELECT 
        u.name as username,
        'Completed exam' as action,
        er.completed_at as timestamp
      FROM exam_results er
      JOIN users u ON er.user_id = u.id
      WHERE er.completed_at > ?
      ORDER BY er.completed_at DESC
      LIMIT 10
    `, [dateFilter]);
    
    // Performance metrics (simulated)
    const performanceMetrics = {
      cpuUsage: Math.floor(Math.random() * 40) + 20,
      memoryUsage: Math.floor(Math.random() * 30) + 50,
      requestsPerMinute: Math.floor(Math.random() * 100) + 50,
      averageResponseTime: Math.floor(Math.random() * 50) + 20
    };
    
    res.json({
      overview: {
        totalUsers: totalUsers?.count || 0,
        activeUsers: activeUsers?.count || 0,
        totalExams: totalExams?.count || 0,
        totalProblems: totalProblems?.count || 0,
        totalAttempts: totalAttempts?.count || 0,
        averageScore: Math.round((avgScore?.avg || 0) * 100) / 100,
        newUsersToday: newUsersToday?.count || 0,
        serverStatus: 'healthy'
      },
      userStats,
      examStats,
      systemLogs,
      userActivity,
      performanceMetrics
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

// Get all users
router.get('/users', async (req, res) => {
  try {
    const users = await runQueryAll(`
      SELECT 
        id,
        name,
        email,
        created_at,
        is_admin,
        CASE WHEN is_admin = 1 THEN 'admin' ELSE 'student' END as role
      FROM users
      ORDER BY created_at DESC
    `);
    
    // Format users for frontend
    const formattedUsers = users.map(user => ({
      ...user,
      username: user.name,
      roles: user.is_admin ? ['admin'] : ['student'],
      status: 'active',
      is_online: false,
      last_login: user.created_at // Placeholder
    }));
    
    res.json(formattedUsers);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Update user
router.put('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { username, email, roles } = req.body;
    
    const db = new sqlite3.Database(DB_PATH);
    
    // Update user profile
    if (username || email) {
      const updateFields = [];
      const values = [];
      
      if (username) {
        updateFields.push('name = ?');
        values.push(username);
      }
      if (email) {
        updateFields.push('email = ?');
        values.push(email);
      }
      
      // Update is_admin based on roles
      if (roles && Array.isArray(roles)) {
        updateFields.push('is_admin = ?');
        values.push(roles.includes('admin') ? 1 : 0);
      }
      
      values.push(userId);
      
      db.run(
        `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
        values,
        (err) => {
          db.close();
          if (err) {
            console.error('Error updating user:', err);
            return res.status(500).json({ error: 'Failed to update user' });
          }
          res.json({ success: true });
        }
      );
    } else {
      db.close();
      res.json({ success: true });
    }
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user
router.delete('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const db = new sqlite3.Database(DB_PATH);
    
    db.run('DELETE FROM users WHERE id = ?', [userId], (err) => {
      db.close();
      if (err) {
        console.error('Error deleting user:', err);
        return res.status(500).json({ error: 'Failed to delete user' });
      }
      res.json({ success: true });
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Get system settings
router.get('/settings', async (req, res) => {
  try {
    const settings = {
      siteName: 'Math Competition Platform',
      adminEmail: 'admin@mathplatform.com',
      defaultExamDuration: 60,
      maxUploadSize: 10,
      maintenanceMode: false,
      registrationEnabled: true
    };
    
    res.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// Update system settings
router.put('/settings', async (req, res) => {
  try {
    const settings = req.body;
    console.log('Saving settings:', settings);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

module.exports = router;