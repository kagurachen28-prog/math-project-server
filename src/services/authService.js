/**
 * 认证服务 - 处理用户认证的核心业务逻辑
 */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const UserModel = require('../models/UserModel');

/**
 * 认证服务类 - 提供用户认证相关的业务逻辑服务
 */
class AuthService {
  /**
   * 验证用户凭证
   * @param {string} identifier - 用户邮箱或用户名
   * @param {string} password - 用户密码
   * @returns {Promise<Object>} 含有用户信息和token的对象，验证失败则抛出错误
   */
  async validateCredentials(identifier, password) {
    try {
      // 查询用户 - 支持邮箱或用户名登录
      const user = await UserModel.getUserByUsernameOrEmail(identifier);
      
      if (!user) {
        throw new Error('Invalid credentials');
      }
      
      // 检查密码是否设置
      if (UserModel.needsPasswordSetup(user)) {
        console.error(`User ${user.id} has no password set`);
        const error = new Error('Account requires password setup');
        error.requirePasswordSetup = true;
        error.userId = user.id;
        throw error;
      }
      
      // 验证密码
      let isValid = false;
      
      try {
        // Use the 'password' field instead of 'password_hash' to match the database schema
        isValid = await UserModel.verifyPassword(password, user.password);
      } catch (bcryptError) {
        console.error('Bcrypt compare error:', bcryptError);
        // 临时管理员验证（紧急情况下的后备方案）
        if (identifier === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
          console.log('Admin credentials matched using fallback');
          isValid = true;
        } else {
          throw bcryptError; 
        }
      }
      
      if (!isValid) {
        throw new Error('Invalid credentials');
      }
      
      // 生成JWT令牌 - include admin status in token
      const token = this.generateToken(user.id, user.email, user.is_admin);
      
      // 返回用户信息和令牌
      return {
        token,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          name: user.name || user.username,
          // Use is_admin field to determine admin role
          roles: user.is_admin ? ['admin'] : ['student']
        }
      };
    } catch (error) {
      console.error('Error during user validation:', error);
      throw error;
    }
  }

  /**
   * 生成JWT令牌
   * @param {number} userId - 用户ID
   * @param {string} email - 用户邮箱
   * @param {boolean} isAdmin - 是否是管理员
   * @param {string} expiresIn - 过期时间，默认7天
   * @returns {string} JWT令牌
   */
  generateToken(userId, email, isAdmin = false, expiresIn = '7d') {
    return jwt.sign(
      { 
        id: userId, 
        email: email,
        is_admin: isAdmin,
        roles: isAdmin ? ['admin'] : ['student']
      },
      process.env.JWT_SECRET || 'fallback_secret_do_not_use_in_production',
      { expiresIn }
    );
  }

  /**
   * 验证JWT令牌
   * @param {string} token - JWT令牌
   * @returns {Object} 令牌包含的数据
   * @throws {Error} 令牌无效或已过期时抛出错误
   */
  verifyToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_do_not_use_in_production');
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * 注册新用户
   * @param {string} email - 用户邮箱
   * @param {string} password - 用户密码
   * @param {string} username - 用户名(可选)
   * @param {string} name - 显示名称(可选)
   * @returns {Promise<Object>} 含有新用户信息和token的对象
   */
  async registerUser(email, password, username, name) {
    try {
      // 检查用户是否已存在
      const existingUserByEmail = await UserModel.getUserByEmail(email);
      if (existingUserByEmail) {
        throw new Error('Email already registered');
      }
      
      // 检查用户名是否已存在
      if (username) {
        const existingUserByUsername = await UserModel.getUserByUsername(username);
        if (existingUserByUsername) {
          throw new Error('Username already taken');
        }
      }
      
      // 密码哈希
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // 创建用户数据对象
      const userData = {
        name: name || username || email,
        username: username || email.split('@')[0], // Use email prefix as username if not provided
        email: email,
        password: hashedPassword, // Using 'password' field to match the database schema
        provider: 'local', // Assuming these are required fields based on the schema
        provider_id: email // Using email as the provider_id for local accounts
      };
      
      // 插入新用户
      const result = await UserModel.createUser(userData);
      const userId = result.lastID;
      
      // 生成JWT令牌 - new users are not admin by default
      const token = this.generateToken(userId, email, false);
      
      // 返回成功响应
      return {
        token,
        user: {
          id: userId,
          email,
          username: username || email.split('@')[0],
          name: name || username || email,
          roles: ['student']
        }
      };
    } catch (error) {
      console.error('Error during user registration:', error);
      throw error;
    }
  }
}

module.exports = new AuthService();