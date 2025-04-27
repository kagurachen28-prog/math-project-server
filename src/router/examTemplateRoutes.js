/**
 * examTemplateRoutes.js
 * 处理与考试模板相关的API请求
 * 支持将考试保存为模板、获取模板列表和基于模板创建新考试
 */

const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// 数据库路径
const DB_PATH = path.join(__dirname, '..', 'knowledge.db');

// 错误处理函数
const handleError = (res, err, message = 'Database error') => {
  console.error(`${message}:`, err);
  return res.status(500).json({
    success: false,
    message: `${message}: ${err.message}`
  });
};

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

/**
 * 获取可用的考试模板列表
 * GET /api/exam-templates?type=<mock|ai_generated>&user_id=<id>
 */
router.get('/exam-templates', (req, res) => {
  const { type = 'mock', user_id } = req.query;
  
  // 官方考试不支持模板功能
  if (type === 'official') {
    return res.status(400).json({
      success: false,
      message: '官方考试不支持模板功能'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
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
    if (user_id) {
      sql += ` AND (creator_id = ? OR is_public = 1)`;
      params.push(user_id);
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
    if (user_id) {
      sql += ` AND (user_id = ? OR metadata LIKE '%"is_public":true%')`;
      params.push(user_id);
    } else {
      // 不指定用户时，只返回公开模板
      sql += ` AND metadata LIKE '%"is_public":true%'`;
    }
  }
  
  sql += ` ORDER BY created_at DESC, updated_at DESC`;
  
  db.all(sql, params, (err, templates) => {
    db.close();
    if (err) return handleError(res, err, '获取考试模板列表失败');
    
    // 处理模板数据，将JSON字符串解析为对象
    const processedTemplates = templates.map(template => {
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
    
    res.json({
      success: true,
      data: processedTemplates
    });
  });
});

/**
 * 将考试保存为模板
 * POST /api/exam-templates/:examId?type=<mock|ai_generated>
 */
router.post('/exam-templates/:examId', (req, res) => {
  const { examId } = req.params;
  const { type = 'mock', is_public = false } = req.query;
  const userId = req.user ? req.user.id : null;
  
  // 官方考试不支持保存为模板
  if (type === 'official') {
    return res.status(400).json({
      success: false,
      message: '官方考试不支持保存为模板'
    });
  }
  
  // 用户身份验证
  if (!userId) {
    return res.status(401).json({
      success: false,
      message: '需要用户认证才能保存模板'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
  const examTable = getExamTable(type);
  
  // 验证考试是否存在并且属于当前用户
  db.get(
    `SELECT * FROM ${examTable} WHERE id = ? ${type === 'mock' ? 'AND creator_id = ?' : 'AND user_id = ?'}`,
    [examId, userId],
    (err, exam) => {
      if (err) {
        db.close();
        return handleError(res, err, '查询考试失败');
      }
      
      if (!exam) {
        db.close();
        return res.status(404).json({
          success: false,
          message: '考试不存在或您无权将其保存为模板'
        });
      }
      
      // 开始事务
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        if (type === 'mock') {
          // 更新模拟考试为模板
          db.run(
            `UPDATE exam_mock SET is_template = 1, is_public = ? WHERE id = ?`,
            [is_public ? 1 : 0, examId],
            function(err) {
              if (err) {
                console.error('保存模拟考试为模板失败:', err);
                db.run('ROLLBACK');
                db.close();
                return handleError(res, err, '保存模板失败');
              }
              
              db.run('COMMIT');
              db.close();
              res.json({
                success: true,
                message: '考试已保存为模板',
                data: { id: examId, is_template: true, is_public }
              });
            }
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
          metadata.is_public = !!is_public;
          
          // 更新AI生成考试的元数据
          db.run(
            `UPDATE exam_ai_generated SET metadata = ? WHERE id = ?`,
            [JSON.stringify(metadata), examId],
            function(err) {
              if (err) {
                console.error('保存AI考试为模板失败:', err);
                db.run('ROLLBACK');
                db.close();
                return handleError(res, err, '保存模板失败');
              }
              
              db.run('COMMIT');
              db.close();
              res.json({
                success: true,
                message: 'AI考试已保存为模板',
                data: { id: examId, is_template: true, is_public }
              });
            }
          );
        }
      });
    }
  );
});

/**
 * 根据模板创建新考试
 * POST /api/exam-templates/:templateId/create?type=<mock|ai_generated>
 */
router.post('/exam-templates/:templateId/create', (req, res) => {
  const { templateId } = req.params;
  const { type = 'mock', title, description } = req.query;
  const userId = req.user ? req.user.id : null;
  
  // 用户身份验证
  if (!userId) {
    return res.status(401).json({
      success: false,
      message: '需要用户认证才能基于模板创建考试'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
  const examTable = getExamTable(type);
  
  // 验证模板是否存在
  const templateQuery = type === 'mock' 
    ? `SELECT * FROM exam_mock WHERE id = ? AND is_template = 1 AND (creator_id = ? OR is_public = 1)`
    : `SELECT * FROM exam_ai_generated WHERE id = ? AND metadata LIKE '%"is_template":true%' AND (user_id = ? OR metadata LIKE '%"is_public":true%')`;
  
  db.get(templateQuery, [templateId, userId], (err, template) => {
    if (err) {
      db.close();
      return handleError(res, err, '查询模板失败');
    }
    
    if (!template) {
      db.close();
      return res.status(404).json({
        success: false,
        message: '模板不存在或您无权使用'
      });
    }
    
    // 开始事务复制模板
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // 生成新考试ID
      const newExamId = uuidv4();
      
      if (type === 'mock') {
        // 复制模拟考试模板
        db.run(`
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
        ], function(err) {
          if (err) {
            console.error('从模板创建模拟考试失败:', err);
            db.run('ROLLBACK');
            db.close();
            return handleError(res, err, '创建考试失败');
          }
          
          // 获取模板的题目关联
          copyExamProblems();
        });
      } else if (type === 'ai_generated' || type === 'ai') {
        // 复制AI生成考试模板
        db.run(`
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
        ], function(err) {
          if (err) {
            console.error('从模板创建AI考试失败:', err);
            db.run('ROLLBACK');
            db.close();
            return handleError(res, err, '创建考试失败');
          }
          
          // 获取模板的题目关联
          copyExamProblems();
        });
      }
      
      // 复制模板的题目关联
      function copyExamProblems() {
        db.all(`
          SELECT problem_id, question_order, section, custom_score_rule 
          FROM exam_problems 
          WHERE exam_id = ? AND exam_type = ?
          ORDER BY question_order
        `, [templateId, type === 'ai_generated' ? 'ai' : type], (err, problems) => {
          if (err) {
            console.error('获取模板题目失败:', err);
            db.run('ROLLBACK');
            db.close();
            return handleError(res, err, '复制模板题目失败');
          }
          
          if (!problems || problems.length === 0) {
            // 没有题目也允许创建
            db.run('COMMIT');
            db.close();
            return res.status(201).json({
              success: true,
              message: '已从模板创建新考试(无题目)',
              data: { id: newExamId }
            });
          }
          
          // 插入所有题目关联
          const problemStmt = db.prepare(`
            INSERT INTO exam_problems (
              exam_id, exam_type, problem_id, question_order, section, custom_score_rule
            ) VALUES (?, ?, ?, ?, ?, ?)
          `);
          
          let insertedCount = 0;
          let errorCount = 0;
          
          problems.forEach(problem => {
            problemStmt.run(
              newExamId,
              type === 'ai_generated' ? 'ai' : type,
              problem.problem_id,
              problem.question_order,
              problem.section,
              problem.custom_score_rule,
              function(err) {
                if (err) {
                  console.error(`插入题目失败 (${problem.problem_id}):`, err);
                  errorCount++;
                } else {
                  insertedCount++;
                }
                
                // 检查是否所有题目都已处理
                if (insertedCount + errorCount === problems.length) {
                  problemStmt.finalize();
                  
                  if (errorCount > 0) {
                    console.error(`${errorCount}个题目插入失败`);
                    db.run('ROLLBACK');
                    db.close();
                    return handleError(res, new Error(`${errorCount}个题目插入失败`), '部分题目复制失败');
                  }
                  
                  db.run('COMMIT');
                  db.close();
                  
                  res.status(201).json({
                    success: true,
                    message: `已从模板创建新考试，复制了${insertedCount}个题目`,
                    data: { id: newExamId }
                  });
                }
              }
            );
          });
        });
      }
    });
  });
});

/**
 * 获取模板详情
 * GET /api/exam-templates/:templateId?type=<mock|ai_generated>
 */
router.get('/exam-templates/:templateId', (req, res) => {
  const { templateId } = req.params;
  const { type = 'mock' } = req.query;
  const userId = req.user ? req.user.id : null;
  
  const db = new sqlite3.Database(DB_PATH);
  const examTable = getExamTable(type);
  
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
  
  db.get(query, params, (err, template) => {
    if (err) {
      db.close();
      return handleError(res, err, '获取模板详情失败');
    }
    
    if (!template) {
      db.close();
      return res.status(404).json({
        success: false,
        message: '模板不存在或您无权访问'
      });
    }
    
    // 获取模板的题目关联
    db.all(`
      SELECT ep.problem_id, ep.question_order, ep.section, ep.custom_score_rule,
             p.title as problem_title, p.difficulty as problem_difficulty
      FROM exam_problems ep
      JOIN problems p ON ep.problem_id = p.id
      WHERE ep.exam_id = ? AND ep.exam_type = ?
      ORDER BY ep.question_order
    `, [templateId, type === 'ai_generated' ? 'ai' : type], (err, problems) => {
      db.close();
      
      if (err) {
        return handleError(res, err, '获取模板题目失败');
      }
      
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
      problems.forEach(problem => {
        try {
          if (problem.custom_score_rule) {
            problem.custom_score_rule = JSON.parse(problem.custom_score_rule);
          }
        } catch (e) {
          console.error('解析题目评分规则失败:', e);
        }
      });
      
      // 返回模板详情及其题目
      res.json({
        success: true,
        data: {
          ...template,
          problems
        }
      });
    });
  });
});

/**
 * 删除模板
 * DELETE /api/exam-templates/:templateId?type=<mock|ai_generated>
 */
router.delete('/exam-templates/:templateId', (req, res) => {
  const { templateId } = req.params;
  const { type = 'mock' } = req.query;
  const userId = req.user ? req.user.id : null;
  
  // 用户身份验证
  if (!userId) {
    return res.status(401).json({
      success: false,
      message: '需要用户认证才能删除模板'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
  
  // 验证模板所有权
  let ownershipQuery, params;
  if (type === 'mock') {
    ownershipQuery = `SELECT 1 FROM exam_mock WHERE id = ? AND creator_id = ? AND is_template = 1`;
    params = [templateId, userId];
  } else {
    ownershipQuery = `SELECT 1 FROM exam_ai_generated WHERE id = ? AND user_id = ? AND metadata LIKE '%"is_template":true%'`;
    params = [templateId, userId];
  }
  
  db.get(ownershipQuery, params, (err, result) => {
    if (err) {
      db.close();
      return handleError(res, err, '验证模板所有权失败');
    }
    
    if (!result) {
      db.close();
      return res.status(403).json({
        success: false,
        message: '您无权删除此模板'
      });
    }
    
    // 开始事务
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      if (type === 'mock') {
        // 将模板标记改为false而不是完全删除
        db.run(`UPDATE exam_mock SET is_template = 0 WHERE id = ?`, [templateId], function(err) {
          if (err) {
            console.error('移除模板标记失败:', err);
            db.run('ROLLBACK');
            db.close();
            return handleError(res, err, '删除模板失败');
          }
          
          db.run('COMMIT');
          db.close();
          res.json({
            success: true,
            message: '模板已删除',
            data: { id: templateId }
          });
        });
      } else {
        // 获取现有元数据
        db.get(`SELECT metadata FROM exam_ai_generated WHERE id = ?`, [templateId], (err, result) => {
          if (err) {
            console.error('获取AI模板元数据失败:', err);
            db.run('ROLLBACK');
            db.close();
            return handleError(res, err, '删除模板失败');
          }
          
          try {
            const metadata = JSON.parse(result.metadata || '{}');
            metadata.is_template = false; // 移除模板标记
            
            // 更新元数据
            db.run(
              `UPDATE exam_ai_generated SET metadata = ? WHERE id = ?`,
              [JSON.stringify(metadata), templateId],
              function(err) {
                if (err) {
                  console.error('更新AI模板元数据失败:', err);
                  db.run('ROLLBACK');
                  db.close();
                  return handleError(res, err, '删除模板失败');
                }
                
                db.run('COMMIT');
                db.close();
                res.json({
                  success: true,
                  message: '模板已删除',
                  data: { id: templateId }
                });
              }
            );
          } catch (e) {
            console.error('解析元数据失败:', e);
            db.run('ROLLBACK');
            db.close();
            return handleError(res, e, '处理模板元数据失败');
          }
        });
      }
    });
  });
});

module.exports = router;