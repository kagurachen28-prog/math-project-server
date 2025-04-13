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

    // 检查admin用户是否存在
    db.get('SELECT * FROM users WHERE provider = ? AND provider_id = ?', ['local', 'admin'], (err, user) => {
      if (err) {
        console.error('Error checking for admin user:', err);
        return;
      }
      
      if (!user) {
        // 从环境变量获取管理员凭据或使用默认值（仅用于开发）
        const adminUsername = process.env.ADMIN_USERNAME || 'admin@example.com';
        const adminPassword = process.env.ADMIN_PASSWORD || 'password123';
        
        console.log(`Creating admin user with username: ${adminUsername}`);
        
        // 对管理员密码进行哈希处理
        bcrypt.hash(adminPassword, 10, (err, hash) => {
          if (err) {
            console.error('Error hashing admin password:', err);
            return;
          }
          
          // 创建管理员用户
          db.run(
            'INSERT INTO users (provider, provider_id, email, name, password) VALUES (?, ?, ?, ?, ?)',
            ['local', 'admin', adminUsername, 'Administrator', hash],
            function(err) {
              if (err) {
                console.error('Error creating admin user:', err);
              } else {
                console.log('Admin user created successfully with ID:', this.lastID);
              }
            }
          );
        });
      } else if (!user.password) {
        // 用户存在但没有密码，添加默认密码
        const adminPassword = process.env.ADMIN_PASSWORD || 'password123';
        
        bcrypt.hash(adminPassword, 10, (err, hash) => {
          if (err) {
            console.error('Error hashing admin password:', err);
            return;
          }
          
          db.run(
            'UPDATE users SET password = ? WHERE id = ?',
            [hash, user.id],
            function(err) {
              if (err) {
                console.error('Error updating admin password:', err);
              } else {
                console.log('Admin password set successfully for user ID:', user.id);
              }
            }
          );
        });
      }
    });
  });
});

// Basic Auth login endpoint
router.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  
  try {
    // 验证用户
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      // 验证密码
      const isValid = await bcrypt.compare(password, user.password);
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
