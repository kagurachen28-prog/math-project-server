/**
 * 历年试题问题数据仓库类
 * 处理与历年试题问题相关的所有数据库操作
 */
const BaseRepository = require('./BaseRepository');

class PastPaperProblemRepository extends BaseRepository {
  /**
   * 获取特定试卷的所有问题
   * @param {number} paperId - 试卷ID
   * @returns {Promise<Array>} - 问题列表
   */
  async getProblemsByPaperId(paperId) {
    const sql = `
      SELECT * FROM past_paper_problems
      WHERE paper_id = ?
      ORDER BY question_number ASC
    `;
    
    const problems = await this.all(sql, [paperId]);
    
    // 解析JSON字段
    return problems.map(problem => ({
      ...problem,
      options: problem.options ? JSON.parse(problem.options) : null,
      solution: JSON.parse(problem.solution)
    }));
  }

  /**
   * 获取特定问题详情
   * @param {number} problemId - 问题ID
   * @returns {Promise<Object>} - 问题对象
   */
  async getProblemById(problemId) {
    const sql = `SELECT * FROM past_paper_problems WHERE id = ?`;
    const problem = await this.get(sql, [problemId]);
    
    if (!problem) {
      return null;
    }
    
    // 解析JSON字段
    return {
      ...problem,
      options: problem.options ? JSON.parse(problem.options) : null,
      solution: JSON.parse(problem.solution)
    };
  }

  /**
   * 创建新问题
   * @param {Object} problemData - 问题数据
   * @returns {Promise<Object>} - 创建结果
   */
  async createProblem(problemData) {
    const {
      paper_id,
      question_number,
      question,
      options,
      answer,
      solution,
      points = 1,
      image_1,
      image_2,
      image_3
    } = problemData;
    
    // 处理JSON字段
    const optionsJson = typeof options === 'string' ? options : JSON.stringify(options);
    const solutionJson = typeof solution === 'object' ? JSON.stringify(solution) : solution;
    
    const sql = `
      INSERT INTO past_paper_problems
      (paper_id, question_number, question, options, answer, solution, points, image_1, image_2, image_3)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const params = [
      paper_id, 
      question_number, 
      question, 
      optionsJson, 
      answer, 
      solutionJson, 
      points, 
      image_1, 
      image_2, 
      image_3
    ];
    
    return this.run(sql, params);
  }

  /**
   * 更新问题
   * @param {number} problemId - 问题ID
   * @param {Object} problemData - 问题数据
   * @returns {Promise<Object>} - 更新结果
   */
  async updateProblem(problemId, problemData) {
    const {
      question_number,
      question,
      options,
      answer,
      solution,
      points,
      image_1,
      image_2,
      image_3
    } = problemData;
    
    // 准备更新字段
    const updateFields = [];
    const params = [];
    
    if (question_number !== undefined) {
      updateFields.push('question_number = ?');
      params.push(question_number);
    }
    
    if (question !== undefined) {
      updateFields.push('question = ?');
      params.push(question);
    }
    
    if (options !== undefined) {
      updateFields.push('options = ?');
      params.push(typeof options === 'string' ? options : JSON.stringify(options));
    }
    
    if (answer !== undefined) {
      updateFields.push('answer = ?');
      params.push(answer);
    }
    
    if (solution !== undefined) {
      updateFields.push('solution = ?');
      params.push(typeof solution === 'object' ? JSON.stringify(solution) : solution);
    }
    
    if (points !== undefined) {
      updateFields.push('points = ?');
      params.push(points);
    }
    
    if (image_1 !== undefined) {
      updateFields.push('image_1 = ?');
      params.push(image_1);
    }
    
    if (image_2 !== undefined) {
      updateFields.push('image_2 = ?');
      params.push(image_2);
    }
    
    if (image_3 !== undefined) {
      updateFields.push('image_3 = ?');
      params.push(image_3);
    }
    
    if (updateFields.length === 0) {
      return { changes: 0 };
    }
    
    const sql = `
      UPDATE past_paper_problems
      SET ${updateFields.join(', ')}
      WHERE id = ?
    `;
    
    params.push(problemId);
    
    return this.run(sql, params);
  }

  /**
   * 删除问题
   * @param {number} problemId - 问题ID
   * @returns {Promise<Object>} - 删除结果
   */
  async deleteProblem(problemId) {
    const sql = `DELETE FROM past_paper_problems WHERE id = ?`;
    return this.run(sql, [problemId]);
  }
}

module.exports = new PastPaperProblemRepository();