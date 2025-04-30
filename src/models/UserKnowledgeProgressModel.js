/**
 * 用户知识点进度模型
 * 提供用户知识点学习进度的业务逻辑层
 */
const { UserKnowledgeProgressRepository } = require('../data/repositories');

class UserKnowledgeProgressModel {
  /**
   * 获取用户的知识点学习进度
   * @param {number} userId - 用户ID
   * @returns {Promise<Array>} - 用户的知识点进度数组
   */
  static async getUserKnowledgeProgress(userId) {
    return UserKnowledgeProgressRepository.getUserKnowledgeProgress(userId);
  }

  /**
   * 获取用户知识点学习统计
   * @param {number} userId - 用户ID
   * @returns {Promise<Object>} - 用户的知识点学习统计
   */
  static async getUserKnowledgeStatistics(userId) {
    return UserKnowledgeProgressRepository.getUserKnowledgeStatistics(userId);
  }

  /**
   * 更新用户的知识点学习进度
   * @param {number} userId - 用户ID
   * @param {number} knowledgePointId - 知识点ID
   * @param {string} status - 学习状态
   * @param {number|null} proficiencyLevel - 熟练度级别
   * @returns {Promise<Object>} - 更新结果
   */
  static async updateKnowledgeProgress(userId, knowledgePointId, status, proficiencyLevel = null) {
    return UserKnowledgeProgressRepository.updateKnowledgeProgress(
      userId,
      knowledgePointId,
      status,
      proficiencyLevel
    );
  }

  /**
   * 批量更新用户的知识点学习进度
   * @param {number} userId - 用户ID
   * @param {Array} items - 要更新的项目数组
   * @returns {Promise<number>} - 更新的记录数
   */
  static async batchUpdateKnowledgeProgress(userId, items) {
    return UserKnowledgeProgressRepository.batchUpdateKnowledgeProgress(userId, items);
  }
}

module.exports = UserKnowledgeProgressModel;