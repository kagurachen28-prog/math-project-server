/**
 * examsRoutes.js
 * 处理与考试相关的API请求，包括考试的查询、获取详情等操作。
 * 支持三种类型的考试：官方考试(official)、模拟考试(mock)和AI生成考试(ai_generated)
 */

const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// 数据库连接
const db = new sqlite3.Database(
  path.join(__dirname, '..', 'knowledge.db'),
  sqlite3.OPEN_READWRITE,
  (err) => {
    if (err) {
      console.error('Error connecting to database:', err.message);
    } else {
      console.log('Connected to the database');
    }
  }
);

// 错误处理函数
const handleError = (res, err, message = 'Database error') => {
  console.error(`${message}:`, err);
  return res.status(500).json({
    error: true,
    message: `${message}: ${err.message}`
  });
};

// 获取考试数量
router.get('/exams/count', (req, res) => {
  const { year, competitionId, type = 'official' } = req.query;
  
  // 验证考试类型是否有效
  const validTypes = ['official', 'mock', 'ai_generated'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({
      error: true,
      message: 'Invalid exam type. Must be one of: official, mock, ai_generated'
    });
  }
  
  let sql = `SELECT COUNT(*) as count FROM exams WHERE type = ?`;
  const params = [type];
  
  if (year) {
    sql += ' AND year = ?';
    params.push(year);
  }
  
  if (competitionId) {
    sql += ' AND competition_id = ?';
    params.push(competitionId);
  }
  
  db.get(sql, params, (err, row) => {
    if (err) return handleError(res, err, 'Error getting exam count');
    res.json({ count: row.count });
  });
});

// 获取考试列表
router.get('/exams', (req, res) => {
  const { page = 1, limit = 10, year, competitionId, lang = 'en', type = 'official' } = req.query;
  const offset = (page - 1) * limit;
  
  // 验证考试类型是否有效
  const validTypes = ['official', 'mock', 'ai_generated'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({
      error: true,
      message: 'Invalid exam type. Must be one of: official, mock, ai_generated'
    });
  }
  
  let sql = `
    SELECT e.id, e.competition_id, e.year, e.month, e.day, e.level, e.type,
           e.created_at, e.updated_at, 
           ed.title, ed.description
    FROM exams e
    JOIN exam_details ed ON e.id = ed.exam_id AND ed.language = ?
    WHERE e.type = ?
  `;
  
  const params = [lang, type];
  
  if (year) {
    sql += ' AND e.year = ?';
    params.push(year);
  }
  
  if (competitionId) {
    sql += ' AND e.competition_id = ?';
    params.push(competitionId);
  }
  
  sql += ' ORDER BY e.year DESC, e.month DESC, e.day DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));
  
  db.all(sql, params, (err, rows) => {
    if (err) return handleError(res, err, 'Error getting exams');
    
    // 获取总数以便分页
    let countSql = `SELECT COUNT(*) as count FROM exams WHERE type = ?`;
    const countParams = [type];
    
    if (year) {
      countSql += ' AND year = ?';
      countParams.push(year);
    }
    
    if (competitionId) {
      countSql += ' AND competition_id = ?';
      countParams.push(competitionId);
    }
    
    db.get(countSql, countParams, (err, countRow) => {
      if (err) return handleError(res, err, 'Error getting exam count');
      
      res.json({
        exams: rows,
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

// 获取具体考试详情
router.get('/exams/:id', (req, res) => {
  const { id } = req.params;
  const { lang = 'en' } = req.query;
  
  // 获取考试基本信息和详情
  const sql = `
    SELECT e.id, e.competition_id, e.year, e.month, e.day, e.level, e.type,
           e.created_at, e.updated_at, 
           ed.title, ed.description
    FROM exams e
    JOIN exam_details ed ON e.id = ed.exam_id AND ed.language = ?
    WHERE e.id = ?
  `;
  
  db.get(sql, [lang, id], (err, exam) => {
    if (err) return handleError(res, err, 'Error getting exam');
    if (!exam) return res.status(404).json({ error: true, message: 'Exam not found' });
    
    // 获取考试部分和题目
    const sectionsSql = `
      SELECT es.id, es.name, es.order_num,
             (SELECT COUNT(*) FROM exam_problems ep WHERE ep.section_id = es.id) as problem_count
      FROM exam_sections es
      WHERE es.exam_id = ?
      ORDER BY es.order_num
    `;
    
    db.all(sectionsSql, [id], (err, sections) => {
      if (err) return handleError(res, err, 'Error getting exam sections');
      
      // 为每个部分获取题目
      const fetchProblemsForSections = sections.map(section => {
        return new Promise((resolve, reject) => {
          const problemsSql = `
            SELECT ep.id, ep.problem_id, ep.section_id, ep.order_num, ep.points
            FROM exam_problems ep
            WHERE ep.section_id = ?
            ORDER BY ep.order_num
          `;
          
          db.all(problemsSql, [section.id], (err, problems) => {
            if (err) return reject(err);
            section.problems = problems;
            resolve(section);
          });
        });
      });
      
      Promise.all(fetchProblemsForSections)
        .then(sectionsWithProblems => {
          exam.sections = sectionsWithProblems;
          res.json(exam);
        })
        .catch(err => handleError(res, err, 'Error getting exam problems'));
    });
  });
});

// 获取考试年份列表
router.get('/exams/years', (req, res) => {
  const { competitionId, type = 'official' } = req.query;
  
  // 验证考试类型是否有效
  const validTypes = ['official', 'mock', 'ai_generated'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({
      error: true,
      message: 'Invalid exam type. Must be one of: official, mock, ai_generated'
    });
  }
  
  let sql = `SELECT DISTINCT year FROM exams WHERE type = ?`;
  const params = [type];
  
  if (competitionId) {
    sql += ' AND competition_id = ?';
    params.push(competitionId);
  }
  
  sql += ' ORDER BY year DESC';
  
  db.all(sql, params, (err, rows) => {
    if (err) return handleError(res, err, 'Error getting exam years');
    
    const years = rows.map(row => row.year);
    res.json(years);
  });
});

module.exports = router;