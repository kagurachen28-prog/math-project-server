/**
 * 认证控制器 - 处理用户认证相关请求
 */
const authService = require('../services/authService');
const UserModel = require('../models/UserModel');
const jwt = require('jsonwebtoken');

/**
 * 认证控制器 - 处理用户登录、注册和令牌刷新等
 */
const authController = {
  /**
   * 用户登录
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async login(req, res) {
    const { email, username, password } = req.body;
    
    // 支持邮箱或用户名登录
    const identifier = email || username;
    
    if (!identifier || !password) {
      return res.status(400).json({ success: false, error: '用户名/邮箱和密码必须提供' });
    }
    
    try {
      const result = await authService.validateCredentials(identifier, password);
      console.log('Login successful for:', identifier);
      console.log('User data being sent:', result.user);
      console.log('User roles:', result.user.roles);
      
      // Return success response with the expected format
      res.json({
        success: true,
        token: result.token,
        user: result.user
      });
    } catch (error) {
      console.error('登录错误:', error);
      console.error('Error stack:', error.stack);
      
      // 根据错误类型返回适当的状态码和消息
      if (error.message === 'Invalid credentials') {
        return res.status(401).json({ success: false, error: '邮箱或密码不正确' });
      } else if (error.message === 'Account requires password setup') {
        return res.status(401).json({ 
          success: false,
          error: '该账号需要设置密码', 
          requirePasswordSetup: true,
          userId: error.userId || null 
        });
      } else {
        return res.status(500).json({ success: false, error: '服务器内部错误', details: error.message });
      }
    }
  },

  /**
   * 用户注册
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async register(req, res) {
    const { email, password, username, name } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: '邮箱和密码必须提供' });
    }
    
    try {
      const result = await authService.registerUser(email, password, username, name);
      res.status(201).json(result);
    } catch (error) {
      console.error('注册错误:', error);
      
      if (error.message === 'Email already registered') {
        return res.status(409).json({ error: '该邮箱已注册' });
      } else if (error.message === 'Username already taken') {
        return res.status(409).json({ error: '该用户名已被占用' });
      } else {
        return res.status(500).json({ error: '服务器内部错误' });
      }
    }
  },

  /**
   * 认证中间件 - 验证用户令牌并在请求中添加用户信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   * @param {Function} next - 下一个中间件函数
   */
  authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: '未提供令牌' });
    }
    
    const token = authHeader.split(' ')[1];
    
    try {
      const decoded = authService.verifyToken(token);
      
      // 将用户信息添加到请求对象中
      req.user = decoded;
      
      // 继续下一个中间件或路由处理函数
      next();
    } catch (error) {
      console.error('认证错误:', error);
      return res.status(401).json({ error: '无效或已过期的令牌' });
    }
  },

  /**
   * 刷新认证令牌
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async refreshToken(req, res) {
    const { userId, email } = req.user;
    
    if (!userId || !email) {
      return res.status(400).json({ error: '无效的用户信息' });
    }
    
    try {
      // 生成新的令牌
      const token = authService.generateToken(userId, email);
      
      res.json({ token });
    } catch (error) {
      console.error('刷新令牌错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 验证令牌
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async verifyToken(req, res) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: '未提供令牌' });
    }
    
    const token = authHeader.split(' ')[1];
    
    try {
      const decoded = authService.verifyToken(token);
      res.json({ valid: true, user: decoded });
    } catch (error) {
      console.error('令牌验证错误:', error);
      res.status(401).json({ valid: false, error: '无效或已过期的令牌' });
    }
  },

  /**
   * 为无密码账号设置初始密码
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async setupPassword(req, res) {
    const { userId, password } = req.body;
    
    if (!userId || !password) {
      return res.status(400).json({ error: '用户ID和密码必须提供' });
    }
    
    try {
      // 获取用户
      const user = await UserModel.getUserById(userId);
      
      if (!user) {
        return res.status(404).json({ error: '用户不存在' });
      }
      
      // 验证用户是否需要设置密码
      if (!UserModel.needsPasswordSetup(user)) {
        return res.status(400).json({ error: '该用户已设置密码' });
      }
      
      // 设置密码
      await UserModel.setInitialPassword(userId, password);
      
      // 生成令牌
      const token = this.generateToken(user.id, user.email);
      
      // 返回成功响应
      return res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.username
        }
      });
    } catch (error) {
      console.error('密码设置错误:', error);
      return res.status(500).json({ error: '服务器内部错误' });
    }
  },
};

module.exports = authController;