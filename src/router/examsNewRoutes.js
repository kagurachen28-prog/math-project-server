/**
 * examsNewRoutes.js
 * 处理与考试相关的API请求，基于新的表结构
 * 支持三种类型的考试: official, mock, ai_generated
 */

const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// 数据库连接
const DB_PATH = path.join(__dirname, '..', '..', 'data', 'knowledge.db');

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
 * 获取考试数量
 * GET /api/exams/count?type=<official|mock|ai_generated>&year=<year>&competitionId=<id>
 */
router.get('/exams/count', (req, res) => {
  const { type = 'official', year, competitionId } = req.query;
  const examTable = getExamTable(type);

  const db = new sqlite3.Database(DB_PATH);
  let sql = `SELECT COUNT(*) as count FROM ${examTable} WHERE 1=1`;
  const params = [];
  
  if (year) {
    sql += ' AND year = ?';
    params.push(year);
  }
  
  if (competitionId) {
    sql += ' AND competition_id = ?';
    params.push(competitionId);
  }
  
  db.get(sql, params, (err, row) => {
    db.close();
    if (err) return handleError(res, err, '获取考试数量失败');
    res.json({ success: true, count: row.count });
  });
});

/**
 * 获取考试列表
 * GET /api/exams?type=<official|mock|ai_generated>&page=<page>&limit=<limit>&year=<year>&competitionId=<id>&lang=<en|zh>
 */
router.get('/exams', (req, res) => {
  const { 
    type = 'official', 
    page = 1, 
    limit = 10, 
    year, 
    competitionId, 
    lang = 'en' 
  } = req.query;
  
  const offset = (page - 1) * limit;
  const examTable = getExamTable(type);
  
  const db = new sqlite3.Database(DB_PATH);
  
  let sql;
  const params = (type === 'ai_generated' || type === 'mock') ? [] : [type, lang];
  
  // Different table structures for different exam types
  if (type === 'mock') {
    sql = `
      SELECT e.id, NULL as competition_name, NULL as year, 'mock' as paper_type, 
             e.duration_minutes,
             NULL as total_score, NULL as pass_score, e.created_at, e.updated_at,
             e.title, e.description
      FROM ${examTable} e
      WHERE 1=1
    `;
  } else if (type === 'ai_generated') {
    // For ai_generated table which has different columns
    sql = `
      SELECT e.id, e.competition_rule_id, NULL as year, 'ai_generated' as paper_type, 
             e.estimated_duration_minutes as duration_minutes,
             e.total_points as total_score, NULL as pass_score, e.generated_at as created_at, 
             e.generated_at as updated_at,
             e.title, e.description
      FROM ${examTable} e
      WHERE 1=1
    `;
  } else {
    // For official table
    sql = `
      SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
             e.total_score, e.pass_score, e.created_at, e.updated_at,
             ed.title, ed.description
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      WHERE 1=1
    `;
  }
  
  if (year && type !== 'ai_generated') {
    sql += ' AND e.year = ?';
    params.push(year);
  }
  
  if (competitionId) {
    if (type === 'mock') {
      // For mock exams, we can't filter by competition_id directly
      // We would need to join with competitions table to match by name
    } else if (type === 'ai_generated') {
      sql += ' AND e.competition_rule_id = ?';
      params.push(competitionId);
    } else {
      sql += ' AND e.competition_id = ?';
      params.push(competitionId);
    }
  }
  
  if (type === 'ai_generated') {
    sql += ' ORDER BY e.generated_at DESC LIMIT ? OFFSET ?';
  } else {
    sql += ' ORDER BY e.year DESC, e.created_at DESC LIMIT ? OFFSET ?';
  }
  params.push(parseInt(limit), parseInt(offset));
  
  db.all(sql, params, (err, rows) => {
    if (err) {
      db.close();
      return handleError(res, err, '获取考试列表失败');
    }
    
    // 获取总数以便分页
    let countSql = `SELECT COUNT(*) as count FROM ${examTable} WHERE 1=1`;
    const countParams = [];
    
    if (year && type !== 'ai_generated') {
      countSql += ' AND year = ?';
      countParams.push(year);
    }
    
    if (competitionId) {
      if (type === 'mock') {
        // Skip for mock
      } else if (type === 'ai_generated') {
        countSql += ' AND competition_rule_id = ?';
        countParams.push(competitionId);
      } else {
        countSql += ' AND competition_id = ?';
        countParams.push(competitionId);
      }
    }
    
    db.get(countSql, countParams, (err, countRow) => {
      db.close();
      if (err) return handleError(res, err, '获取考试计数失败');
      
      res.json({
        success: true,
        data: rows,
        pagination: {
          total: countRow.count,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(countRow.count / limit)
        }
      });
    });
  });
});

/**
 * 获取考试详情
 * GET /api/exams/:id?type=<official|mock|ai_generated>&lang=<en|zh>
 */
router.get('/exams/:id', (req, res) => {
  const { id } = req.params;
  const { type = 'official', lang = 'en' } = req.query;
  
  const examTable = getExamTable(type);
  const db = new sqlite3.Database(DB_PATH);
  
  // 获取考试基本信息和详情
  let sql;
  if (type === 'official') {
    sql = `
      SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
             NULL as created_at, NULL as updated_at,
             ed.title, ed.description
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      WHERE e.id = ?
    `;
  } else if (type === 'ai_generated') {
    sql = `
      SELECT e.id, e.competition_id, e.year, NULL as paper_type, e.duration_minutes,
             e.generated_at as created_at, NULL as updated_at,
             ed.title, ed.description
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      WHERE e.id = ?
    `;
  } else {
    sql = `
      SELECT e.id, NULL as competition_id, NULL as year, NULL as paper_type, e.duration_minutes,
             e.created_at, e.updated_at,
             ed.title, ed.description
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      WHERE e.id = ?
    `;
  }
  
  db.get(sql, [type, lang, id], (err, exam) => {
    if (err) {
      db.close();
      return handleError(res, err, '获取考试详情失败');
    }
    
    if (!exam) {
      db.close();
      return res.status(404).json({ success: false, message: '考试未找到' });
    }
    
    // 获取考试段落
    db.all(
      `SELECT id, section_index, title, instructions, max_score, time_minutes
       FROM exam_sections
       WHERE exam_id = ? AND exam_type = ?
       ORDER BY section_index`,
      [id, type],
      (err, sections) => {
        if (err) {
          db.close();
          return handleError(res, err, '获取考试段落失败');
        }
        
        // 获取考试题目
        db.all(
          `SELECT ep.id, ep.problem_id, ep.section_id, ep.problem_index, ep.points, ep.is_bonus
           FROM exam_problems ep
           WHERE ep.exam_id = ? AND ep.exam_type = ?
           ORDER BY ep.problem_index`,
          [id, type],
          (err, problems) => {
            db.close();
            if (err) return handleError(res, err, '获取考试题目失败');
            
            // 将题目按段落分组
            const sectionsWithProblems = sections.map(section => {
              section.problems = problems.filter(p => p.section_id === section.id);
              return section;
            });
            
            exam.sections = sectionsWithProblems;
            
            // 添加特定类型考试的额外数据
            if (type === 'ai_generated') {
              // 查询 AI 生成考试的额外信息
              const db2 = new sqlite3.Database(DB_PATH);
              db2.get(
                `SELECT prompt, model_version FROM exam_ai_generated WHERE id = ?`,
                [id],
                (err, aiData) => {
                  db2.close();
                  if (err) return handleError(res, err, '获取AI考试额外数据失败');
                  
                  if (aiData) {
                    exam.prompt = aiData.prompt;
                    exam.model_version = aiData.model_version;
                  }
                  
                  return res.json({ success: true, data: exam });
                }
              );
            } else {
              return res.json({ success: true, data: exam });
            }
          }
        );
      }
    );
  });
});

/**
 * 创建新考试
 * POST /api/exams?type=<official|mock|ai_generated>
 */
router.post('/exams', (req, res) => {
  const { type = 'official' } = req.query;
  const {
    competition_id,
    year,
    paper_type,
    duration_minutes,
    total_score = 100,
    pass_score,
    title,
    description,
    sections = [],
    prompt,
    model_version
  } = req.body;
  
  // 验证必填字段
  if (!competition_id || !year || !paper_type) {
    return res.status(400).json({
      success: false,
      message: '竞赛ID、年份和试卷类型为必填项'
    });
  }
  
  const examTable = getExamTable(type);
  const db = new sqlite3.Database(DB_PATH);
  
  // 开始事务
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // 生成考试ID
    const examId = uuidv4();
    
    // 插入考试基本信息
    let examSQL = '';
    let examParams = [];
    
    if (type === 'official') {
      examSQL = `
        INSERT INTO exam_official (
          id, competition_id, year, paper_type, duration_minutes, 
          total_score, pass_score, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      `;
      examParams = [
        examId, competition_id, year, paper_type, 
        duration_minutes || 60, total_score, pass_score
      ];
    } else if (type === 'mock') {
      examSQL = `
        INSERT INTO exam_mock (
          id, competition_id, year, paper_type, duration_minutes, 
          total_score, pass_score, user_id, is_public,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      `;
      examParams = [
        examId, competition_id, year, paper_type, 
        duration_minutes || 60, total_score, pass_score,
        req.user ? req.user.id : null, false
      ];
    } else if (type === 'ai_generated' || type === 'ai') {
      examSQL = `
        INSERT INTO exam_ai_generated (
          id, competition_id, year, paper_type, duration_minutes, 
          total_score, pass_score, prompt, model_version, user_id, is_public,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      `;
      examParams = [
        examId, competition_id, year, paper_type, 
        duration_minutes || 60, total_score, pass_score,
        prompt, model_version, req.user ? req.user.id : null, false
      ];
    }
    
    db.run(examSQL, examParams, function(err) {
      if (err) {
        console.error('创建考试失败:', err);
        db.run('ROLLBACK');
        db.close();
        return handleError(res, err, '创建考试失败');
      }
      
      // 处理标题和描述
      const detailsPromises = [];
      
      // 处理英文详情
      if (title && title.en) {
        detailsPromises.push(
          new Promise((resolve, reject) => {
            db.run(
              `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
               VALUES (?, ?, ?, ?, ?)`,
              [examId, type, 'en', title.en, description ? description.en : null],
              (err) => err ? reject(err) : resolve()
            );
          })
        );
      }
      
      // 处理中文详情
      if (title && title.zh) {
        detailsPromises.push(
          new Promise((resolve, reject) => {
            db.run(
              `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
               VALUES (?, ?, ?, ?, ?)`,
              [examId, type, 'zh', title.zh, description ? description.zh : null],
              (err) => err ? reject(err) : resolve()
            );
          })
        );
      }
      
      // 执行插入详情
      Promise.all(detailsPromises)
        .then(() => {
          // 处理考试段落和题目
          const sectionPromises = [];
          
          sections.forEach((section, idx) => {
            sectionPromises.push(
              new Promise((resolve, reject) => {
                // 插入段落
                db.run(
                  `INSERT INTO exam_sections 
                  (exam_id, exam_type, section_index, title, instructions, max_score, time_minutes)
                  VALUES (?, ?, ?, ?, ?, ?, ?)`,
                  [
                    examId, 
                    type, 
                    section.section_index || idx + 1,
                    section.title,
                    section.instructions,
                    section.max_score,
                    section.time_minutes
                  ],
                  function(err) {
                    if (err) return reject(err);
                    
                    const sectionId = this.lastID;
                    const problemPromises = [];
                    
                    // 如果段落包含题目，则插入题目
                    if (section.problems && section.problems.length > 0) {
                      section.problems.forEach((problem, pIdx) => {
                        problemPromises.push(
                          new Promise((resolve, reject) => {
                            db.run(
                              `INSERT INTO exam_problems 
                              (exam_id, exam_type, section_id, problem_id, problem_index, points, is_bonus)
                              VALUES (?, ?, ?, ?, ?, ?, ?)`,
                              [
                                examId,
                                type,
                                sectionId,
                                problem.problem_id,
                                problem.problem_index || pIdx + 1,
                                problem.points || 1,
                                problem.is_bonus || false
                              ],
                              (err) => err ? reject(err) : resolve()
                            );
                          })
                        );
                      });
                    }
                    
                    Promise.all(problemPromises)
                      .then(() => resolve())
                      .catch(err => reject(err));
                  }
                );
              })
            );
          });
          
          Promise.all(sectionPromises)
            .then(() => {
              db.run('COMMIT');
              db.close();
              res.status(201).json({
                success: true,
                message: '考试创建成功',
                data: { id: examId }
              });
            })
            .catch(err => {
              console.error('创建考试段落或题目失败:', err);
              db.run('ROLLBACK');
              db.close();
              return handleError(res, err, '创建考试段落或题目失败');
            });
        })
        .catch(err => {
          console.error('创建考试详情失败:', err);
          db.run('ROLLBACK');
          db.close();
          return handleError(res, err, '创建考试详情失败');
        });
    });
  });
});

/**
 * 更新考试
 * PUT /api/exams/:id?type=<official|mock|ai_generated>
 */
router.put('/exams/:id', (req, res) => {
  const { id } = req.params;
  const { type = 'official' } = req.query;
  const {
    competition_id,
    year,
    paper_type,
    duration_minutes,
    total_score,
    pass_score,
    title,
    description,
    prompt,
    model_version
  } = req.body;
  
  const examTable = getExamTable(type);
  const db = new sqlite3.Database(DB_PATH);
  
  // 检查考试是否存在
  db.get(`SELECT id FROM ${examTable} WHERE id = ?`, [id], (err, row) => {
    if (err) {
      db.close();
      return handleError(res, err, '检查考试存在性失败');
    }
    
    if (!row) {
      db.close();
      return res.status(404).json({ success: false, message: '考试未找到' });
    }
    
    // 开始事务
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // 构建更新SQL
      const updates = [];
      const params = [];
      
      if (competition_id !== undefined) {
        updates.push('competition_id = ?');
        params.push(competition_id);
      }
      
      if (year !== undefined) {
        updates.push('year = ?');
        params.push(year);
      }
      
      if (paper_type !== undefined) {
        updates.push('paper_type = ?');
        params.push(paper_type);
      }
      
      if (duration_minutes !== undefined) {
        updates.push('duration_minutes = ?');
        params.push(duration_minutes);
      }
      
      if (total_score !== undefined) {
        updates.push('total_score = ?');
        params.push(total_score);
      }
      
      if (pass_score !== undefined) {
        updates.push('pass_score = ?');
        params.push(pass_score);
      }
      
      // AI考试特有字段
      if (type === 'ai_generated' || type === 'ai') {
        if (prompt !== undefined) {
          updates.push('prompt = ?');
          params.push(prompt);
        }
        
        if (model_version !== undefined) {
          updates.push('model_version = ?');
          params.push(model_version);
        }
      }
      
      updates.push('updated_at = datetime("now")');
      params.push(id);
      
      // 如果有更新字段
      if (updates.length > 1) { // 至少有updated_at
        const sql = `UPDATE ${examTable} SET ${updates.join(', ')} WHERE id = ?`;
        
        db.run(sql, params, function(err) {
          if (err) {
            console.error('更新考试基本信息失败:', err);
            db.run('ROLLBACK');
            db.close();
            return handleError(res, err, '更新考试基本信息失败');
          }
          
          // 继续处理详情更新
          updateDetails();
        });
      } else {
        // 没有基本信息更新，直接处理详情
        updateDetails();
      }
      
      // 更新详情
      function updateDetails() {
        const detailsPromises = [];
        
        // 更新英文详情
        if (title && title.en !== undefined) {
          detailsPromises.push(
            new Promise((resolve, reject) => {
              db.get(`SELECT 1 FROM exam_details WHERE exam_id = ? AND exam_type = ? AND language = ?`, 
                [id, type, 'en'], (err, row) => {
                  if (err) return reject(err);
                  
                  if (row) {
                    // 更新
                    db.run(
                      `UPDATE exam_details SET title = ?, description = ? 
                       WHERE exam_id = ? AND exam_type = ? AND language = ?`,
                      [title.en, description ? description.en : null, id, type, 'en'],
                      (err) => err ? reject(err) : resolve()
                    );
                  } else {
                    // 插入
                    db.run(
                      `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
                       VALUES (?, ?, ?, ?, ?)`,
                      [id, type, 'en', title.en, description ? description.en : null],
                      (err) => err ? reject(err) : resolve()
                    );
                  }
                });
            })
          );
        }
        
        // 更新中文详情
        if (title && title.zh !== undefined) {
          detailsPromises.push(
            new Promise((resolve, reject) => {
              db.get(`SELECT 1 FROM exam_details WHERE exam_id = ? AND exam_type = ? AND language = ?`, 
                [id, type, 'zh'], (err, row) => {
                  if (err) return reject(err);
                  
                  if (row) {
                    // 更新
                    db.run(
                      `UPDATE exam_details SET title = ?, description = ? 
                       WHERE exam_id = ? AND exam_type = ? AND language = ?`,
                      [title.zh, description ? description.zh : null, id, type, 'zh'],
                      (err) => err ? reject(err) : resolve()
                    );
                  } else {
                    // 插入
                    db.run(
                      `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
                       VALUES (?, ?, ?, ?, ?)`,
                      [id, type, 'zh', title.zh, description ? description.zh : null],
                      (err) => err ? reject(err) : resolve()
                    );
                  }
                });
            })
          );
        }
        
        // 执行详情更新
        if (detailsPromises.length > 0) {
          Promise.all(detailsPromises)
            .then(() => {
              db.run('COMMIT');
              db.close();
              res.json({
                success: true,
                message: '考试更新成功',
                data: { id }
              });
            })
            .catch(err => {
              console.error('更新考试详情失败:', err);
              db.run('ROLLBACK');
              db.close();
              return handleError(res, err, '更新考试详情失败');
            });
        } else {
          db.run('COMMIT');
          db.close();
          res.json({
            success: true,
            message: '考试更新成功',
            data: { id }
          });
        }
      }
    });
  });
});

/**
 * 删除考试
 * DELETE /api/exams/:id?type=<official|mock|ai_generated>
 */
router.delete('/exams/:id', (req, res) => {
  const { id } = req.params;
  const { type = 'official' } = req.query;
  
  const examTable = getExamTable(type);
  const db = new sqlite3.Database(DB_PATH);
  
  // 开始事务
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // 删除考试题目
    db.run(`DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = ?`, 
      [id, type], function(err) {
        if (err) {
          console.error('删除考试题目失败:', err);
          db.run('ROLLBACK');
          db.close();
          return handleError(res, err, '删除考试题目失败');
        }
        
        // 删除考试段落
        db.run(`DELETE FROM exam_sections WHERE exam_id = ? AND exam_type = ?`, 
          [id, type], function(err) {
            if (err) {
              console.error('删除考试段落失败:', err);
              db.run('ROLLBACK');
              db.close();
              return handleError(res, err, '删除考试段落失败');
            }
            
            // 删除考试详情
            db.run(`DELETE FROM exam_details WHERE exam_id = ? AND exam_type = ?`, 
              [id, type], function(err) {
                if (err) {
                  console.error('删除考试详情失败:', err);
                  db.run('ROLLBACK');
                  db.close();
                  return handleError(res, err, '删除考试详情失败');
                }
                
                // 删除考试
                db.run(`DELETE FROM ${examTable} WHERE id = ?`, 
                  [id], function(err) {
                    if (err) {
                      console.error('删除考试失败:', err);
                      db.run('ROLLBACK');
                      db.close();
                      return handleError(res, err, '删除考试失败');
                    }
                    
                    // 检查是否找到考试
                    if (this.changes === 0) {
                      db.run('ROLLBACK');
                      db.close();
                      return res.status(404).json({
                        success: false,
                        message: '考试未找到'
                      });
                    }
                    
                    // 提交事务
                    db.run('COMMIT');
                    db.close();
                    res.json({
                      success: true,
                      message: '考试删除成功',
                      data: { id }
                    });
                  });
              });
          });
      });
  });
});

/**
 * 按竞赛获取考试
 * GET /api/exams/by-competition/:competitionId?type=<official|mock|ai_generated>&year=<year>&lang=<en|zh>
 */
router.get('/exams/by-competition/:competitionId', (req, res) => {
  const { competitionId } = req.params;
  const { type = 'official', year, lang = 'en' } = req.query;
  
  const examTable = getExamTable(type);
  const db = new sqlite3.Database(DB_PATH);
  
  let sql = `
    SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
           e.created_at, e.updated_at,
           ed.title, ed.description
    FROM ${examTable} e
    LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
    WHERE e.competition_id = ?
  `;
  
  const params = [type, lang, competitionId];
  
  if (year) {
    sql += ' AND e.year = ?';
    params.push(year);
  }
  
  sql += ' ORDER BY e.year DESC, e.created_at DESC';
  
  db.all(sql, params, (err, exams) => {
    db.close();
    if (err) return handleError(res, err, '获取竞赛考试列表失败');
    
    res.json({
      success: true,
      data: exams
    });
  });
});

/**
 * 按年份获取考试
 * GET /api/exams/by-year/:year?type=<official|mock|ai_generated>&lang=<en|zh>
 */
router.get('/exams/by-year/:year', (req, res) => {
  const { year } = req.params;
  const { type = 'official', lang = 'en' } = req.query;
  
  const examTable = getExamTable(type);
  const db = new sqlite3.Database(DB_PATH);
  
  let sql = `
    SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
           e.created_at, e.updated_at,
           ed.title, ed.description,
           c.name as competition_name
    FROM ${examTable} e
    LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
    LEFT JOIN competitions c ON e.competition_id = c.id
    WHERE e.year = ?
    ORDER BY e.created_at DESC
  `;
  
  db.all(sql, [type, lang, year], (err, exams) => {
    db.close();
    if (err) return handleError(res, err, '获取年份考试列表失败');
    
    res.json({
      success: true,
      data: exams
    });
  });
});

/**
 * 获取所有考试年份
 * GET /api/exams/years?type=<official|mock|ai_generated>&competitionId=<id>
 */
router.get('/exams/years', (req, res) => {
  const { type = 'official', competitionId } = req.query;
  
  const examTable = getExamTable(type);
  const db = new sqlite3.Database(DB_PATH);
  
  let sql = `SELECT DISTINCT year FROM ${examTable} WHERE 1=1`;
  const params = [];
  
  if (competitionId) {
    sql += ' AND competition_id = ?';
    params.push(competitionId);
  }
  
  sql += ' ORDER BY year DESC';
  
  db.all(sql, params, (err, years) => {
    db.close();
    if (err) return handleError(res, err, '获取考试年份失败');
    
    res.json({
      success: true,
      data: years.map(y => y.year)
    });
  });
});

/**
 * 获取考试的题目列表
 * GET /api/exams/:id/problems?type=<official|mock|ai_generated>
 */
router.get('/exams/:id/problems', (req, res) => {
  const { id } = req.params;
  const { type = 'official' } = req.query;
  
  const db = new sqlite3.Database(DB_PATH);
  
  const sql = `
    SELECT 
      ep.id as exam_problem_id,
      ep.problem_id,
      ep.section_id,
      ep.problem_index,
      ep.points,
      ep.is_bonus,
      p.title,
      p.competition_id,
      p.year,
      p.difficulty,
      c.name as competition_name
    FROM exam_problems ep
    JOIN problems p ON ep.problem_id = p.id
    LEFT JOIN competitions c ON p.competition_id = c.id
    WHERE ep.exam_id = ? AND ep.exam_type = ?
    ORDER BY ep.problem_index
  `;
  
  db.all(sql, [id, type], (err, problems) => {
    db.close();
    if (err) return handleError(res, err, '获取考试题目失败');
    
    res.json({
      success: true,
      data: problems
    });
  });
});

/**
 * 更新考试的题目列表
 * PUT /api/exams/:id/problems?type=<official|mock|ai_generated>
 * Body: { problems: [{ problem_id, order_index, points }] }
 */
router.put('/exams/:id/problems', (req, res) => {
  const { id } = req.params;
  const { type = 'official' } = req.query;
  const { problems } = req.body;
  
  if (!problems || !Array.isArray(problems)) {
    return res.status(400).json({
      success: false,
      message: 'Problems array is required'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
  
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // 先删除现有的题目
    db.run(
      'DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = ?',
      [id, type],
      (err) => {
        if (err) {
          db.run('ROLLBACK');
          db.close();
          return handleError(res, err, '删除现有题目失败');
        }
        
        // 插入新的题目
        const insertPromises = problems.map((problem, index) => {
          return new Promise((resolve, reject) => {
            db.run(
              `INSERT INTO exam_problems 
              (exam_id, exam_type, problem_id, problem_index, points, is_bonus)
              VALUES (?, ?, ?, ?, ?, ?)`,
              [
                id,
                type,
                problem.problem_id,
                problem.order_index || index + 1,
                problem.points || 1,
                problem.is_bonus || 0
              ],
              (err) => err ? reject(err) : resolve()
            );
          });
        });
        
        Promise.all(insertPromises)
          .then(() => {
            db.run('COMMIT');
            db.close();
            res.json({
              success: true,
              message: '考试题目更新成功'
            });
          })
          .catch((err) => {
            db.run('ROLLBACK');
            db.close();
            handleError(res, err, '插入题目失败');
          });
      }
    );
  });
});

/**
 * 添加题目到考试
 * POST /api/exams/:id/problems?type=<official|mock|ai_generated>
 * Body: { problem_id, points, is_bonus }
 */
router.post('/exams/:id/problems', (req, res) => {
  const { id } = req.params;
  const { type = 'official' } = req.query;
  const { problem_id, points = 1, is_bonus = false } = req.body;
  
  if (!problem_id) {
    return res.status(400).json({
      success: false,
      message: 'Problem ID is required'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
  
  // 获取当前最大的problem_index
  db.get(
    `SELECT MAX(problem_index) as max_index 
     FROM exam_problems 
     WHERE exam_id = ? AND exam_type = ?`,
    [id, type],
    (err, row) => {
      if (err) {
        db.close();
        return handleError(res, err, '获取题目索引失败');
      }
      
      const newIndex = (row.max_index || 0) + 1;
      
      db.run(
        `INSERT INTO exam_problems 
        (exam_id, exam_type, problem_id, problem_index, points, is_bonus)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [id, type, problem_id, newIndex, points, is_bonus ? 1 : 0],
        function(err) {
          db.close();
          if (err) return handleError(res, err, '添加题目失败');
          
          res.json({
            success: true,
            message: '题目添加成功',
            data: {
              id: this.lastID,
              problem_index: newIndex
            }
          });
        }
      );
    }
  );
});

/**
 * 从考试中删除题目
 * DELETE /api/exams/:id/problems/:problemId?type=<official|mock|ai_generated>
 */
router.delete('/exams/:id/problems/:problemId', (req, res) => {
  const { id, problemId } = req.params;
  const { type = 'official' } = req.query;
  
  const db = new sqlite3.Database(DB_PATH);
  
  db.run(
    `DELETE FROM exam_problems 
     WHERE exam_id = ? AND exam_type = ? AND problem_id = ?`,
    [id, type, problemId],
    function(err) {
      db.close();
      if (err) return handleError(res, err, '删除题目失败');
      
      if (this.changes === 0) {
        return res.status(404).json({
          success: false,
          message: '题目未找到'
        });
      }
      
      res.json({
        success: true,
        message: '题目删除成功'
      });
    }
  );
});

// 导出路由
/**
 * Get available exam topics
 * GET /api/topics
 */
router.get('/topics', (req, res) => {
  const topics = [
    { id: 'algebra', name: 'Algebra' },
    { id: 'geometry', name: 'Geometry' },
    { id: 'number_theory', name: 'Number Theory' },
    { id: 'counting', name: 'Counting & Combinatorics' },
    { id: 'probability', name: 'Probability' },
    { id: 'trigonometry', name: 'Trigonometry' },
    { id: 'calculus', name: 'Calculus' },
    { id: 'statistics', name: 'Statistics' }
  ];
  
  res.json(topics);
});

module.exports = router;