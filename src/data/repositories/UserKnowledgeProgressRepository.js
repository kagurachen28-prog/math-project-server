/**
 * 用户知识点进度数据仓库
 * 处理用户知识点学习进度的所有数据库操作
 */
const BaseRepository = require('./BaseRepository');

class UserKnowledgeProgressRepository extends BaseRepository {
  /**
   * 获取用户的知识点学习进度
   * @param {number} userId - 用户ID
   * @returns {Promise<Array>} - 用户的知识点进度数组
   */
  async getUserKnowledgeProgress(userId) {
    const query = `
      SELECT ukp.*, kp.category_key, kp.subcategory_key, kp.title
      FROM user_knowledge_progress ukp
      JOIN knowledge_points kp ON ukp.knowledge_point_id = kp.id
      WHERE ukp.user_id = ?
      ORDER BY kp.category_key, kp.subcategory_key, ukp.updated_at DESC
    `;
    
    return this.all(query, [userId]);
  }

  /**
   * 获取用户知识点学习统计
   * @param {number} userId - 用户ID
   * @returns {Promise<Object>} - 用户的知识点学习统计
   */
  async getUserKnowledgeStatistics(userId) {
    // 获取总知识点数量
    const totalQuery = `SELECT COUNT(*) as total FROM knowledge_points`;
    const total = await this.get(totalQuery);
    
    // 获取用户已学习的知识点数量
    const studiedQuery = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'mastered' THEN 1 ELSE 0 END) as mastered,
        SUM(CASE WHEN status = 'learning' THEN 1 ELSE 0 END) as learning,
        SUM(CASE WHEN status = 'to_learn' THEN 1 ELSE 0 END) as to_learn
      FROM user_knowledge_progress
      WHERE user_id = ?
    `;
    
    const progress = await this.get(studiedQuery, [userId]);
    
    // 按分类统计进度
    const categoryQuery = `
      SELECT 
        kp.category_key,
        COUNT(*) as total,
        SUM(CASE WHEN ukp.status = 'mastered' THEN 1 ELSE 0 END) as mastered,
        SUM(CASE WHEN ukp.status = 'learning' THEN 1 ELSE 0 END) as learning,
        SUM(CASE WHEN ukp.status = 'to_learn' THEN 1 ELSE 0 END) as to_learn
      FROM user_knowledge_progress ukp
      JOIN knowledge_points kp ON ukp.knowledge_point_id = kp.id
      WHERE ukp.user_id = ?
      GROUP BY kp.category_key
    `;
    
    const byCategory = await this.all(categoryQuery, [userId]);
    
    return {
      totalKnowledgePoints: total.total,
      progress: {
        total: progress.total || 0,
        mastered: progress.mastered || 0,
        learning: progress.learning || 0,
        to_learn: progress.to_learn || 0,
        not_started: total.total - (progress.total || 0)
      },
      byCategory
    };
  }

  /**
   * 更新用户的知识点学习进度
   * @param {number} userId - 用户ID
   * @param {number} knowledgePointId - 知识点ID
   * @param {string} status - 学习状态
   * @param {number|null} proficiencyLevel - 熟练度级别
   * @returns {Promise<Object>} - 更新结果
   */
  async updateKnowledgeProgress(userId, knowledgePointId, status, proficiencyLevel = null) {
    // 检查是否已存在记录
    const existingQuery = `
      SELECT * FROM user_knowledge_progress
      WHERE user_id = ? AND knowledge_point_id = ?
    `;
    
    const existingRecord = await this.get(existingQuery, [userId, knowledgePointId]);
    
    if (existingRecord) {
      // 更新现有记录
      const updateQuery = `
        UPDATE user_knowledge_progress
        SET status = ?, proficiency_level = ?, updated_at = datetime('now')
        WHERE user_id = ? AND knowledge_point_id = ?
      `;
      
      await this.run(updateQuery, [status, proficiencyLevel, userId, knowledgePointId]);
      
      return {
        userId,
        knowledgePointId,
        status,
        proficiencyLevel,
        updated: true
      };
    } else {
      // 创建新记录
      const insertQuery = `
        INSERT INTO user_knowledge_progress
        (user_id, knowledge_point_id, status, proficiency_level, created_at, updated_at)
        VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))
      `;
      
      await this.run(insertQuery, [userId, knowledgePointId, status, proficiencyLevel]);
      
      return {
        userId,
        knowledgePointId,
        status,
        proficiencyLevel,
        created: true
      };
    }
  }

  /**
   * 批量更新用户的知识点学习进度
   * @param {number} userId - 用户ID
   * @param {Array} items - 要更新的项目数组
   * @returns {Promise<number>} - 更新的记录数
   */
  async batchUpdateKnowledgeProgress(userId, items) {
    // 使用事务进行批量更新
    return this.transaction(async () => {
      let updateCount = 0;
      
      for (const item of items) {
        const { knowledge_point_id, status, proficiency_level } = item;
        
        // 使用单个更新方法更新每个项目
        await this.updateKnowledgeProgress(
          userId,
          knowledge_point_id,
          status,
          proficiency_level
        );
        
        updateCount++;
      }
      
      return updateCount;
    });
  }
}

module.exports = new UserKnowledgeProgressRepository();