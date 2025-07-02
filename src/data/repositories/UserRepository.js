/**
 * 用户数据仓库类
 * 处理与用户相关的所有数据库操作
 */
const BaseRepository = require('./BaseRepository');

class UserRepository extends BaseRepository {
  /**
   * 根据ID获取用户
   * @param {number} userId - 用户ID
   * @returns {Promise<Object>} - 用户对象
   */
  async getUserById(userId) {
    const sql = `SELECT id, username, email, role, created_at, updated_at FROM users WHERE id = ?`;
    return this.get(sql, [userId]);
  }

  /**
   * 根据用户名获取用户
   * @param {string} username - 用户名
   * @returns {Promise<Object>} - 用户对象（包含密码哈希）
   */
  async getUserByUsername(username) {
    const sql = `SELECT * FROM users WHERE username = ?`;
    return this.get(sql, [username]);
  }

  /**
   * 根据Email获取用户
   * @param {string} email - 电子邮件
   * @returns {Promise<Object>} - 用户对象
   */
  async getUserByEmail(email) {
    const sql = `SELECT * FROM users WHERE email = ?`;
    return this.get(sql, [email]);
  }

  /**
   * 创建新用户
   * @param {Object} userData - 用户数据
   * @returns {Promise<Object>} - 创建结果
   */
  async createUser(userData) {
    const {
      provider = 'local',
      provider_id,
      name,
      username,
      email,
      password,
      is_admin = false
    } = userData;

    const sql = `
      INSERT INTO users (
        provider, provider_id, name, username, email, password, is_admin, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `;

    const params = [
      provider, 
      provider_id || email, 
      name || username || email, 
      username,
      email, 
      password, 
      is_admin ? 1 : 0
    ];
    return this.run(sql, params);
  }

  /**
   * 更新用户信息
   * @param {number} userId - 用户ID
   * @param {Object} userData - 用户数据
   * @returns {Promise<Object>} - 更新结果
   */
  async updateUser(userId, userData) {
    const allowedFields = ['name', 'username', 'email', 'password', 'is_admin'];

    // 构建更新SQL
    const updateFields = [];
    const params = [];

    for (const field of allowedFields) {
      if (field in userData) {
        updateFields.push(`${field} = ?`);
        params.push(userData[field]);
      }
    }

    if (updateFields.length === 0) {
      return { changes: 0 };
    }

    // 添加更新时间
    updateFields.push('updated_at = datetime("now")');

    const sql = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
    params.push(userId);

    return this.run(sql, params);
  }

  /**
   * 获取用户列表
   * @param {Object} options - 查询选项
   * @param {number} options.page - 页码
   * @param {number} options.pageSize - 每页数量
   * @param {string} options.role - 按角色筛选
   * @returns {Promise<Object>} - 用户列表和总数
   */
  async getUsers(options = {}) {
    const {
      page = 1,
      pageSize = 20,
      role
    } = options;

    let whereClause = '';
    const params = [];

    if (role) {
      whereClause = 'WHERE role = ?';
      params.push(role);
    }

    const sql = `
      SELECT id, username, email, role, created_at, updated_at 
      FROM users 
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `;

    const offset = (page - 1) * pageSize;
    params.push(pageSize, offset);

    // 构建计数查询
    const countSql = `
      SELECT COUNT(*) as total
      FROM users
      ${whereClause}
    `;

    // 执行查询
    const [users, countResult] = await Promise.all([
      this.all(sql, params),
      this.get(countSql, role ? [role] : [])
    ]);

    return {
      users,
      total: countResult.total,
      page,
      pageSize,
      totalPages: Math.ceil(countResult.total / pageSize)
    };
  }

  /**
   * 删除用户
   * @param {number} userId - 用户ID
   * @returns {Promise<Object>} - 删除结果
   */
  async deleteUser(userId) {
    const sql = `DELETE FROM users WHERE id = ?`;
    return this.run(sql, [userId]);
  }

  /**
   * 获取用户总数
   * @returns {Promise<number>} - 用户总数
   */
  async getTotalUserCount() {
    const result = await this.get('SELECT COUNT(*) as count FROM users');
    return result ? result.count : 0;
  }

  /**
   * Get user roles from user_roles table
   * @param {number} userId - User ID
   * @returns {Promise<Array>} Array of role objects
   */
  async getUserRoles(userId) {
    const sql = 'SELECT role_name FROM user_roles WHERE user_id = ?';
    try {
      const roles = await this.all(sql, [userId]);
      return roles || [];
    } catch (error) {
      console.error('Error getting user roles:', error);
      return [];
    }
  }
}

module.exports = new UserRepository();