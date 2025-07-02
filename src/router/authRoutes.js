const express = require('express');
const router = express.Router();
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const AppleStrategy = require('passport-apple');
const WeChatStrategy = require('passport-wechat').Strategy;
const bcrypt = require('bcrypt');
const { validateSchema } = require('../middleware/schemaValidation');
const authController = require('../controllers/authController');
const UserModel = require('../models/UserModel');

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

passport.deserializeUser(async (id, done) => {
  try {
    const user = await UserModel.getUserById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// Local strategy configuration
passport.use(new LocalStrategy(
  {
    usernameField: 'email',
    passwordField: 'password'
  },
  async (email, password, done) => {
    try {
      const user = await UserModel.getUserByEmail(email);
      if (!user) return done(null, false, { message: 'Incorrect email.' });
      
      const isMatch = await UserModel.verifyPassword(password, user.password_hash);
      if (!isMatch) return done(null, false, { message: 'Incorrect password.' });
      
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }
));

// 确保在Passport配置之前运行用户初始化
// Initialize users table with admin if it doesn't exist already
const initializeUserTable = async () => {
  try {
    // 检查users表是否存在，如果不存在则抛出异常，让BaseRepository创建
    const userCount = await UserModel.getTotalUserCount();
    
    if (userCount === 0) {
      console.log('No users found in database. Use the admin-tools.js script to create an administrator.');
      console.log('Example: node admin-tools.js create-admin <email> <password>');
    }
  } catch (err) {
    console.error('Error initializing users table:', err);
  }
};

// 调用初始化函数
initializeUserTable();

// Basic Auth login endpoint
router.post('/login', authController.login);

// Password setup endpoint for accounts without passwords
router.post('/setup-password', authController.setupPassword);

// 添加token刷新端点
router.post('/refresh-token', authController.authenticate, authController.refreshToken);

// Register endpoint - No authentication required
router.post('/register', validateSchema('user'), authController.register);

// Logout endpoint
router.post('/logout', (req, res) => {
  res.json({ message: 'Logged out successfully' });
});

// Change password endpoint
router.post('/change-password', authController.authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    
    // Get user from database
    const user = await UserModel.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Verify current password
    const isValidPassword = await UserModel.verifyPassword(currentPassword, user.password);
    if (!isValidPassword) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    
    // Update password
    const hashedNewPassword = await require('bcrypt').hash(newPassword, 10);
    await UserModel.updateUser(userId, { password: hashedNewPassword });
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 将认证中间件输出，以便其他路由能使用
module.exports.authenticate = authController.authenticate;

// Export the router directly to match how Express middleware is expected to be registered
module.exports = router;
