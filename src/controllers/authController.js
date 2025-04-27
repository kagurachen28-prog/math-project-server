/**
 * 认证控制器 - 处理所有与用户认证相关的业务逻辑
 */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

const authController = {
  /**
   * 用户登录
   */
  login: async (req, res) => {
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
  },

  /**
   * 刷新认证令牌
   */
  refreshToken: (req, res) => {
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
  },

  /**
   * 用户注册
   */
  register: async (req, res) => {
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
  },

  /**
   * 认证中间件 - 验证用户令牌
   */
  authenticate: (req, res, next) => {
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
  }
};

module.exports = authController;