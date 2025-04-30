/**
 * examsRoutes.js
 * 处理与考试相关的API请求，包括考试的查询、获取详情等操作。
 * 支持三种类型的考试：官方考试(official)、模拟考试(mock)和AI生成考试(ai_generated)
 */

const express = require('express');
const router = express.Router();
const { ExamRepository } = require('../data/repositories');

// 错误处理函数
const handleError = (res, err, message = 'Database error') => {
  console.error(`${message}:`, err);
  return res.status(500).json({
    error: true,
    message: `${message}: ${err.message}`
  });
};

// 获取考试数量
router.get('/exams/count', async (req, res) => {
  try {
    const { year, competitionId, type = 'official' } = req.query;
    
    // 验证考试类型是否有效
    const validTypes = ['official', 'mock', 'ai_generated'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        error: true,
        message: 'Invalid exam type. Must be one of: official, mock, ai_generated'
      });
    }
    
    const count = await ExamRepository.getCount({ year, competitionId, type });
    res.json({ count });
  } catch (err) {
    handleError(res, err, 'Error getting exam count');
  }
});

// 获取考试列表
router.get('/exams', async (req, res) => {
  try {
    const { page = 1, limit = 10, year, competitionId, lang = 'en', type = 'official' } = req.query;
    
    // 验证考试类型是否有效
    const validTypes = ['official', 'mock', 'ai_generated'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        error: true,
        message: 'Invalid exam type. Must be one of: official, mock, ai_generated'
      });
    }
    
    const options = {
      filters: { year, competitionId, type, lang },
      page: parseInt(page),
      pageSize: parseInt(limit),
      sortBy: 'year',
      sortOrder: 'DESC'
    };
    
    const result = await ExamRepository.getExams(options);
    
    res.json({
      exams: result.exams,
      pagination: {
        total: result.total,
        page: options.page,
        limit: options.pageSize,
        pages: result.totalPages
      }
    });
  } catch (err) {
    handleError(res, err, 'Error getting exams');
  }
});

// 获取具体考试详情
router.get('/exams/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { lang = 'en' } = req.query;
    
    const exam = await ExamRepository.getExamById(id, lang);
    
    if (!exam) {
      return res.status(404).json({ error: true, message: 'Exam not found' });
    }
    
    // 获取考试部分和题目
    const examWithSections = await ExamRepository.getExamWithSections(id);
    exam.sections = examWithSections.sections;
    
    res.json(exam);
  } catch (err) {
    handleError(res, err, 'Error getting exam');
  }
});

// 获取考试年份列表
router.get('/exams/years', async (req, res) => {
  try {
    const { competitionId, type = 'official' } = req.query;
    
    // 验证考试类型是否有效
    const validTypes = ['official', 'mock', 'ai_generated'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        error: true,
        message: 'Invalid exam type. Must be one of: official, mock, ai_generated'
      });
    }
    
    const years = await ExamRepository.getExamYears(competitionId, type);
    res.json(years);
  } catch (err) {
    handleError(res, err, 'Error getting exam years');
  }
});

module.exports = router;