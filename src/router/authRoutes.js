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
const { validateSchema } = require('../middleware/schemaValidation');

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
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  
  // Log the received credentials (redact password for security)
  console.log(`Login attempt with email: ${email}, has password: ${!!password}`);
  
  // Validate required fields
  if (!email || !password) {
    console.error('Login attempt with missing credentials');
    return res.status(400).json({ error: '请提供邮箱和密码' });
  }
  
  try {
    // Validate user - check by email
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) {
        console.error('Database error during login:', err);
        return res.status(500).json({ error: 'Database error', details: err.message });
      }
      
      console.log(`User lookup result: ${user ? 'Found user ID: ' + user.id : 'User not found'}`);
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      // Check if password exists
      if (!user.password) {
        console.error(`User ${user.id} has no password set`);
        return res.status(401).json({ error: 'Account requires password setup' });
      }
      
      // Validate password
      try {
        // For security, add a fallback in case bcrypt is having issues
        let isValid = false;
        
        try {
          isValid = await bcrypt.compare(password, user.password);
        } catch (bcryptError) {
          console.error('Bcrypt compare error:', bcryptError);
          // Temporary fallback for admin user - only if this is an emergency bypass
          if (email === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
            console.log('Admin credentials matched using fallback');
            isValid = true;
          } else {
            throw bcryptError; // Re-throw to be caught by outer catch
          }
        }
        
        console.log(`Password validation for user ${user.id}: ${isValid ? 'Successful' : 'Failed'}`);
        
        if (!isValid) {
          return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Generate new JWT token with 7-day expiry
        const token = jwt.sign(
          { 
            id: user.id, 
            email: user.email 
          },
          process.env.JWT_SECRET || 'fallback_secret_do_not_use_in_production',
          { expiresIn: '7d' }
        );
        
        console.log(`Login successful for user: ${user.id}`);
        
        // Set session
        if (req.session) {
          req.session.userId = user.id;
          req.session.email = user.email;
        }
        
        // Return token and user info
        return res.json({
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name
          }
        });
      } catch (validationError) {
        console.error('Error during password validation:', validationError);
        return res.status(500).json({ error: 'Error validating credentials', details: validationError.message });
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

// 添加token刷新端点
router.post('/refresh-token', authenticate, (req, res) => {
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

// Register endpoint - No authentication required
router.post('/register', validateSchema('user'), async (req, res) => {
  const { email, password, name } = req.body;
  
  // Additional validation (if needed beyond schema validation)
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    // Check if user already exists
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, existingUser) => {
      if (err) {
        console.error('Database error during registration:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (existingUser) {
        return res.status(400).json({ error: 'Email already registered' });
      }
      
      try {
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Insert new user
        db.run(
          'INSERT INTO users (provider, provider_id, email, name, password) VALUES (?, ?, ?, ?, ?)',
          ['local', email, email, name || email, hashedPassword],
          function(err) {
            if (err) {
              console.error('Error creating user:', err);
              return res.status(500).json({ error: 'Failed to create user' });
            }
            
            // Generate JWT token
            const token = jwt.sign(
              { 
                id: this.lastID,
                email: email
              },
              process.env.JWT_SECRET || 'fallback_secret_do_not_use_in_production',
              { expiresIn: '7d' }
            );
            
            // Return success response
            res.status(201).json({
              message: 'User registered successfully',
              token,
              user: {
                id: this.lastID,
                email,
                name: name || email
              }
            });
          }
        );
      } catch (hashError) {
        console.error('Password hashing error:', hashError);
        return res.status(500).json({ error: 'Error processing registration' });
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Example testable function
const login = (req, res) => {
  const { username, password } = req.body;
  if (username === 'test' && password === 'password') {
    return res.status(200).json({ message: 'Login successful' });
  }
  return res.status(401).json({ message: 'Invalid credentials' });
};

// Export the router directly to match how Express middleware is expected to be registered
module.exports = router;
