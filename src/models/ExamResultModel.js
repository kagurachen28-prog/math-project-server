/**
 * 考试结果模型
 * 提供考试结果相关的业务逻辑层
 */
const { ExamResultRepository } = require('../data/repositories');

class ExamResultModel {
  /**
   * 获取特定用户的考试结果
   * @param {number} userId - 用户ID
   * @param {Object} filters - 筛选条件
   * @returns {Promise<Array>} - 考试结果列表
   */
  static async getResultsByUser(userId, filters = {}) {
    return ExamResultRepository.getResultsByUser(userId, filters);
  }

  /**
   * 根据ID查找考试结果
   * @param {number} id - 考试结果ID
   * @returns {Promise<Object>} - 考试结果
   */
  static async findById(id) {
    return ExamResultRepository.findById(id);
  }

  /**
   * 获取详细的考试结果
   * @param {number} id - 考试结果ID
   * @returns {Promise<Object>} - 详细的考试结果
   */
  static async getDetailedResult(id) {
    return ExamResultRepository.getDetailedResult(id);
  }

  /**
   * 提交考试结果
   * @param {Object} resultData - 考试结果数据
   * @returns {Promise<Object>} - 新创建的考试结果
   */
  static async submitResult(resultData) {
    return ExamResultRepository.submitResult(resultData);
  }

  /**
   * 更新考试结果
   * @param {number} id - 考试结果ID
   * @param {Object} updateData - 更新数据
   * @returns {Promise<Object>} - 更新后的考试结果
   */
  static async update(id, updateData) {
    return ExamResultRepository.update(id, updateData);
  }

  /**
   * 为考试结果评分
   * @param {number} id - 考试结果ID
   * @param {Object} gradingData - 评分数据
   * @returns {Promise<Object>} - 更新后的考试结果
   */
  static async gradeResult(id, gradingData) {
    return ExamResultRepository.gradeResult(id, gradingData);
  }

  /**
   * 获取特定考试的所有结果
   * @param {number} examId - 考试ID
   * @returns {Promise<Array>} - 考试结果列表
   */
  static async getResultsByExam(examId) {
    return ExamResultRepository.getResultsByExam(examId);
  }

  /**
   * 获取考试结果分析
   * @param {Object} filters - 筛选条件
   * @returns {Promise<Object>} - 分析结果
   */
  static async getAnalytics(filters = {}) {
    return ExamResultRepository.getAnalytics(filters);
  }
}

module.exports = ExamResultModel;