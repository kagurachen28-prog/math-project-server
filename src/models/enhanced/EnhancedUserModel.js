/**
 * 增强版用户模型
 * 
 * 此模型使用直接导入的schema对象进行验证，
 * 并实现标准的CRUD操作。
 */

const BaseModel = require('../BaseModel');
const { userSchema } = require('../../data/schema').base;
const bcrypt = require('bcrypt');

class EnhancedUserModel extends BaseModel {
  /**
   * 创建用户模型实例
   */
  constructor() {
    // 传递表名和schema对象直接给BaseModel
    super('users', userSchema);
  }

  /**
   * 创建新用户（带密码哈希处理）
   * 
   * @param {Object} userData - 用户数据
   * @param {string} [userData.plainPassword] - 明文密码（如果提供）
   * @returns {Promise<Object>} 创建的用户
   */
  async createUser(userData) {
    // 处理密码哈希
    if (userData.plainPassword) {
      userData.password = await this._hashPassword(userData.plainPassword);
      delete userData.plainPassword;
    }
    
    // 使用BaseModel实现的create方法（带验证）
    return this.create(userData);
  }

  /**
   * 更新用户信息
   * 
   * @param {number} id - 用户ID
   * @param {Object} userData - 要更新的用户数据
   * @returns {Promise<Object>} 更新后的用户
   */
  async updateUser(id, userData) {
    // 处理密码哈希
    if (userData.plainPassword) {
      userData.password = await this._hashPassword(userData.plainPassword);
      delete userData.plainPassword;
    }
    
    // 使用BaseModel实现的update方法（带验证）
    return this.update(id, userData);
  }

  /**
   * 根据电子邮件查找用户
   * 
   * @param {string} email - 用户电子邮件
   * @returns {Promise<Object|null>} 用户对象或null
   */
  async findByEmail(email) {
    return this.findAll('email = ?', [email]).then(results => results[0] || null);
  }

  /**
   * 验证用户密码
   * 
   * @param {string} plainPassword - 明文密码
   * @param {string} hashedPassword - 存储的密码哈希
   * @returns {Promise<boolean>} 密码是否匹配
   */
  async verifyPassword(plainPassword, hashedPassword) {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * 查找用户时排除敏感字段
   * 
   * @param {number} id - 用户ID
   * @returns {Promise<Object|null>} 不包含敏感信息的用户对象
   */
  async findByIdSafe(id) {
    const user = await this.findById(id);
    if (user) {
      // 移除敏感字段
      delete user.password;
    }
    return user;
  }

  /**
   * 获取所有用户（分页）
   * 
   * @param {Object} options - 查询选项
   * @param {number} [options.page=1] - 页码
   * @param {number} [options.pageSize=20] - 每页数量
   * @param {string} [options.sortBy='created_at'] - 排序字段
   * @param {string} [options.sortDir='desc'] - 排序方向
   * @returns {Promise<Object>} 分页结果
   */
  async getAllUsers(options = {}) {
    const {
      page = 1,
      pageSize = 20,
      sortBy = 'created_at',
      sortDir = 'desc'
    } = options;
    
    // 安全的排序字段列表
    const allowedSortFields = ['id', 'name', 'email', 'created_at', 'last_login_at'];
    const actualSortField = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    
    // 计算偏移量
    const offset = (page - 1) * pageSize;
    
    // 查询用户，手动构建SQL以支持分页和排序
    return new Promise((resolve, reject) => {
      const db = require('../../data/db');
      
      // 计算总数
      db.get('SELECT COUNT(*) as total FROM users', [], (err, countResult) => {
        if (err) return reject(err);
        
        const total = countResult.total;
        const totalPages = Math.ceil(total / pageSize);
        
        // 查询分页数据
        const sql = `
          SELECT id, provider, email, name, role, created_at, last_login_at, account_status 
          FROM users 
          ORDER BY ${actualSortField} ${sortDir === 'asc' ? 'ASC' : 'DESC'}
          LIMIT ? OFFSET ?
        `;
        
        db.all(sql, [pageSize, offset], (err, users) => {
          if (err) return reject(err);
          
          resolve({
            users,
            pagination: {
              total,
              page,
              pageSize,
              totalPages
            }
          });
        });
      });
    });
  }

  /**
   * 哈希处理密码
   * 
   * @private
   * @param {string} plainPassword - 明文密码
   * @returns {Promise<string>} 密码哈希
   */
  async _hashPassword(plainPassword) {
    return bcrypt.hash(plainPassword, 10);
  }
}

// 导出单例实例
module.exports = new EnhancedUserModel();