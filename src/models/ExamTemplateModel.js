/**
 * 考试模板模型类
 * 处理与考试模板相关的所有业务逻辑
 */
const { ExamTemplateRepository } = require('../data/repositories');

class ExamTemplateModel {
  /**
   * 获取可用的考试模板列表
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID (可选)
   * @returns {Promise<Array>} - 模板列表
   */
  async getTemplates(type = 'mock', userId = null) {
    try {
      return await ExamTemplateRepository.getTemplates(type, userId);
    } catch (error) {
      console.error('获取考试模板列表失败:', error);
      throw new Error(`获取考试模板列表失败: ${error.message}`);
    }
  }

  /**
   * 将考试保存为模板
   * @param {string} examId - 考试ID
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID
   * @param {boolean} isPublic - 是否公开模板
   * @returns {Promise<Object>} - 保存结果
   */
  async saveAsTemplate(examId, type = 'mock', userId, isPublic = false) {
    try {
      return await ExamTemplateRepository.saveAsTemplate(examId, type, userId, isPublic);
    } catch (error) {
      console.error('保存考试为模板失败:', error);
      throw new Error(`保存考试为模板失败: ${error.message}`);
    }
  }

  /**
   * 根据模板创建新考试
   * @param {string} templateId - 模板ID
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID
   * @param {string} title - 新考试标题 (可选)
   * @param {string} description - 新考试描述 (可选)
   * @returns {Promise<Object>} - 创建结果
   */
  async createFromTemplate(templateId, type = 'mock', userId, title = null, description = null) {
    try {
      return await ExamTemplateRepository.createFromTemplate(templateId, type, userId, title, description);
    } catch (error) {
      console.error('从模板创建考试失败:', error);
      throw new Error(`从模板创建考试失败: ${error.message}`);
    }
  }

  /**
   * 获取模板详情
   * @param {string} templateId - 模板ID
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID (可选)
   * @returns {Promise<Object>} - 模板详情
   */
  async getTemplateDetails(templateId, type = 'mock', userId = null) {
    try {
      return await ExamTemplateRepository.getTemplateDetails(templateId, type, userId);
    } catch (error) {
      console.error('获取模板详情失败:', error);
      throw new Error(`获取模板详情失败: ${error.message}`);
    }
  }

  /**
   * 删除模板
   * @param {string} templateId - 模板ID
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID
   * @returns {Promise<Object>} - 删除结果
   */
  async deleteTemplate(templateId, type = 'mock', userId) {
    try {
      return await ExamTemplateRepository.deleteTemplate(templateId, type, userId);
    } catch (error) {
      console.error('删除模板失败:', error);
      throw new Error(`删除模板失败: ${error.message}`);
    }
  }
}

module.exports = new ExamTemplateModel();