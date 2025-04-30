/**
 * 考试结果数据仓库
 * 处理所有与考试结果相关的数据库操作
 */
const BaseRepository = require('./BaseRepository');

class ExamResultRepository extends BaseRepository {
  /**
   * 获取特定用户的考试结果
   * @param {number} userId - 用户ID
   * @param {Object} filters - 筛选条件
   * @returns {Promise<Array>} - 考试结果列表
   */
  async getResultsByUser(userId, filters = {}) {
    let query = `
      SELECT er.*, e.title as exam_title, e.description as exam_description
      FROM exam_results er
      JOIN exams e ON er.exam_id = e.id
      WHERE er.user_id = ?
    `;
    
    const params = [userId];
    
    // 应用筛选条件
    if (filters.status) {
      query += ' AND er.status = ?';
      params.push(filters.status);
    }
    
    if (filters.exam_id) {
      query += ' AND er.exam_id = ?';
      params.push(filters.exam_id);
    }
    
    query += ' ORDER BY er.submitted_at DESC';
    
    return this.all(query, params);
  }

  /**
   * 根据ID查找考试结果
   * @param {number} id - 考试结果ID
   * @returns {Promise<Object>} - 考试结果
   */
  async findById(id) {
    const query = `
      SELECT * FROM exam_results
      WHERE id = ?
    `;
    
    return this.get(query, [id]);
  }

  /**
   * 获取详细的考试结果
   * @param {number} id - 考试结果ID
   * @returns {Promise<Object>} - 详细的考试结果
   */
  async getDetailedResult(id) {
    // 获取主要结果信息
    const resultQuery = `
      SELECT er.*, e.title as exam_title, e.description as exam_description
      FROM exam_results er
      JOIN exams e ON er.exam_id = e.id
      WHERE er.id = ?
    `;
    
    const result = await this.get(resultQuery, [id]);
    
    if (!result) {
      return null;
    }
    
    // 获取问题回答
    const answersQuery = `
      SELECT * FROM exam_result_answers
      WHERE result_id = ?
      ORDER BY section_id, question_number
    `;
    
    const answers = await this.all(answersQuery, [id]);
    
    // 解析答案
    for (const answer of answers) {
      if (answer.answer && typeof answer.answer === 'string') {
        try {
          answer.answer = JSON.parse(answer.answer);
        } catch (error) {
          // 不是JSON，保持原样
        }
      }
    }
    
    // 添加答案到结果
    result.answers = answers;
    
    return result;
  }

  /**
   * 提交考试结果
   * @param {Object} resultData - 考试结果数据
   * @returns {Promise<Object>} - 新创建的考试结果
   */
  async submitResult(resultData) {
    return this.transaction(async () => {
      // 插入主要考试结果
      const { answers, ...mainData } = resultData;
      
      // 确保状态和时间戳
      mainData.status = mainData.status || 'submitted';
      mainData.submitted_at = mainData.submitted_at || new Date().toISOString();
      
      // 准备SQL参数
      const insertFields = Object.keys(mainData).join(', ');
      const insertPlaceholders = Object.keys(mainData).map(() => '?').join(', ');
      const insertValues = Object.values(mainData);
      
      // 插入主要结果
      const resultQuery = `
        INSERT INTO exam_results (${insertFields})
        VALUES (${insertPlaceholders})
      `;
      
      const result = await this.run(resultQuery, insertValues);
      const resultId = result.lastID;
      
      // 如果有答案，插入答案
      if (answers && Array.isArray(answers) && answers.length > 0) {
        // 准备批量插入
        for (const answer of answers) {
          const answerData = {
            result_id: resultId,
            section_id: answer.section_id,
            question_id: answer.question_id,
            question_number: answer.question_number,
            answer: typeof answer.answer === 'object' ? JSON.stringify(answer.answer) : answer.answer,
            is_correct: answer.is_correct || null,
            points_earned: answer.points_earned || null
          };
          
          const answerFields = Object.keys(answerData).join(', ');
          const answerPlaceholders = Object.keys(answerData).map(() => '?').join(', ');
          const answerValues = Object.values(answerData);
          
          const answerQuery = `
            INSERT INTO exam_result_answers (${answerFields})
            VALUES (${answerPlaceholders})
          `;
          
          await this.run(answerQuery, answerValues);
        }
      }
      
      // 获取并返回完整的考试结果
      return this.getDetailedResult(resultId);
    });
  }

  /**
   * 更新考试结果
   * @param {number} id - 考试结果ID
   * @param {Object} updateData - 更新数据
   * @returns {Promise<Object>} - 更新后的考试结果
   */
  async update(id, updateData) {
    return this.transaction(async () => {
      const { answers, ...mainData } = updateData;
      
      if (Object.keys(mainData).length > 0) {
        // 更新主要数据
        const updateFields = Object.keys(mainData).map(field => `${field} = ?`).join(', ');
        const updateValues = [...Object.values(mainData), id];
        
        const updateQuery = `
          UPDATE exam_results
          SET ${updateFields}
          WHERE id = ?
        `;
        
        await this.run(updateQuery, updateValues);
      }
      
      // 如果提供了新的答案，更新答案
      if (answers && Array.isArray(answers) && answers.length > 0) {
        for (const answer of answers) {
          // 检查此答案是否已存在
          const existingQuery = `
            SELECT * FROM exam_result_answers
            WHERE result_id = ? AND question_id = ?
          `;
          
          const existing = await this.get(existingQuery, [id, answer.question_id]);
          
          if (existing) {
            // 更新现有答案
            const updateData = {
              answer: typeof answer.answer === 'object' ? JSON.stringify(answer.answer) : answer.answer,
              is_correct: answer.is_correct !== undefined ? answer.is_correct : existing.is_correct,
              points_earned: answer.points_earned !== undefined ? answer.points_earned : existing.points_earned
            };
            
            const updateFields = Object.keys(updateData).map(field => `${field} = ?`).join(', ');
            const updateValues = [...Object.values(updateData), existing.id];
            
            const updateAnswerQuery = `
              UPDATE exam_result_answers
              SET ${updateFields}
              WHERE id = ?
            `;
            
            await this.run(updateAnswerQuery, updateValues);
          } else {
            // 插入新答案
            const answerData = {
              result_id: id,
              section_id: answer.section_id,
              question_id: answer.question_id,
              question_number: answer.question_number,
              answer: typeof answer.answer === 'object' ? JSON.stringify(answer.answer) : answer.answer,
              is_correct: answer.is_correct || null,
              points_earned: answer.points_earned || null
            };
            
            const answerFields = Object.keys(answerData).join(', ');
            const answerPlaceholders = Object.keys(answerData).map(() => '?').join(', ');
            const answerValues = Object.values(answerData);
            
            const answerQuery = `
              INSERT INTO exam_result_answers (${answerFields})
              VALUES (${answerPlaceholders})
            `;
            
            await this.run(answerQuery, answerValues);
          }
        }
      }
      
      // 返回更新后的完整结果
      return this.getDetailedResult(id);
    });
  }

  /**
   * 为考试结果评分
   * @param {number} id - 考试结果ID
   * @param {Object} gradingData - 评分数据
   * @returns {Promise<Object>} - 更新后的考试结果
   */
  async gradeResult(id, gradingData) {
    const { answers, ...mainData } = gradingData;
    
    // 设置评分状态和时间
    const updatedData = {
      ...mainData,
      status: 'graded',
      graded_at: mainData.graded_at || new Date().toISOString()
    };
    
    // 调用更新方法
    return this.update(id, {
      ...updatedData,
      answers
    });
  }

  /**
   * 获取特定考试的所有结果
   * @param {number} examId - 考试ID
   * @returns {Promise<Array>} - 考试结果列表
   */
  async getResultsByExam(examId) {
    const query = `
      SELECT er.*, u.username, u.name as user_name
      FROM exam_results er
      JOIN users u ON er.user_id = u.id
      WHERE er.exam_id = ?
      ORDER BY er.submitted_at DESC
    `;
    
    return this.all(query, [examId]);
  }

  /**
   * 获取考试结果分析
   * @param {Object} filters - 筛选条件
   * @returns {Promise<Object>} - 分析结果
   */
  async getAnalytics(filters = {}) {
    let whereClause = '';
    const params = [];
    
    if (filters.user_id) {
      whereClause += ' WHERE er.user_id = ?';
      params.push(filters.user_id);
    }
    
    if (filters.exam_id) {
      whereClause += whereClause ? ' AND er.exam_id = ?' : ' WHERE er.exam_id = ?';
      params.push(filters.exam_id);
    }
    
    // 获取总体统计
    const overallQuery = `
      SELECT 
        COUNT(*) as total_attempts,
        AVG(score) as average_score,
        MAX(score) as highest_score,
        MIN(score) as lowest_score,
        SUM(CASE WHEN status = 'graded' THEN 1 ELSE 0 END) as graded_count,
        SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) as pending_count
      FROM exam_results er
      ${whereClause}
    `;
    
    const overall = await this.get(overallQuery, params);
    
    // 获取分数分布
    const distributionQuery = `
      SELECT 
        CASE 
          WHEN score >= 90 THEN '90-100'
          WHEN score >= 80 THEN '80-89'
          WHEN score >= 70 THEN '70-79'
          WHEN score >= 60 THEN '60-69'
          WHEN score >= 50 THEN '50-59'
          ELSE 'Below 50'
        END as score_range,
        COUNT(*) as count
      FROM exam_results er
      ${whereClause}
      GROUP BY score_range
      ORDER BY 
        CASE 
          WHEN score_range = '90-100' THEN 1
          WHEN score_range = '80-89' THEN 2
          WHEN score_range = '70-79' THEN 3
          WHEN score_range = '60-69' THEN 4
          WHEN score_range = '50-59' THEN 5
          ELSE 6
        END
    `;
    
    const distribution = await this.all(distributionQuery, params);
    
    // 获取每个题目的平均得分情况
    let questionPerformanceQuery = `
      SELECT 
        era.question_id,
        AVG(era.points_earned) as average_points,
        COUNT(*) as attempt_count,
        SUM(CASE WHEN era.is_correct = 1 THEN 1 ELSE 0 END) as correct_count
      FROM exam_result_answers era
      JOIN exam_results er ON era.result_id = er.id
    `;
    
    if (whereClause) {
      questionPerformanceQuery += whereClause;
    }
    
    questionPerformanceQuery += `
      GROUP BY era.question_id
      ORDER BY era.question_id
    `;
    
    const questionPerformance = await this.all(questionPerformanceQuery, params);
    
    return {
      overall,
      distribution,
      questionPerformance
    };
  }
}

module.exports = new ExamResultRepository();