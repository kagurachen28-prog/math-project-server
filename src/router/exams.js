const express = require('express');
const router = express.Router();
const ExamModel = require('../models/ExamModel');
const { authenticateToken, checkAdminRole } = require('../middleware/auth');

/**
 * @route GET /api/exams/official
 * @description Get list of official exams
 * @access Public
 */
router.get('/official', async (req, res) => {
  try {
    const filters = {
      competition_id: req.query.competition_id,
      year: req.query.year,
      language: req.query.language || 'en',
      is_archived: req.query.is_archived === 'true'
    };
    
    const exams = await ExamModel.getOfficialExams(filters);
    res.json(exams);
  } catch (error) {
    console.error('Error fetching official exams:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route GET /api/exams/official/:id
 * @description Get a specific official exam by ID
 * @access Public
 */
router.get('/official/:id', async (req, res) => {
  try {
    const exam = await ExamModel.getOfficialExamById(
      req.params.id, 
      req.query.language || 'en'
    );
    
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }
    
    res.json(exam);
  } catch (error) {
    console.error('Error fetching official exam:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route POST /api/exams/official
 * @description Create a new official exam
 * @access Admin
 */
router.post('/official', authenticateToken, checkAdminRole, async (req, res) => {
  try {
    const newExam = await ExamModel.createOfficialExam(req.body);
    res.status(201).json(newExam);
  } catch (error) {
    console.error('Error creating official exam:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route GET /api/exams/mock
 * @description Get list of mock exams
 * @access Public (with filtering for private exams)
 */
router.get('/mock', async (req, res) => {
  try {
    const filters = {
      competition_id: req.query.competition_id,
      year: req.query.year,
      language: req.query.language || 'en'
    };
    
    // If user is authenticated, allow filtering by user_id
    if (req.user) {
      if (req.query.user_id) {
        filters.user_id = req.query.user_id;
      }
      
      // If user wants their own exams, include private ones
      if (req.query.user_id && req.query.user_id == req.user.id) {
        // Don't filter by is_public
      } else {
        filters.is_public = true; // Only show public exams for other users
      }
    } else {
      filters.is_public = true; // Unauthenticated users only see public exams
    }
    
    const exams = await ExamModel.getMockExams(filters);
    res.json(exams);
  } catch (error) {
    console.error('Error fetching mock exams:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route POST /api/exams/mock
 * @description Create a new mock exam
 * @access Authenticated
 */
router.post('/mock', authenticateToken, async (req, res) => {
  try {
    // Ensure user_id is set to the authenticated user
    const examData = {
      ...req.body,
      user_id: req.user.id
    };
    
    const newExam = await ExamModel.createMockExam(examData);
    res.status(201).json(newExam);
  } catch (error) {
    console.error('Error creating mock exam:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route GET /api/exams/ai-generated
 * @description Get list of AI-generated exams
 * @access Public (with filtering for private exams)
 */
router.get('/ai-generated', async (req, res) => {
  try {
    const filters = {
      competition_id: req.query.competition_id,
      year: req.query.year,
      language: req.query.language || 'en'
    };
    
    // If user is authenticated, allow filtering by user_id
    if (req.user) {
      if (req.query.user_id) {
        filters.user_id = req.query.user_id;
      }
      
      // If user wants their own exams, include private ones
      if (req.query.user_id && req.query.user_id == req.user.id) {
        // Don't filter by is_public
      } else {
        filters.is_public = true; // Only show public exams for other users
      }
    } else {
      filters.is_public = true; // Unauthenticated users only see public exams
    }
    
    const exams = await ExamModel.getAIGeneratedExams(filters);
    res.json(exams);
  } catch (error) {
    console.error('Error fetching AI-generated exams:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route POST /api/exams/ai-generated
 * @description Create a new AI-generated exam
 * @access Authenticated
 */
router.post('/ai-generated', authenticateToken, async (req, res) => {
  try {
    // Ensure user_id is set to the authenticated user
    const examData = {
      ...req.body,
      user_id: req.user.id
    };
    
    const newExam = await ExamModel.createAIGeneratedExam(examData);
    res.status(201).json(newExam);
  } catch (error) {
    console.error('Error creating AI-generated exam:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route POST /api/exams/:type/:id/problems
 * @description Add problems to an exam
 * @access Authenticated (with ownership verification)
 */
router.post('/:type/:id/problems', authenticateToken, async (req, res) => {
  try {
    const { type, id } = req.params;
    const problems = req.body.problems;
    
    if (!['official', 'mock', 'ai-generated'].includes(type)) {
      return res.status(400).json({ message: 'Invalid exam type' });
    }
    
    // Verify ownership or admin role for non-official exams
    if (type !== 'official') {
      const examType = type === 'ai-generated' ? 'ai_generated' : type;
      const examTable = `exam_${examType}`;
      
      // Query to check exam ownership
      const query = `SELECT user_id FROM ${examTable} WHERE id = ?`;
      const exam = await new Promise((resolve, reject) => {
        req.app.locals.db.get(query, [id], (err, row) => {
          if (err) return reject(err);
          resolve(row);
        });
      });
      
      // Check if user has permission
      if (!exam || (exam.user_id !== req.user.id && !req.user.roles.includes('admin'))) {
        return res.status(403).json({ message: 'Not authorized to modify this exam' });
      }
    } else {
      // Only admins can modify official exams
      if (!req.user.roles.includes('admin')) {
        return res.status(403).json({ message: 'Admin role required' });
      }
    }
    
    // Format for DB: ai-generated -> ai_generated
    const examType = type === 'ai-generated' ? 'ai_generated' : type;
    
    // Add problems to exam
    await ExamModel.addProblemsToExam(id, examType, problems);
    
    res.json({ message: 'Problems added successfully' });
  } catch (error) {
    console.error('Error adding problems to exam:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * @route GET /api/exams
 * @description Get exams with type filter
 * @access Public (with filtering based on auth status)
 */
router.get('/', async (req, res) => {
  try {
    const { type = 'all', competition_id, year, language = 'en', user_id, is_archived } = req.query;
    
    // Validate exam type
    if (type !== 'all' && !['official', 'mock', 'ai_generated'].includes(type)) {
      return res.status(400).json({ message: '无效的考试类型' });
    }
    
    const filters = { competition_id, year, language };
    
    // Handle visibility based on authentication
    if (req.user) {
      if (user_id) {
        filters.user_id = user_id;
      }
      
      // If user wants their own exams, include private ones
      if (user_id && user_id == req.user.id) {
        // Don't filter by is_public
      } else if (type !== 'official') {
        filters.is_public = true; // Only show public exams for other users
      }
      
      // Archive status only applicable to official exams
      if (type === 'official' && is_archived !== undefined) {
        filters.is_archived = is_archived === 'true';
      }
    } else {
      // Unauthenticated users only see public exams
      if (type !== 'official') {
        filters.is_public = true;
      }
    }
    
    // Fetch exams based on type
    let exams = [];
    if (type === 'all') {
      // Fetch all types in parallel
      const [official, mock, aiGenerated] = await Promise.all([
        ExamModel.getOfficialExams({ ...filters }),
        ExamModel.getMockExams({ ...filters }),
        ExamModel.getAIGeneratedExams({ ...filters })
      ]);
      
      // Add type identifier to each exam
      exams = [
        ...official.map(e => ({ ...e, exam_type: 'official' })),
        ...mock.map(e => ({ ...e, exam_type: 'mock' })),
        ...aiGenerated.map(e => ({ ...e, exam_type: 'ai_generated' }))
      ];
    } else if (type === 'official') {
      exams = await ExamModel.getOfficialExams(filters);
      exams = exams.map(e => ({ ...e, exam_type: 'official' }));
    } else if (type === 'mock') {
      exams = await ExamModel.getMockExams(filters);
      exams = exams.map(e => ({ ...e, exam_type: 'mock' }));
    } else if (type === 'ai_generated') {
      exams = await ExamModel.getAIGeneratedExams(filters);
      exams = exams.map(e => ({ ...e, exam_type: 'ai_generated' }));
    }
    
    res.json(exams);
  } catch (error) {
    console.error('获取考试列表错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

/**
 * @route GET /api/exams/:id
 * @description Get exam details by ID with type parameter
 * @access Public (with visibility rules)
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { type, language = 'en' } = req.query;
    
    if (!type || !['official', 'mock', 'ai_generated'].includes(type)) {
      return res.status(400).json({ message: '必须提供有效的考试类型参数' });
    }
    
    let exam;
    switch (type) {
      case 'official':
        exam = await ExamModel.getOfficialExamById(id, language);
        break;
      case 'mock':
        exam = await ExamModel.getMockExamById(id, language);
        break;
      case 'ai_generated':
        exam = await ExamModel.getAIGeneratedExamById(id, language);
        break;
    }
    
    if (!exam) {
      return res.status(404).json({ message: '考试不存在' });
    }
    
    // Check visibility for non-official exams
    if (type !== 'official' && !exam.is_public) {
      if (!req.user || (req.user.id !== exam.user_id && !req.user.roles?.includes('admin'))) {
        return res.status(403).json({ message: '无权访问此考试' });
      }
    }
    
    // Add type information to response
    exam.exam_type = type;
    
    res.json(exam);
  } catch (error) {
    console.error('获取考试详情错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

/**
 * @route POST /api/exams
 * @description Create a new exam with type parameter
 * @access Authenticated (admin for official)
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { type, ...examData } = req.body;
    
    if (!type || !['official', 'mock', 'ai_generated'].includes(type)) {
      return res.status(400).json({ message: '必须提供有效的考试类型参数' });
    }
    
    // Check permissions for official exams
    if (type === 'official' && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ message: '需要管理员权限创建官方考试' });
    }
    
    // Ensure user_id is set properly
    const userData = {
      ...examData,
      user_id: req.user.id
    };
    
    let newExam;
    switch (type) {
      case 'official':
        newExam = await ExamModel.createOfficialExam(userData);
        break;
      case 'mock':
        newExam = await ExamModel.createMockExam(userData);
        break;
      case 'ai_generated':
        newExam = await ExamModel.createAIGeneratedExam(userData);
        break;
    }
    
    // Add type information to response
    newExam.exam_type = type;
    
    res.status(201).json(newExam);
  } catch (error) {
    console.error('创建考试错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

/**
 * @route GET /api/exams/stats
 * @description Get exam statistics with filtering options
 * @access Public
 */
router.get('/stats', async (req, res) => {
  try {
    const { type, competition_id, year } = req.query;
    
    // Build filters for database queries
    const filters = {};
    if (competition_id) filters.competition_id = competition_id;
    if (year) filters.year = parseInt(year, 10);
    
    // Statistics object to be returned
    const stats = {
      total: 0,
      byType: {},
      byCompetition: {},
      byYear: {}
    };
    
    // Get statistics based on exam type
    if (type && type !== 'all') {
      // For a specific type only
      if (!['official', 'mock', 'ai_generated'].includes(type)) {
        return res.status(400).json({ message: '无效的考试类型' });
      }
      
      const typeStats = await ExamModel.getExamStats(type, filters);
      stats.total = typeStats.total || 0;
      stats.byType[type] = typeStats.total || 0;
      stats.byCompetition = typeStats.byCompetition || {};
      stats.byYear = typeStats.byYear || {};
    } else {
      // For all exam types
      const [officialStats, mockStats, aiGeneratedStats] = await Promise.all([
        ExamModel.getExamStats('official', filters),
        ExamModel.getExamStats('mock', filters),
        ExamModel.getExamStats('ai_generated', filters)
      ]);
      
      // Combine statistics
      stats.byType = {
        official: officialStats.total || 0,
        mock: mockStats.total || 0,
        ai_generated: aiGeneratedStats.total || 0
      };
      stats.total = Object.values(stats.byType).reduce((sum, count) => sum + count, 0);
      
      // Merge competition stats
      const competitions = new Set([
        ...Object.keys(officialStats.byCompetition || {}),
        ...Object.keys(mockStats.byCompetition || {}),
        ...Object.keys(aiGeneratedStats.byCompetition || {})
      ]);
      
      competitions.forEach(compId => {
        stats.byCompetition[compId] = {
          total: 0,
          byType: {
            official: officialStats.byCompetition?.[compId] || 0,
            mock: mockStats.byCompetition?.[compId] || 0,
            ai_generated: aiGeneratedStats.byCompetition?.[compId] || 0
          }
        };
        stats.byCompetition[compId].total = Object.values(stats.byCompetition[compId].byType)
          .reduce((sum, count) => sum + count, 0);
      });
      
      // Merge year stats
      const years = new Set([
        ...Object.keys(officialStats.byYear || {}),
        ...Object.keys(mockStats.byYear || {}),
        ...Object.keys(aiGeneratedStats.byYear || {})
      ]);
      
      years.forEach(year => {
        stats.byYear[year] = {
          total: 0,
          byType: {
            official: officialStats.byYear?.[year] || 0,
            mock: mockStats.byYear?.[year] || 0,
            ai_generated: aiGeneratedStats.byYear?.[year] || 0
          }
        };
        stats.byYear[year].total = Object.values(stats.byYear[year].byType)
          .reduce((sum, count) => sum + count, 0);
      });
    }
    
    res.json(stats);
  } catch (error) {
    console.error('获取考试统计数据错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

/**
 * @route PUT /api/exams/:id
 * @description Update an existing exam
 * @access Authenticated (with ownership or admin verification)
 */
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { type, ...examData } = req.body;
    
    if (!type || !['official', 'mock', 'ai_generated'].includes(type)) {
      return res.status(400).json({ message: '必须提供有效的考试类型参数' });
    }
    
    // Get the existing exam to check ownership
    let existingExam;
    switch (type) {
      case 'official':
        existingExam = await ExamModel.getOfficialExamById(id);
        break;
      case 'mock':
        existingExam = await ExamModel.getMockExamById(id);
        break;
      case 'ai_generated':
        existingExam = await ExamModel.getAIGeneratedExamById(id);
        break;
    }
    
    if (!existingExam) {
      return res.status(404).json({ message: '考试不存在' });
    }
    
    // Check permissions
    const hasPermission = await checkExamPermission(req, existingExam, type);
    if (!hasPermission) {
      return res.status(403).json({ message: '无权限修改此考试' });
    }
    
    // Update the exam
    let updatedExam;
    switch (type) {
      case 'official':
        // Only admins can update official exams (already checked in checkExamPermission)
        updatedExam = await ExamModel.updateOfficialExam(id, examData);
        break;
      case 'mock':
        updatedExam = await ExamModel.updateMockExam(id, examData);
        break;
      case 'ai_generated':
        updatedExam = await ExamModel.updateAIGeneratedExam(id, examData);
        break;
    }
    
    // Add type information to response
    updatedExam.exam_type = type;
    
    res.json(updatedExam);
  } catch (error) {
    console.error('更新考试错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

/**
 * @route DELETE /api/exams/:id
 * @description Delete an exam
 * @access Authenticated (with ownership or admin verification)
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.query;
    
    if (!type || !['official', 'mock', 'ai_generated'].includes(type)) {
      return res.status(400).json({ message: '必须提供有效的考试类型参数' });
    }
    
    // Get the existing exam to check ownership
    let existingExam;
    switch (type) {
      case 'official':
        existingExam = await ExamModel.getOfficialExamById(id);
        break;
      case 'mock':
        existingExam = await ExamModel.getMockExamById(id);
        break;
      case 'ai_generated':
        existingExam = await ExamModel.getAIGeneratedExamById(id);
        break;
    }
    
    if (!existingExam) {
      return res.status(404).json({ message: '考试不存在' });
    }
    
    // Check permissions
    const hasPermission = await checkExamPermission(req, existingExam, type);
    if (!hasPermission) {
      return res.status(403).json({ message: '无权限删除此考试' });
    }
    
    // Delete the exam
    let success;
    switch (type) {
      case 'official':
        // Only admins can delete official exams (already checked in checkExamPermission)
        success = await ExamModel.deleteOfficialExam(id);
        break;
      case 'mock':
        success = await ExamModel.deleteMockExam(id);
        break;
      case 'ai_generated':
        success = await ExamModel.deleteAIGeneratedExam(id);
        break;
    }
    
    if (success) {
      res.json({ message: '考试删除成功', id, type });
    } else {
      res.status(500).json({ message: '删除考试失败' });
    }
  } catch (error) {
    console.error('删除考试错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

/**
 * @route PATCH /api/exams/:id/visibility
 * @description Update exam visibility (public/private)
 * @access Authenticated (with ownership verification)
 */
router.patch('/:id/visibility', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { type, is_public } = req.body;
    
    if (!type || !['mock', 'ai_generated'].includes(type)) {
      return res.status(400).json({ message: '只能修改模拟考试和AI生成考试的可见性' });
    }
    
    if (is_public === undefined) {
      return res.status(400).json({ message: '必须提供is_public参数' });
    }
    
    // Get the existing exam to check ownership
    let existingExam;
    if (type === 'mock') {
      existingExam = await ExamModel.getMockExamById(id);
    } else {
      existingExam = await ExamModel.getAIGeneratedExamById(id);
    }
    
    if (!existingExam) {
      return res.status(404).json({ message: '考试不存在' });
    }
    
    // Check ownership
    if (existingExam.user_id !== req.user.id && !req.user.roles?.includes('admin')) {
      return res.status(403).json({ message: '只有创建者或管理员可以修改考试可见性' });
    }
    
    // Update visibility
    let success;
    if (type === 'mock') {
      success = await ExamModel.updateMockExamVisibility(id, is_public);
    } else {
      success = await ExamModel.updateAIGeneratedExamVisibility(id, is_public);
    }
    
    if (success) {
      res.json({ message: '考试可见性更新成功', id, type, is_public });
    } else {
      res.status(500).json({ message: '更新考试可见性失败' });
    }
  } catch (error) {
    console.error('更新考试可见性错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

/**
 * Helper function to check exam permission
 * @param {Object} req - Request object
 * @param {Object} exam - Exam object
 * @param {string} type - Exam type
 * @returns {boolean} - Whether the user has permission
 */
async function checkExamPermission(req, exam, type) {
  // Admin can access everything
  if (req.user.roles?.includes('admin')) {
    return true;
  }
  
  // Official exams can only be modified by admins
  if (type === 'official') {
    return false; // Non-admin users can't modify official exams
  }
  
  // For mock and AI-generated exams, check if user is the creator
  return exam && exam.user_id === req.user.id;
}

module.exports = router;