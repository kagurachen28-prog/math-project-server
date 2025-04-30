/**
 * PastPaperProblemModel.js
 * 
 * 处理历年试卷题目的数据模型层
 * 作为路由处理和数据仓库之间的中介层
 */

const { PastPaperProblemRepository } = require('../data/repositories');

class PastPaperProblemModel {
  /**
   * 根据试卷ID获取所有题目
   * @param {number} paperId - 试卷ID
   * @returns {Promise<Array>} - 返回题目数组
   */
  static async getProblemsByPaperId(paperId) {
    try {
      return await PastPaperProblemRepository.getProblemsByPaperId(paperId);
    } catch (error) {
      console.error(`Error getting problems for paper ${paperId}:`, error);
      throw error;
    }
  }

  /**
   * 根据题目ID获取题目详情
   * @param {number} id - 题目ID
   * @returns {Promise<Object|null>} - 返回题目对象或null
   */
  static async getProblemById(id) {
    try {
      return await PastPaperProblemRepository.getProblemById(id);
    } catch (error) {
      console.error(`Error getting problem ${id}:`, error);
      throw error;
    }
  }

  /**
   * 创建新的试卷题目
   * @param {Object} problemData - 题目数据
   * @returns {Promise<Object>} - 返回创建结果
   */
  static async createProblem(problemData) {
    try {
      return await PastPaperProblemRepository.createProblem(problemData);
    } catch (error) {
      console.error('Error creating past paper problem:', error);
      throw error;
    }
  }

  /**
   * 更新试卷题目
   * @param {number} id - 题目ID
   * @param {Object} problemData - 更新数据
   * @returns {Promise<Object>} - 返回更新结果
   */
  static async updateProblem(id, problemData) {
    try {
      return await PastPaperProblemRepository.updateProblem(id, problemData);
    } catch (error) {
      console.error(`Error updating problem ${id}:`, error);
      throw error;
    }
  }

  /**
   * 删除试卷题目
   * @param {number} id - 题目ID
   * @returns {Promise<Object>} - 返回删除结果
   */
  static async deleteProblem(id) {
    try {
      return await PastPaperProblemRepository.deleteProblem(id);
    } catch (error) {
      console.error(`Error deleting problem ${id}:`, error);
      throw error;
    }
  }
}

module.exports = PastPaperProblemModel;