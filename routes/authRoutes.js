const express = require('express');
const router = express.Router();
const passport = require('passport');
const jwt = require('jsonwebtoken');
const auth = require('basic-auth');
const LocalStrategy = require('passport-local').Strategy;
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const AppleStrategy = require('passport-apple');
const WeChatStrategy = require('passport-wechat').Strategy;
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');
const bcrypt = require('bcrypt');

// Authentication middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1]; // Bearer TOKEN_STRING
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Passport serialization/deserialization
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id, done) => {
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

// Get database instance from parent app
const db = new sqlite3.Database('./knowledge.db');

// [Previous configuration code remains unchanged...]

// 确保在Passport配置之前运行用户初始化
// Initialize users table with admin if it doesn't exist already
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
router.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  
  // 验证必要的字段
  if (!email || !password) {
    console.error('Login attempt with missing credentials');
    return res.status(400).json({ error: '请提供邮箱和密码' });
  }
  
  console.log(`Login attempt with credentials: ${email}`);
  
  try {
    // 验证用户 - 先检查email，如果找不到再检查provider_id
    db.get('SELECT * FROM users WHERE email = ? OR provider_id = ?', [email, email], async (err, user) => {
      if (err) {
        console.error('Database error during login:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      console.log(`User lookup result: ${user ? 'Found user ID: ' + user.id : 'User not found'}`);
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      // 检查密码是否存在
      if (!user.password) {
        console.error(`User ${user.id} has no password set`);
        return res.status(401).json({ error: 'Account requires password setup' });
      }
      
      // 验证密码
      try {
        const isValid = await bcrypt.compare(password, user.password);
        console.log(`Password validation for user ${user.id}: ${isValid ? 'Successful' : 'Failed'}`);
        
        if (!isValid) {
          return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // 生成新的JWT token，设置7天过期
        const token = jwt.sign(
          { 
            id: user.id, 
            email: user.email 
          },
          process.env.JWT_SECRET,
          { expiresIn: '7d' }
        );
        
        console.log(`Login successful for user: ${user.id}`);
        
        // 设置session
        req.session.userId = user.id;
        req.session.email = user.email;
        
        // 返回token和用户信息
        res.json({
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name
          }
        });
      } catch (bcryptError) {
        console.error('Bcrypt error during password validation:', bcryptError);
        return res.status(500).json({ error: 'Error validating credentials' });
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 添加token刷新端点
router.post('/api/refresh-token', authenticate, (req, res) => {
  try {
    const newToken = jwt.sign(
      { 
        id: req.user.id, 
        email: req.user.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({ token: newToken });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ error: 'Failed to refresh token' });
  }
});

// [Rest of the file remains unchanged...]

module.exports = router;
