/**
 * 认证服务 - 处理用户认证的核心业务逻辑
 */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

/**
 * 认证服务类 - 提供用户认证相关的业务逻辑服务
 */
class AuthService {
  /**
   * 验证用户凭证
   * @param {string} email - 用户邮箱
   * @param {string} password - 用户密码
   * @returns {Promise<Object>} 含有用户信息和token的对象，验证失败则抛出错误
   */
  async validateCredentials(email, password) {
    return new Promise((resolve, reject) => {
      // 查询用户
      db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
        if (err) {
          console.error('Database error during login:', err);
          return reject(new Error('Database error'));
        }
        
        if (!user) {
          return reject(new Error('Invalid credentials'));
        }
        
        // 检查密码是否存在
        if (!user.password) {
          console.error(`User ${user.id} has no password set`);
          return reject(new Error('Account requires password setup'));
        }
        
        try {
          // 验证密码
          let isValid = false;
          
          try {
            isValid = await bcrypt.compare(password, user.password);
          } catch (bcryptError) {
            console.error('Bcrypt compare error:', bcryptError);
            // 临时管理员验证（紧急情况下的后备方案）
            if (email === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
              console.log('Admin credentials matched using fallback');
              isValid = true;
            } else {
              throw bcryptError; 
            }
          }
          
          if (!isValid) {
            return reject(new Error('Invalid credentials'));
          }
          
          // 生成JWT令牌
          const token = this.generateToken(user.id, user.email);
          
          // 返回用户信息和令牌
          resolve({
            token,
            user: {
              id: user.id,
              email: user.email,
              name: user.name
            }
          });
        } catch (validationError) {
          console.error('Error during password validation:', validationError);
          reject(new Error('Error validating credentials'));
        }
      });
    });
  }

  /**
   * 生成JWT令牌
   * @param {number} userId - 用户ID
   * @param {string} email - 用户邮箱
   * @param {string} expiresIn - 过期时间，默认7天
   * @returns {string} JWT令牌
   */
  generateToken(userId, email, expiresIn = '7d') {
    return jwt.sign(
      { 
        id: userId, 
        email: email 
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
   * @param {string} name - 用户名(可选)
   * @returns {Promise<Object>} 含有新用户信息和token的对象
   */
  async registerUser(email, password, name) {
    return new Promise((resolve, reject) => {
      // 检查用户是否已存在
      db.get('SELECT * FROM users WHERE email = ?', [email], async (err, existingUser) => {
        if (err) {
          console.error('Database error during registration:', err);
          return reject(new Error('Database error'));
        }
        
        if (existingUser) {
          return reject(new Error('Email already registered'));
        }
        
        try {
          // 密码哈希
          const hashedPassword = await bcrypt.hash(password, 10);
          
          // 插入新用户
          db.run(
            'INSERT INTO users (provider, provider_id, email, name, password) VALUES (?, ?, ?, ?, ?)',
            ['local', email, email, name || email, hashedPassword],
            function(err) {
              if (err) {
                console.error('Error creating user:', err);
                return reject(new Error('Failed to create user'));
              }
              
              // 生成JWT令牌
              const token = this.generateToken(this.lastID, email);
              
              // 返回成功响应
              resolve({
                token,
                user: {
                  id: this.lastID,
                  email,
                  name: name || email
                }
              });
            }.bind(this)
          );
        } catch (hashError) {
          console.error('Password hashing error:', hashError);
          reject(new Error('Error processing registration'));
        }
      });
    });
  }
}

module.exports = new AuthService();