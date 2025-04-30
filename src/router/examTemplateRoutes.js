/**
 * examTemplateRoutes.js
 * 处理与考试模板相关的API请求
 * 支持将考试保存为模板、获取模板列表和基于模板创建新考试
 */

const express = require('express');
const router = express.Router();
const ExamTemplateModel = require('../models/ExamTemplateModel');
const { v4: uuidv4 } = require('uuid');

// 错误处理函数
const handleError = (res, err, message = 'Server error') => {
  console.error(`${message}:`, err);
  return res.status(500).json({
    success: false,
    message: `${message}: ${err.message}`
  });
};

/**
 * 获取可用的考试模板列表
 * GET /api/exam-templates?type=<mock|ai_generated>&user_id=<id>
 */
router.get('/exam-templates', async (req, res) => {
  try {
    const { type = 'mock', user_id } = req.query;
    
    // 官方考试不支持模板功能
    if (type === 'official') {
      return res.status(400).json({
        success: false,
        message: '官方考试不支持模板功能'
      });
    }
    
    const templates = await ExamTemplateModel.getTemplates(type, user_id);
    
    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    handleError(res, error, '获取考试模板列表失败');
  }
});

/**
 * 将考试保存为模板
 * POST /api/exam-templates/:examId?type=<mock|ai_generated>
 */
router.post('/exam-templates/:examId', async (req, res) => {
  try {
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
    
    const result = await ExamTemplateModel.saveAsTemplate(examId, type, userId, !!is_public);
    
    res.json({
      success: true,
      message: '考试已保存为模板',
      data: result
    });
  } catch (error) {
    handleError(res, error, '保存模板失败');
  }
});

/**
 * 根据模板创建新考试
 * POST /api/exam-templates/:templateId/create?type=<mock|ai_generated>
 */
router.post('/exam-templates/:templateId/create', async (req, res) => {
  try {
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
    
    const result = await ExamTemplateModel.createFromTemplate(templateId, type, userId, title, description);
    
    res.status(201).json({
      success: true,
      message: `已从模板创建新考试，复制了${result.problemCount || 0}个题目`,
      data: { id: result.id }
    });
  } catch (error) {
    handleError(res, error, '创建考试失败');
  }
});

/**
 * 获取模板详情
 * GET /api/exam-templates/:templateId?type=<mock|ai_generated>
 */
router.get('/exam-templates/:templateId', async (req, res) => {
  try {
    const { templateId } = req.params;
    const { type = 'mock' } = req.query;
    const userId = req.user ? req.user.id : null;
    
    const templateData = await ExamTemplateModel.getTemplateDetails(templateId, type, userId);
    
    res.json({
      success: true,
      data: templateData
    });
  } catch (error) {
    handleError(res, error, '获取模板详情失败');
  }
});

/**
 * 删除模板
 * DELETE /api/exam-templates/:templateId?type=<mock|ai_generated>
 */
router.delete('/exam-templates/:templateId', async (req, res) => {
  try {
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
    
    const result = await ExamTemplateModel.deleteTemplate(templateId, type, userId);
    
    res.json({
      success: true,
      message: '模板已成功删除',
      data: result
    });
  } catch (error) {
    handleError(res, error, '删除模板失败');
  }
});

module.exports = router;