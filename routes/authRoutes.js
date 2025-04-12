const express = require('express');
const router = express.Router();
const passport = require('passport');
const jwt = require('jsonwebtoken');
const auth = require('basic-auth');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const AppleStrategy = require('passport-apple');
const WeChatStrategy = require('passport-wechat').Strategy;
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');
const bcrypt = require('bcrypt');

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
  try {
    // 同时支持Basic Auth和JSON请求体形式的凭据
    const credentials = auth(req) || (req.body.username && req.body.password ? { 
      name: req.body.username, 
      pass: req.body.password 
    } : null);
    
    console.log('Login attempt with credentials:', credentials ? credentials.name : 'none');
    
    if (!credentials || !credentials.name || !credentials.pass) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid credentials format'
      });
    }

    // 获取用户
    const user = await new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM users WHERE (email = ?) OR (provider_id = ? AND provider = "local")',
        [credentials.name, credentials.name],
        (err, user) => {
          if (err) reject(err);
          else resolve(user);
        }
      );
    });

    console.log('User lookup result:', user ? `Found user ID: ${user.id}` : 'No user found');

    if (!user) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid credentials'
      });
    }

    if (!user.password) {
      console.log('User found but has no password set:', user.id);
      return res.status(401).json({
        error: 'Authentication failed', 
        message: 'Account not properly configured'
      });
    }

    // 比较密码
    const match = await bcrypt.compare(credentials.pass, user.password);
    if (!match) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid credentials'
      });
    }

    // 确保JWT_SECRET已设置
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET environment variable not set!');
      return res.status(500).json({ 
        error: 'Server configuration error',
        message: 'JWT secret not configured' 
      });
    }

    // 创建JWT令牌
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name
      },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    console.log('Login successful for user:', user.id);
    
    return res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      },
      token: token,
      message: 'Login successful'
    });

  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ 
      error: 'Authentication error',
      message: 'An unexpected error occurred'
    });
  }
});

// [Rest of the file remains unchanged...]

module.exports = router;
