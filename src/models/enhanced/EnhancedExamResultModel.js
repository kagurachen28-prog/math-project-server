/**
 * 增强版考试结果模型
 * 
 * 此模型使用直接导入的schema对象进行验证，
 * 并实现标准的CRUD操作。
 */

const BaseModel = require('../BaseModel');
const { examResultSchema } = require('../../data/schema').composite;

class EnhancedExamResultModel extends BaseModel {
  /**
   * 创建考试结果模型实例
   */
  constructor() {
    // 传递表名和schema对象直接给BaseModel
    super('exam_results', examResultSchema);
  }

  /**
   * 根据用户ID查找考试结果
   * 
   * @param {number} userId - 用户ID
   * @param {Object} options - 查询选项
   * @param {number} [options.limit=10] - 返回的最大结果数量
   * @returns {Promise<Array>} 考试结果列表
   */
  async findByUserId(userId, options = { limit: 10 }) {
    // Updated to use new completed_at timestamp field instead of start_time
    return this.findAll('user_id = ? ORDER BY completed_at DESC LIMIT ?', [userId, options.limit]);
  }

  /**
   * 根据考试ID查找结果
   * 
   * @param {number} examId - 考试ID
   * @returns {Promise<Array>} 考试结果列表
   */
  async findByExamId(examId) {
    return this.findAll('exam_id = ? ORDER BY score DESC', [examId]);
  }

  /**
   * 查找用户在特定考试中的结果
   * 
   * @param {number} userId - 用户ID
   * @param {number} examId - 考试ID
   * @returns {Promise<Object|null>} 考试结果或null
   */
  async findByUserAndExam(userId, examId) {
    const results = await this.findAll('user_id = ? AND exam_id = ?', [userId, examId]);
    return results.length > 0 ? results[0] : null;
  }

  /**
   * 获取考试排名
   * 
   * @param {number} examId - 考试ID
   * @param {number} [limit=50] - 返回的最大结果数量
   * @returns {Promise<Array>} 排名结果
   */
  async getExamRankings(examId, limit = 50) {
    return new Promise((resolve, reject) => {
      const db = require('../../data/db');
      const sql = `
        SELECT 
          er.id, 
          er.user_id, 
          u.name as user_name,
          er.exam_id, 
          er.score, 
          er.status,           -- New enum field (in_progress, completed, abandoned)
          er.completed_at,     -- New completion timestamp field
          er.submit_time,      -- New submission timestamp field
          (SELECT COUNT(*) + 1 FROM exam_results er2 
           WHERE er2.exam_id = er.exam_id AND er2.score > er.score) as rank
        FROM 
          exam_results er
        JOIN 
          users u ON er.user_id = u.id
        WHERE 
          er.exam_id = ? AND er.status = 'completed'  -- Use new status enum instead of boolean
        ORDER BY 
          er.score DESC
        LIMIT ?
      `;
      
      db.all(sql, [examId, limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * 创建新的考试结果记录
   * 
   * @param {Object} resultData - 考试结果数据
   * @returns {Promise<Object>} 创建的考试结果
   */
  async createResult(resultData) {
    // Default status to in_progress for new exam attempts
    if (!resultData.status) {
      resultData.status = 'in_progress';
    }
    
    return this.create(resultData);
  }

  /**
   * 完成考试并记录成绩
   * 
   * @param {number} resultId - 考试结果ID
   * @param {number} score - 考试得分
   * @param {Array} [problemResults] - 各题目得分详情
   * @returns {Promise<Object>} 更新后的考试结果
   */
  async completeExam(resultId, score, problemResults = []) {
    const result = await this.findById(resultId);
    if (!result) {
      throw new Error(`考试结果ID ${resultId} 不存在`);
    }
    
    const updateData = {
      ...result,
      score,
      status: 'completed',                    // Mark as completed
      submit_time: new Date().toISOString()   // Record submission time
    };
    
    // 如果提供了问题结果详情，将其存储在metadata中
    if (problemResults && problemResults.length > 0) {
      updateData.metadata = updateData.metadata || {};
      updateData.metadata.problem_results = problemResults;
    }
    
    return this.update(resultId, updateData);
  }

  /**
   * 获取用户最近的考试结果
   * 
   * @param {number} userId - 用户ID
   * @param {number} [limit=5] - 返回结果数量
   * @returns {Promise<Array>} 考试结果列表
   */
  async getRecentResults(userId, limit = 5) {
    return new Promise((resolve, reject) => {
      const db = require('../../data/db');
      const sql = `
        SELECT 
          er.*, 
          e.title as exam_title,
          e.difficulty as exam_difficulty
        FROM 
          exam_results er
        JOIN 
          exams e ON er.exam_id = e.id
        WHERE 
          er.user_id = ?
        ORDER BY 
          er.completed_at DESC  -- Order by completion time instead of start_time
        LIMIT ?
      `;
      
      db.all(sql, [userId, limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * 获取用户在特定时间段内的成绩统计
   * 
   * @param {number} userId - 用户ID
   * @param {string} [startDate] - 开始日期 (ISO格式)
   * @param {string} [endDate] - 结束日期 (ISO格式)
   * @returns {Promise<Object>} 成绩统计数据
   */
  async getUserStatistics(userId, startDate, endDate) {
    return new Promise((resolve, reject) => {
      const db = require('../../data/db');
      
      // Filter for completed exams using new status enum
      let whereClause = 'er.user_id = ? AND er.status = \'completed\'';
      const params = [userId];
      
      if (startDate) {
        whereClause += ' AND er.completed_at >= ?';
        params.push(startDate);
      }
      
      if (endDate) {
        whereClause += ' AND er.completed_at <= ?';
        params.push(endDate);
      }
      
      const sql = `
        SELECT 
          COUNT(*) as total_exams,
          AVG(er.score) as average_score,
          MAX(er.score) as highest_score,
          MIN(er.score) as lowest_score,
          SUM(CASE WHEN er.score >= e.pass_score THEN 1 ELSE 0 END) as passed_exams
        FROM 
          exam_results er
        JOIN 
          exams e ON er.exam_id = e.id
        WHERE 
          ${whereClause}
      `;
      
      db.get(sql, params, (err, stats) => {
        if (err) {
          reject(err);
        } else {
          // 获取考试科目分布
          const topicSql = `
            SELECT 
              e.topic, 
              COUNT(*) as count,
              AVG(er.score) as average_score
            FROM 
              exam_results er
            JOIN 
              exams e ON er.exam_id = e.id
            WHERE 
              ${whereClause}
            GROUP BY 
              e.topic
          `;
          
          db.all(topicSql, params, (err, topicStats) => {
            if (err) {
              reject(err);
            } else {
              resolve({
                ...stats,
                topic_distribution: topicStats || []
              });
            }
          });
        }
      });
    });
  }
}

// 导出单例实例
module.exports = new EnhancedExamResultModel();