const express = require('express');
const router = express.Router();
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const AppleStrategy = require('passport-apple');
const WeChatStrategy = require('passport-wechat').Strategy;
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const { validateSchema } = require('../middleware/schemaValidation');
const authController = require('../controllers/authController');

// !IMPORTANT: DO NOT REMOVE - CORS Configuration
// This is required to allow cross-origin requests from the frontend
router.use((req, res, next) => {
  // Allow all routes under /api/ to bypass pre-flight
  if (req.path.startsWith('/api/')) {
    res.header('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:3000');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    if (req.method === 'OPTIONS') {
      // Log preflight requests for debugging
      console.log(`CORS Preflight request for: ${req.path}`);
      return res.sendStatus(200);
    }
  }
  next();
});

// Enhanced CORS error handling
router.use((err, req, res, next) => {
  if (err.message.includes('CORS')) {
    console.error('CORS Error:', {
      path: req.path,
      origin: req.headers.origin,
      method: req.method,
      error: err.message
    });
    return res.status(403).json({
      error: 'CORS error',
      message: 'Cross-Origin Request blocked. Please check CORS configuration.',
      path: req.path
    });
  }
  next(err);
});

// Passport serialization/deserialization
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id, done) => {
  const db = new sqlite3.Database('./knowledge.db');
  db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => {
    done(err, user);
  });
});

// Local strategy configuration
passport.use(new LocalStrategy(
  {
    usernameField: 'email',
    passwordField: 'password'
  },
  (email, password, done) => {
    const db = new sqlite3.Database('./knowledge.db');
    db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
      if (err) return done(err);
      if (!user) return done(null, false, { message: 'Incorrect email.' });
      
      bcrypt.compare(password, user.password, (err, isMatch) => {
        if (err) return done(err);
        if (!isMatch) return done(null, false, { message: 'Incorrect password.' });
        return done(null, user);
      });
    });
  }
));

// 确保在Passport配置之前运行用户初始化
// Initialize users table with admin if it doesn't exist already
const db = new sqlite3.Database('./knowledge.db');
db.serialize(() => {
  // 确保users表有password字段
  db.run("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, provider TEXT NOT NULL, provider_id TEXT NOT NULL, email TEXT NOT NULL, name TEXT, password TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE(provider, provider_id))", (err) => {
    if (err) {
      console.error('Error ensuring users table schema:', err);
      return;
    }
    
    // 检查password列是否存在，如果不存在则添加
    db.all("PRAGMA table_info(users)", (err, rows) => {
      if (err) {
        console.error('Error checking users table schema:', err);
        return;
      }
      
      if (!rows.some(row => row.name === 'password')) {
        db.run('ALTER TABLE users ADD COLUMN password TEXT', (err) => {
          if (err) {
            console.error('Error adding password column to users table:', err);
          } else {
            console.log('Password column added to users table.');
          }
        });
      }
    });

    // 仅检查管理员用户是否存在，但不创建默认管理员
    db.get('SELECT COUNT(*) as count FROM users', (err, result) => {
      if (err) {
        console.error('Error checking users table:', err);
        return;
      }
      
      if (result.count === 0) {
        console.log('No users found in database. Use the admin-tools.js script to create an administrator.');
        console.log('Example: node admin-tools.js create-admin <email> <password>');
      }
    });
  });
});

// Basic Auth login endpoint
router.post('/login', authController.login);

// 添加token刷新端点
router.post('/refresh-token', authController.authenticate, authController.refreshToken);

// Register endpoint - No authentication required
router.post('/register', validateSchema('user'), authController.register);

// 将认证中间件输出，以便其他路由能使用
module.exports.authenticate = authController.authenticate;

// Export the router directly to match how Express middleware is expected to be registered
module.exports = router;
