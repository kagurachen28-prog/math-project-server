/**
 * 考试模板数据仓库
 * 处理与考试模板相关的所有数据库操作
 */
const BaseRepository = require('./BaseRepository');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

/**
 * 获取考试表名
 * @param {string} type - 考试类型 (official, mock, ai_generated)
 * @returns {string} 表名
 */
function getExamTable(type) {
  switch(type) {
    case 'mock': return 'exam_mock';
    case 'ai_generated': 
    case 'ai': return 'exam_ai_generated';
    case 'official':
    default: return 'exam_official';
  }
}

class ExamTemplateRepository extends BaseRepository {
  /**
   * 获取可用的考试模板列表
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID (可选)
   * @returns {Promise<Array>} - 模板列表
   */
  async getTemplates(type = 'mock', userId = null) {
    let sql, params = [];
    
    // 针对模拟考试的模板查询
    if (type === 'mock') {
      sql = `
        SELECT id, title, description, tags, duration_minutes, 
               created_at, updated_at, metadata
        FROM exam_mock
        WHERE is_template = 1
      `;
      
      // 如果指定了用户ID，则只返回该用户的模板和公开模板
      if (userId) {
        sql += ` AND (creator_id = ? OR is_public = 1)`;
        params.push(userId);
      } else {
        // 不指定用户时，只返回公开模板
        sql += ` AND is_public = 1`;
      }
    } 
    // AI生成考试的模板查询
    else if (type === 'ai_generated' || type === 'ai') {
      sql = `
        SELECT id, model_name, prompt, difficulty_target, 
               question_count, generated_at, metadata
        FROM exam_ai_generated
        WHERE metadata LIKE '%"is_template":true%'
      `;
      
      // 如果指定了用户ID，只返回该用户创建的模板
      if (userId) {
        sql += ` AND (user_id = ? OR metadata LIKE '%"is_public":true%')`;
        params.push(userId);
      } else {
        // 不指定用户时，只返回公开模板
        sql += ` AND metadata LIKE '%"is_public":true%'`;
      }
    }
    
    sql += ` ORDER BY created_at DESC, updated_at DESC`;
    
    const templates = await this.all(sql, params);
    
    // 处理模板数据，将JSON字符串解析为对象
    return templates.map(template => {
      try {
        if (template.metadata) {
          template.metadata = JSON.parse(template.metadata);
        }
        if (template.tags) {
          template.tags = JSON.parse(template.tags);
        }
        if (template.custom_score_rule) {
          template.custom_score_rule = JSON.parse(template.custom_score_rule);
        }
      } catch (e) {
        console.error('解析JSON数据失败:', e);
      }
      return template;
    });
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
    const examTable = getExamTable(type);
    
    // 验证考试是否存在并且属于当前用户
    const userIdField = type === 'mock' ? 'creator_id' : 'user_id';
    const query = `SELECT * FROM ${examTable} WHERE id = ? AND ${userIdField} = ?`;
    const exam = await this.get(query, [examId, userId]);
    
    if (!exam) {
      throw new Error('考试不存在或您无权将其保存为模板');
    }
    
    return this.transaction(async () => {
      if (type === 'mock') {
        // 更新模拟考试为模板
        await this.run(
          `UPDATE exam_mock SET is_template = 1, is_public = ? WHERE id = ?`,
          [isPublic ? 1 : 0, examId]
        );
      } else if (type === 'ai_generated' || type === 'ai') {
        // 获取现有元数据
        let metadata = {};
        try {
          metadata = exam.metadata ? JSON.parse(exam.metadata) : {};
        } catch (e) {
          console.error('解析元数据JSON失败:', e);
        }
        
        // 更新元数据中的模板标志
        metadata.is_template = true;
        metadata.is_public = !!isPublic;
        
        // 更新AI生成考试的元数据
        await this.run(
          `UPDATE exam_ai_generated SET metadata = ? WHERE id = ?`,
          [JSON.stringify(metadata), examId]
        );
      }
      
      return {
        id: examId,
        is_template: true,
        is_public: isPublic
      };
    });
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
    // 验证模板是否存在
    const templateQuery = type === 'mock' 
      ? `SELECT * FROM exam_mock WHERE id = ? AND is_template = 1 AND (creator_id = ? OR is_public = 1)`
      : `SELECT * FROM exam_ai_generated WHERE id = ? AND metadata LIKE '%"is_template":true%' AND (user_id = ? OR metadata LIKE '%"is_public":true%')`;
    
    const template = await this.get(templateQuery, [templateId, userId]);
    
    if (!template) {
      throw new Error('模板不存在或您无权使用');
    }
    
    return this.transaction(async () => {
      // 生成新考试ID
      const newExamId = uuidv4();
      
      if (type === 'mock') {
        // 复制模拟考试模板
        await this.run(`
          INSERT INTO exam_mock (
            id, creator_id, title, description, is_public, is_template,
            tags, duration_minutes, created_at, updated_at, metadata
          ) VALUES (?, ?, ?, ?, 0, 0, ?, ?, datetime('now'), datetime('now'), ?)
        `, [
          newExamId,
          userId,
          title || `基于模板的${template.title}`,
          description || template.description,
          template.tags,
          template.duration_minutes,
          template.metadata
        ]);
      } else if (type === 'ai_generated' || type === 'ai') {
        // 复制AI生成考试模板
        await this.run(`
          INSERT INTO exam_ai_generated (
            id, base_exam_id, model_name, prompt, difficulty_target,
            question_count, cost_credits, generated_at, metadata, user_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?)
        `, [
          newExamId,
          template.base_exam_id,
          template.model_name,
          template.prompt,
          template.difficulty_target,
          template.question_count,
          0, // 不收取额外费用
          JSON.stringify(JSON.parse(template.metadata || '{}')), // 确保元数据是有效JSON
          userId
        ]);
      }
      
      // 获取模板的题目关联
      const problems = await this.all(`
        SELECT problem_id, question_order, section, custom_score_rule 
        FROM exam_problems 
        WHERE exam_id = ? AND exam_type = ?
        ORDER BY question_order
      `, [templateId, type === 'ai_generated' ? 'ai' : type]);
      
      // 插入所有题目关联
      if (problems && problems.length > 0) {
        for (const problem of problems) {
          await this.run(`
            INSERT INTO exam_problems (
              exam_id, exam_type, problem_id, question_order, section, custom_score_rule
            ) VALUES (?, ?, ?, ?, ?, ?)
          `, [
            newExamId,
            type === 'ai_generated' ? 'ai' : type,
            problem.problem_id,
            problem.question_order,
            problem.section,
            problem.custom_score_rule
          ]);
        }
      }
      
      return {
        id: newExamId,
        problemCount: problems ? problems.length : 0
      };
    });
  }

  /**
   * 获取模板详情
   * @param {string} templateId - 模板ID
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID (可选)
   * @returns {Promise<Object>} - 模板详情
   */
  async getTemplateDetails(templateId, type = 'mock', userId = null) {
    // 构建查询
    let query, params;
    if (type === 'mock') {
      query = `
        SELECT * FROM exam_mock 
        WHERE id = ? AND is_template = 1
        AND (creator_id = ? OR is_public = 1)
      `;
      params = [templateId, userId || ''];
    } else {
      query = `
        SELECT * FROM exam_ai_generated 
        WHERE id = ? AND metadata LIKE '%"is_template":true%'
        AND (user_id = ? OR metadata LIKE '%"is_public":true%')
      `;
      params = [templateId, userId || ''];
    }
    
    const template = await this.get(query, params);
    
    if (!template) {
      throw new Error('模板不存在或您无权访问');
    }
    
    // 获取模板的题目关联
    const problems = await this.all(`
      SELECT ep.problem_id, ep.question_order, ep.section, ep.custom_score_rule,
             p.title as problem_title, p.difficulty as problem_difficulty
      FROM exam_problems ep
      JOIN problems p ON ep.problem_id = p.id
      WHERE ep.exam_id = ? AND ep.exam_type = ?
      ORDER BY ep.question_order
    `, [templateId, type === 'ai_generated' ? 'ai' : type]);
    
    // 处理元数据和标签
    try {
      if (template.metadata) {
        template.metadata = JSON.parse(template.metadata);
      }
      if (template.tags) {
        template.tags = JSON.parse(template.tags);
      }
    } catch (e) {
      console.error('解析JSON数据失败:', e);
    }
    
    // 处理题目的自定义评分规则
    for (const problem of problems) {
      try {
        if (problem.custom_score_rule) {
          problem.custom_score_rule = JSON.parse(problem.custom_score_rule);
        }
      } catch (e) {
        console.error('解析题目评分规则失败:', e);
      }
    }
    
    // 返回模板详情及其题目
    return {
      ...template,
      problems
    };
  }

  /**
   * 删除模板
   * @param {string} templateId - 模板ID
   * @param {string} type - 考试类型 (mock|ai_generated)
   * @param {number} userId - 用户ID
   * @returns {Promise<Object>} - 删除结果
   */
  async deleteTemplate(templateId, type = 'mock', userId) {
    // 验证模板所有权
    let ownershipQuery, params;
    if (type === 'mock') {
      ownershipQuery = `SELECT 1 FROM exam_mock WHERE id = ? AND creator_id = ? AND is_template = 1`;
      params = [templateId, userId];
    } else {
      ownershipQuery = `SELECT 1 FROM exam_ai_generated WHERE id = ? AND user_id = ? AND metadata LIKE '%"is_template":true%'`;
      params = [templateId, userId];
    }
    
    const result = await this.get(ownershipQuery, params);
    
    if (!result) {
      throw new Error('您无权删除此模板');
    }
    
    return this.transaction(async () => {
      if (type === 'mock') {
        // 将模板标记改为false而不是完全删除
        await this.run(`UPDATE exam_mock SET is_template = 0 WHERE id = ?`, [templateId]);
      } else {
        // 获取现有元数据
        const templateData = await this.get(`SELECT metadata FROM exam_ai_generated WHERE id = ?`, [templateId]);
        
        try {
          const metadata = JSON.parse(templateData.metadata || '{}');
          metadata.is_template = false; // 移除模板标记
          
          // 更新元数据
          await this.run(
            `UPDATE exam_ai_generated SET metadata = ? WHERE id = ?`,
            [JSON.stringify(metadata), templateId]
          );
        } catch (e) {
          console.error('解析元数据失败:', e);
          throw new Error('处理模板元数据失败');
        }
      }
      
      return { id: templateId };
    });
  }
}

module.exports = new ExamTemplateRepository();