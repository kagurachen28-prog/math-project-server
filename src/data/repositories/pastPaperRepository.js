/**
 * 试卷数据仓库 - 处理所有与试卷相关的数据库操作
 */
const BaseRepository = require('./BaseRepository');

class PastPaperRepository extends BaseRepository {
  /**
   * 获取所有可用年份
   * @returns {Promise<Array>} 年份列表
   */
  async getYears() {
    const query = 'SELECT DISTINCT year FROM past_papers ORDER BY year DESC';
    const rows = await this.all(query);
    return rows.map(row => row.year);
  }
  
  /**
   * 根据条件获取试卷列表
   * @param {Object} filters - 筛选条件
   * @returns {Promise<Array>} 试卷列表
   */
  async getPapers(filters = {}) {
    let query = `SELECT pp.*, 
                c.description_en, c.description_cn, c.title_en, c.title_cn 
                FROM past_papers pp
                LEFT JOIN competitions c ON pp.competition_id = c.id`;
    let params = [];
    let conditions = [];
    
    if (filters.year) {
      conditions.push('pp.year = ?');
      params.push(filters.year);
    }
    
    if (filters.competitionId) {
      conditions.push('pp.competition_id = ?');
      params.push(filters.competitionId);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' ORDER BY pp.year DESC, pp.abbreviation ASC';
    
    return this.all(query, params);
  }
  
  /**
   * 获取特定试卷的详细信息
   * @param {number} paperId - 试卷ID
   * @returns {Promise<Object>} 试卷详情
   */
  async getPaperDetail(paperId) {
    // 先获取试卷信息，包含关联的竞赛信息
    const paperQuery = `
      SELECT pp.*, 
            c.description_en, c.description_cn, c.title_en, c.title_cn 
      FROM past_papers pp
      LEFT JOIN competitions c ON pp.competition_id = c.id
      WHERE pp.id = ?`;
    
    const paperData = await this.get(paperQuery, [paperId]);
    
    if (!paperData) {
      return null;
    }
    
    // 获取试卷中所有的过去试卷问题
    const problemsQuery = `
      SELECT * FROM past_paper_problems
      WHERE paper_id = ?
      ORDER BY question_number ASC`;
    
    const problems = await this.all(problemsQuery, [paperId]);
    
    // 解析每个问题的选项和解决方案
    const parsedProblems = problems.map(problem => ({
      ...problem,
      options: problem.options ? JSON.parse(problem.options) : null,
      solution: problem.solution ? JSON.parse(problem.solution) : null
    }));
    
    // 构建响应对象
    return {
      ...paperData,
      problems: parsedProblems
    };
  }
  
  /**
   * 获取试卷的所有题目和正确答案
   * @param {number} paperId - 试卷ID
   * @returns {Promise<Array>} 题目列表
   */
  async getPaperProblems(paperId) {
    const query = `
      SELECT id, question_number, answer, points
      FROM past_paper_problems
      WHERE paper_id = ?
      ORDER BY question_number ASC`;
    
    return this.all(query, [paperId]);
  }
  
  /**
   * 保存用户的试卷作答记录
   * @param {number} userId - 用户ID
   * @param {number} paperId - 试卷ID
   * @param {Array} answers - 用户答案
   * @param {number} score - 用户得分
   * @param {number} totalPoints - 总分
   * @returns {Promise<Object>} 保存结果
   */
  async saveUserAttempt(userId, paperId, answers, score, totalPoints) {
    const query = `
      INSERT INTO user_paper_attempts 
      (user_id, paper_id, answers, score, total_points)
      VALUES (?, ?, ?, ?, ?)`;
    
    const params = [userId, paperId, JSON.stringify(answers), score, totalPoints];
    const result = await this.run(query, params);
    
    return {
      attemptId: result.lastID,
      score,
      totalPoints
    };
  }
  
  /**
   * 获取用户的试卷作答历史
   * @param {number} userId - 用户ID
   * @param {number} limit - 限制数量
   * @returns {Promise<Array>} 用户历史
   */
  async getUserPaperHistory(userId, limit = 100) {
    const query = `
      SELECT upa.*, pp.abbreviation, pp.year
      FROM user_paper_attempts upa
      JOIN past_papers pp ON upa.paper_id = pp.id
      WHERE upa.user_id = ?
      ORDER BY upa.timestamp DESC
      LIMIT ?`;
    
    const rows = await this.all(query, [userId, limit]);
    
    return rows.map(row => ({
      attemptId: row.attempt_id,
      paperId: row.paper_id,
      title: row.abbreviation,
      year: row.year,
      score: row.score,
      totalPoints: row.total_points,
      timestamp: row.timestamp
    }));
  }
  
  /**
   * 获取特定作答记录的详细信息
   * @param {number} attemptId - 作答记录ID
   * @param {number} userId - 用户ID
   * @returns {Promise<Object>} 作答详情
   */
  async getUserAttemptDetail(attemptId, userId) {
    const attemptQuery = `
      SELECT upa.*, pp.* 
      FROM user_paper_attempts upa
      JOIN past_papers pp ON upa.paper_id = pp.id
      WHERE upa.attempt_id = ? AND upa.user_id = ?`;
    
    const attemptData = await this.get(attemptQuery, [attemptId, userId]);
    
    if (!attemptData) {
      return null;
    }
    
    // 获取试卷中的所有题目
    const problemsQuery = `
      SELECT * FROM past_paper_problems
      WHERE paper_id = ?
      ORDER BY question_number ASC`;
    
    const problems = await this.all(problemsQuery, [attemptData.paper_id]);
    
    // 解析用户的答案
    let userAnswers = {};
    try {
      const answersArray = JSON.parse(attemptData.answers);
      answersArray.forEach(answer => {
        userAnswers[answer.problemId] = answer.answer;
      });
    } catch (e) {
      console.error('Error parsing user answers:', e);
      userAnswers = {};
    }
    
    // 解析每个问题并添加用户答案
    const parsedProblems = problems.map(problem => ({
      ...problem,
      options: problem.options ? JSON.parse(problem.options) : null,
      solution: problem.solution ? JSON.parse(problem.solution) : null,
      userAnswer: userAnswers[problem.id] || null,
      isCorrect: userAnswers[problem.id] === problem.answer
    }));
    
    return {
      attemptId: attemptData.attempt_id,
      paperId: attemptData.paper_id,
      title: attemptData.abbreviation,
      year: attemptData.year,
      score: attemptData.score,
      totalPoints: attemptData.total_points,
      timestamp: attemptData.timestamp,
      problems: parsedProblems
    };
  }
  
  /**
   * 获取特定竞赛和年份的所有试卷
   * @param {number} competitionId - 竞赛ID
   * @param {number} year - 年份
   * @returns {Promise<Array>} 试卷列表
   */
  async getPapersByCompetitionAndYear(competitionId, year) {
    const query = `
      SELECT pp.*, c.description_en, c.description_cn, c.title_en, c.title_cn
      FROM past_papers pp
      LEFT JOIN competitions c ON pp.competition_id = c.id
      WHERE pp.competition_id = ? AND pp.year = ?
      ORDER BY pp.abbreviation ASC`;
    
    return this.all(query, [competitionId, year]);
  }
}

module.exports = new PastPaperRepository();