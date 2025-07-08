/**
 * 问题数据仓库类
 * 处理与问题相关的所有数据库操作
 */
const BaseRepository = require('./BaseRepository');

class ProblemRepository extends BaseRepository {
  /**
   * 根据ID获取问题详情
   * @param {number} problemId - 问题ID
   * @returns {Promise<Object>} - 问题对象
   */
  async getProblemById(problemId) {
    const sql = `
      SELECT p.*, e.title as exam_title, e.year as exam_year, c.name as competition_name
      FROM problems p
      LEFT JOIN exams e ON p.exam_id = e.id
      LEFT JOIN competitions c ON e.competition_id = c.id
      WHERE p.id = ?
    `;
    return this.get(sql, [problemId]);
  }

  /**
   * 根据考试ID获取问题列表
   * @param {number} examId - 考试ID
   * @returns {Promise<Array>} - 问题列表
   */
  async getProblemsByExamId(examId) {
    const sql = `
      SELECT * FROM problems 
      WHERE exam_id = ? 
      ORDER BY problem_number
    `;
    return this.all(sql, [examId]);
  }

  /**
   * 创建新问题
   * @param {Object} problemData - 问题数据
   * @returns {Promise<Object>} - 创建结果
   */
  async createProblem(problemData) {
    const {
      exam_id,
      problem_number,
      content,
      difficulty,
      answer,
      solution_text = '',
      knowledge_points = '',
      score_value = 0
    } = problemData;

    const sql = `
      INSERT INTO problems (
        exam_id, problem_number, content, difficulty, answer, 
        solution_text, knowledge_points, score_value, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `;

    const params = [
      exam_id,
      problem_number,
      content,
      difficulty,
      answer,
      solution_text,
      knowledge_points,
      score_value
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
    const allowedFields = [
      'exam_id', 'problem_number', 'content', 'difficulty',
      'answer', 'solution_text', 'knowledge_points', 'score_value'
    ];

    // 构建更新SQL
    const updateFields = [];
    const params = [];

    for (const field of allowedFields) {
      if (field in problemData) {
        updateFields.push(`${field} = ?`);
        params.push(problemData[field]);
      }
    }

    if (updateFields.length === 0) {
      return { changes: 0 };
    }

    // 添加更新时间
    updateFields.push('updated_at = datetime("now")');

    const sql = `UPDATE problems SET ${updateFields.join(', ')} WHERE id = ?`;
    params.push(problemId);

    return this.run(sql, params);
  }

  /**
   * 删除问题
   * @param {number} problemId - 问题ID
   * @returns {Promise<Object>} - 删除结果
   */
  async deleteProblem(problemId) {
    const sql = `DELETE FROM problems WHERE id = ?`;
    return this.run(sql, [problemId]);
  }

  /**
   * 按条件搜索问题
   * @param {Object} options - 搜索选项
   * @param {string} options.keyword - 关键词搜索
   * @param {number} options.competitionId - 竞赛ID
   * @param {string} options.year - 年份
   * @param {string} options.difficulty - 难度
   * @param {string} options.knowledgePoint - 知识点
   * @param {number} options.page - 页码
   * @param {number} options.pageSize - 每页数量
   * @returns {Promise<Object>} - 搜索结果和总数
   */
  async searchProblems(options) {
    const {
      keyword,
      competitionId,
      year,
      difficulty,
      knowledgePoint,
      page = 1,
      pageSize = 20
    } = options;

    let whereConditions = [];
    let params = [];

    // 添加条件
    if (keyword) {
      whereConditions.push('(p.content LIKE ? OR p.solution_text LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    if (competitionId) {
      whereConditions.push('e.competition_id = ?');
      params.push(competitionId);
    }

    if (year) {
      whereConditions.push('e.year = ?');
      params.push(year);
    }

    if (difficulty) {
      whereConditions.push('p.difficulty = ?');
      params.push(difficulty);
    }

    if (knowledgePoint) {
      whereConditions.push('p.knowledge_points LIKE ?');
      params.push(`%${knowledgePoint}%`);
    }

    // 构建WHERE子句
    const whereClause = whereConditions.length > 0
      ? `WHERE ${whereConditions.join(' AND ')}`
      : '';

    // 构建查询语句
    const sql = `
      SELECT p.*, e.title as exam_title, e.year as exam_year, c.name as competition_name
      FROM problems p
      LEFT JOIN exams e ON p.exam_id = e.id
      LEFT JOIN competitions c ON e.competition_id = c.id
      ${whereClause}
      ORDER BY e.year DESC, p.problem_number
      LIMIT ? OFFSET ?
    `;

    // 添加分页参数
    const offset = (page - 1) * pageSize;
    params.push(pageSize, offset);

    // 构建计数查询
    const countSql = `
      SELECT COUNT(*) as total
      FROM problems p
      LEFT JOIN exams e ON p.exam_id = e.id
      LEFT JOIN competitions c ON e.competition_id = c.id
      ${whereClause}
    `;

    // 执行查询
    const [problems, countResult] = await Promise.all([
      this.all(sql, params),
      this.get(countSql, params.slice(0, -2)) // 移除分页参数
    ]);

    return {
      problems,
      total: countResult.total,
      page,
      pageSize,
      totalPages: Math.ceil(countResult.total / pageSize)
    };
  }

  /**
   * 获取所有知识点标签
   * @returns {Promise<Array<string>>} - 所有知识点标签列表
   */
  async getAllKnowledgeTags() {
    // 获取所有题目的知识点标签
    const sql = 'SELECT DISTINCT knowledge_tags FROM problems';
    const rows = await this.all(sql);
    
    // 提取所有不同的标签
    const allTags = new Set();
    
    rows.forEach(row => {
      try {
        if (row.knowledge_tags) {
          const tags = typeof row.knowledge_tags === 'string' ? JSON.parse(row.knowledge_tags) : row.knowledge_tags;
          if (Array.isArray(tags)) {
            tags.forEach(tag => {
              if (tag) allTags.add(tag);
            });
          }
        }
      } catch (e) {
        console.warn(`解析知识点标签出错:`, e.message);
      }
    });
    
    return Array.from(allTags);
  }

  /**
   * 获取问题ID映射
   * @param {string} oldId - 旧问题ID
   * @param {string} type - 问题类型
   * @returns {Promise<Object>} - ID映射对象
   */
  async getProblemIdMapping(oldId, type) {
    const sql = 'SELECT new_id FROM problem_id_mappings WHERE old_id = ? AND type = ?';
    return this.get(sql, [oldId, type]);
  }

  /**
   * 获取随机包含公式的问题（用于测试）
   * @param {number} count - 要获取的随机问题数量
   * @returns {Promise<Array>} - 随机问题列表
   */
  async getRandomProblemsWithFormulas(count = 100) {
    const sql = `
      SELECT p.*, e.title as exam_title, e.year as exam_year, c.name as competition_name
      FROM problems p
      LEFT JOIN exams e ON p.exam_id = e.id
      LEFT JOIN competitions c ON e.competition_id = c.id
      WHERE p.content LIKE '%$%' OR p.content LIKE '%\\\\[%' OR p.content LIKE '%\\\\(%'
      ORDER BY RANDOM()
      LIMIT ?
    `;
    return this.all(sql, [count]);
  }
}

module.exports = new ProblemRepository();