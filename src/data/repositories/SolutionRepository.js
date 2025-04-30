/**
 * 解答数据仓库类
 * 处理与解答相关的所有数据库操作
 */
const BaseRepository = require('./BaseRepository');

class SolutionRepository extends BaseRepository {
  /**
   * 根据问题ID获取解答
   * @param {number} problemId - 问题ID
   * @returns {Promise<Array>} - 解答列表
   */
  async getSolutionsByProblemId(problemId) {
    const sql = `
      SELECT s.*, u.username as author_name
      FROM solutions s
      LEFT JOIN users u ON s.user_id = u.id
      WHERE s.problem_id = ?
      ORDER BY s.votes DESC, s.created_at DESC
    `;
    return this.all(sql, [problemId]);
  }

  /**
   * 根据ID获取解答
   * @param {number} solutionId - 解答ID
   * @returns {Promise<Object>} - 解答对象
   */
  async getSolutionById(solutionId) {
    const sql = `
      SELECT s.*, u.username as author_name, p.content as problem_content
      FROM solutions s
      LEFT JOIN users u ON s.user_id = u.id
      LEFT JOIN problems p ON s.problem_id = p.id
      WHERE s.id = ?
    `;
    return this.get(sql, [solutionId]);
  }

  /**
   * 创建解答
   * @param {Object} solutionData - 解答数据
   * @returns {Promise<Object>} - 创建结果
   */
  async createSolution(solutionData) {
    const {
      problem_id,
      user_id,
      content,
      solution_type = 'text',
      is_official = 0
    } = solutionData;

    const sql = `
      INSERT INTO solutions (
        problem_id, user_id, content, solution_type, 
        is_official, votes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 0, datetime('now'), datetime('now'))
    `;

    const params = [
      problem_id,
      user_id,
      content,
      solution_type,
      is_official
    ];

    return this.run(sql, params);
  }

  /**
   * 更新解答
   * @param {number} solutionId - 解答ID
   * @param {Object} solutionData - 解答数据
   * @returns {Promise<Object>} - 更新结果
   */
  async updateSolution(solutionId, solutionData) {
    const allowedFields = [
      'content', 'solution_type', 'is_official', 'votes'
    ];

    // 构建更新SQL
    const updateFields = [];
    const params = [];

    for (const field of allowedFields) {
      if (field in solutionData) {
        updateFields.push(`${field} = ?`);
        params.push(solutionData[field]);
      }
    }

    if (updateFields.length === 0) {
      return { changes: 0 };
    }

    // 添加更新时间
    updateFields.push('updated_at = datetime("now")');

    const sql = `UPDATE solutions SET ${updateFields.join(', ')} WHERE id = ?`;
    params.push(solutionId);

    return this.run(sql, params);
  }

  /**
   * 删除解答
   * @param {number} solutionId - 解答ID
   * @returns {Promise<Object>} - 删除结果
   */
  async deleteSolution(solutionId) {
    const sql = `DELETE FROM solutions WHERE id = ?`;
    return this.run(sql, [solutionId]);
  }

  /**
   * 获取用户的解答列表
   * @param {number} userId - 用户ID
   * @param {Object} options - 分页选项
   * @returns {Promise<Object>} - 解答列表和总数
   */
  async getUserSolutions(userId, options = {}) {
    const {
      page = 1,
      pageSize = 20
    } = options;

    const sql = `
      SELECT s.*, p.content as problem_content, e.title as exam_title
      FROM solutions s
      LEFT JOIN problems p ON s.problem_id = p.id
      LEFT JOIN exams e ON p.exam_id = e.id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const offset = (page - 1) * pageSize;
    const params = [userId, pageSize, offset];

    // 构建计数查询
    const countSql = `
      SELECT COUNT(*) as total
      FROM solutions
      WHERE user_id = ?
    `;

    // 执行查询
    const [solutions, countResult] = await Promise.all([
      this.all(sql, params),
      this.get(countSql, [userId])
    ]);

    return {
      solutions,
      total: countResult.total,
      page,
      pageSize,
      totalPages: Math.ceil(countResult.total / pageSize)
    };
  }

  /**
   * 为解答投票
   * @param {number} solutionId - 解答ID
   * @param {number} increment - 投票增量 (+1 或 -1)
   * @returns {Promise<Object>} - 更新结果
   */
  async voteSolution(solutionId, increment) {
    const sql = `
      UPDATE solutions 
      SET votes = votes + ?, updated_at = datetime('now')
      WHERE id = ?
    `;
    return this.run(sql, [increment, solutionId]);
  }
}

module.exports = new SolutionRepository();